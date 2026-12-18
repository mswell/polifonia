import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull, max, sum } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { APIError } from "better-auth/api";
import { z } from "zod";
import type { Auth } from "./auth.ts";
import type { Db } from "./db.ts";
import { session, sessionRun, suggestion, user, verification } from "./schema.ts";

// Accounts and admin (docs/v1.md §3). Invite and reset links have no e-mail: the admin hands them over.

export const LINK_DAYS = 7;
type LinkKind = "invite" | "reset";

const identifier = (kind: LinkKind, token: string) => `${kind}:${createHash("sha256").update(token).digest("hex")}`;

/** A single-use link token. Only its hash is stored. For a reset, it carries the account id. */
export function createLink(db: Db, kind: LinkKind, userId = "") {
  const token = randomBytes(24).toString("base64url");
  const now = new Date();
  db.insert(verification)
    .values({
      id: crypto.randomUUID(),
      identifier: identifier(kind, token),
      value: userId,
      expiresAt: new Date(now.getTime() + LINK_DAYS * 86_400_000),
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return token;
}

/** Where the link opens in the web app. */
export const linkPath = (token: string) => `/app/#link/${token}`;

function findLink(db: Db, token: string) {
  for (const kind of ["invite", "reset"] as const) {
    const where = and(eq(verification.identifier, identifier(kind, token)), gt(verification.expiresAt, new Date()));
    const row = db.select().from(verification).where(where).get();
    if (row) return { kind, userId: row.value, row };
  }
  return null;
}

/** Uses the link up. False when someone else got there first. */
const consume = (db: Db, id: string) => db.delete(verification).where(eq(verification.id, id)).run().changes === 1;

const inviteBody = z.object({ name: z.string().trim().min(1), email: z.email(), password: z.string().min(8).max(128) });
const resetBody = z.object({ password: z.string().min(8).max(128) });

function formError(err: z.ZodError) {
  return err.issues.some((i) => i.path[0] === "password" && i.code === "too_small") ? "PASSWORD_TOO_SHORT" : "invalid";
}

/** Public: opening an invite or reset link. */
export function linkRoutes(db: Db, auth: Auth) {
  const app = new Hono();

  app.get("/links/:token", (c) => {
    const link = findLink(db, c.req.param("token"));
    if (!link) return c.json({ error: "invalid_link" }, 404);
    if (link.kind === "invite") return c.json({ kind: link.kind });
    const email = db.select({ email: user.email }).from(user).where(eq(user.id, link.userId)).get()?.email;
    return c.json({ kind: link.kind, email });
  });

  app.post("/links/:token", async (c) => {
    const link = findLink(db, c.req.param("token"));
    if (!link) return c.json({ error: "invalid_link" }, 404);
    const raw = await c.req.json().catch(() => ({}));

    let headers: Headers;
    if (link.kind === "invite") {
      const body = inviteBody.safeParse(raw);
      if (!body.success) return c.json({ error: formError(body.error) }, 400);
      const email = body.data.email.toLowerCase();
      if (db.select({ id: user.id }).from(user).where(eq(user.email, email)).get()) return c.json({ error: "email_taken" }, 400);
      if (!consume(db, link.row.id)) return c.json({ error: "invalid_link" }, 404);
      try {
        ({ headers } = await auth.api.signUpEmail({ body: { name: body.data.name, email, password: body.data.password }, returnHeaders: true }));
      } catch (err) {
        db.insert(verification).values(link.row).run(); // sign-up failed: the link still works
        if (err instanceof APIError) return c.json({ error: err.body?.code ?? "invalid" }, 400);
        throw err;
      }
    } else {
      const body = resetBody.safeParse(raw);
      if (!body.success) return c.json({ error: formError(body.error) }, 400);
      const account = db.select({ email: user.email, disabled: user.disabled }).from(user).where(eq(user.id, link.userId)).get();
      if (account?.disabled) return c.json({ error: "ACCOUNT_DISABLED" }, 403);
      if (!account || !consume(db, link.row.id)) return c.json({ error: "invalid_link" }, 404);
      const ctx = await auth.$context;
      await ctx.internalAdapter.updatePassword(link.userId, await ctx.password.hash(body.data.password));
      await ctx.internalAdapter.deleteUserSessions(link.userId);
      ({ headers } = await auth.api.signInEmail({ body: { email: account.email, password: body.data.password }, returnHeaders: true }));
    }

    for (const cookie of headers.getSetCookie()) c.header("set-cookie", cookie, { append: true });
    return c.json({ ok: true });
  });

  return app;
}

class LastAdmin extends Error {}

/** Runs a change and undoes it if no active admin would be left. */
function keepingAnAdmin(db: Db) {
  return (c: Context, change: () => boolean) => {
    try {
      const found = db.transaction(() => {
        const done = change();
        const admin = db.select({ id: user.id }).from(user).where(and(eq(user.role, "admin"), eq(user.disabled, false))).get();
        if (!admin) throw new LastAdmin();
        return done;
      });
      return found ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
    } catch (err) {
      if (err instanceof LastAdmin) return c.json({ error: "last_admin" }, 409);
      throw err;
    }
  };
}

/** Admin: the accounts list and what the admin may do to them. Never their content. */
export function accountRoutes(db: Db) {
  const app = new Hono();
  const guard = keepingAnAdmin(db);

  app.post("/invites", (c) => {
    const token = createLink(db, "invite");
    return c.json({ token, path: linkPath(token) }, 201);
  });

  app.post("/:id/reset-link", (c) => {
    const id = c.req.param("id");
    if (!db.select({ id: user.id }).from(user).where(eq(user.id, id)).get()) return c.json({ error: "not_found" }, 404);
    const token = createLink(db, "reset", id);
    return c.json({ token, path: linkPath(token) }, 201);
  });

  /** Accounts with their spend: Sessions (suggestions they used included) and suggestions used in no Session. Totals only. */
  app.get("/", (c) => {
    const totals = (rows: { userId: string; cost: string | null; unknown: unknown }[]) =>
      new Map(rows.map((r) => [r.userId, { cost: Number(r.cost ?? 0), costUnknown: !!r.unknown }]));
    const sessions = totals(
      db.select({ userId: sessionRun.userId, cost: sum(sessionRun.cost), unknown: max(sessionRun.costUnknown) }).from(sessionRun).groupBy(sessionRun.userId).all(),
    );
    const suggestions = totals(
      db
        .select({ userId: suggestion.userId, cost: sum(suggestion.cost), unknown: max(suggestion.costUnknown) })
        .from(suggestion)
        .where(isNull(suggestion.sessionId))
        .groupBy(suggestion.userId)
        .all(),
    );
    const rows = db
      .select({ id: user.id, name: user.name, email: user.email, role: user.role, disabled: user.disabled, createdAt: user.createdAt })
      .from(user)
      .orderBy(asc(user.createdAt))
      .all();
    const none = { cost: 0, costUnknown: false };
    return c.json({
      accounts: rows.map((r) => ({ ...r, spend: { sessions: sessions.get(r.id) ?? none, suggestions: suggestions.get(r.id) ?? none } })),
    });
  });

  /** Changes `role` and/or `disabled`. Deactivating also ends the account's open logins. */
  app.patch("/:id", async (c) => {
    const id = c.req.param("id");
    const raw = await c.req.json().catch(() => ({}));
    const changes: Partial<typeof user.$inferInsert> = {};
    if (typeof raw.disabled === "boolean") changes.disabled = raw.disabled;
    if (raw.role === "admin" || raw.role === "user") changes.role = raw.role;
    if (!Object.keys(changes).length) return c.json({ error: "invalid" }, 400);
    return guard(c, () => {
      if (!db.update(user).set({ ...changes, updatedAt: new Date() }).where(eq(user.id, id)).run().changes) return false;
      if (changes.disabled) db.delete(session).where(eq(session.userId, id)).run();
      return true;
    });
  });

  /**
   * Removes the account and everything it created (foreign keys cascade). The UI asks first.
   * ponytail: a Session still running stops at its next write (its rows are gone); no explicit cancel.
   */
  app.delete("/:id", (c) => guard(c, () => db.delete(user).where(eq(user.id, c.req.param("id"))).run().changes === 1));

  return app;
}
