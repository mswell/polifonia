import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { APIError } from "better-auth/api";
import { accountRoutes, linkRoutes } from "./accounts.ts";
import { createChatgpt } from "./chatgpt.ts";
import { createAuth } from "./auth.ts";
import type { Db } from "./db.ts";
import { createLlm, type LlmOptions } from "./llm.ts";
import { libraryRoutes, type AuthedEnv } from "./library.ts";
import { adminRoutes, modelRoutes } from "./providers.ts";
import { user } from "./schema.ts";
import { createSessions, sessionRoutes } from "./session.ts";
import { suggestionRoutes } from "./suggestions.ts";

export type AppOptions = {
  secret: string | undefined;
  db: Db;
  /** One-time code printed to the log on an empty install; null when an admin already exists. */
  installCode: string | null;
  baseURL?: string;
  llm?: LlmOptions;
  chatgptFetch?: typeof fetch;
  /** Base wait between retries of a model call; tests use 0. */
  retryDelayMs?: number;
};

export const MISSING_SECRET = `POLIFONIA_SECRET is not set. Create it once and keep it in .env:

  echo "POLIFONIA_SECRET=$(openssl rand -base64 32)" > .env
`;

export function hasAdmin(db: Db) {
  return !!db.select({ id: user.id }).from(user).where(eq(user.role, "admin")).limit(1).get();
}

function sameCode(given: unknown, expected: string) {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given.trim().toUpperCase());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createApp(opts: AppOptions) {
  if (!opts.secret?.trim()) throw new Error(MISSING_SECRET);
  const { db } = opts;
  const auth = createAuth(db, opts.secret, opts.baseURL);
  const llm = createLlm(db, opts.secret, opts.llm);
  const app = new Hono();
  const chatgpt = createChatgpt(db, opts.secret, opts.baseURL, opts.chatgptFetch);
  app.get("/auth/callback", chatgpt.callback);

  app.get("/health", (c) => c.json({ ok: true }));

  app.get("/api/setup", (c) => c.json({ needed: !hasAdmin(db) }));

  let settingUp = false; // ponytail: in-process lock, enough for one container
  app.post("/api/setup", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    if (settingUp || !opts.installCode || hasAdmin(db) || !sameCode(body.code, opts.installCode)) {
      return c.json({ error: "invalid_code" }, 403);
    }
    settingUp = true;
    try {
      const { headers, response } = await auth.api.signUpEmail({
        body: { name: String(body.name ?? ""), email: String(body.email ?? ""), password: String(body.password ?? "") },
        returnHeaders: true,
      });
      db.update(user).set({ role: "admin" }).where(eq(user.id, response.user.id)).run();
      for (const cookie of headers.getSetCookie()) c.header("set-cookie", cookie, { append: true });
      return c.json({ ok: true });
    } catch (err) {
      if (err instanceof APIError) return c.json({ error: err.body?.code ?? "invalid" }, 400);
      throw err;
    } finally {
      settingUp = false;
    }
  });

  app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  app.route("/api", linkRoutes(db, auth));

  // Every /api route registered from here on needs a signed-in person (routes above answer first);
  // /api/admin/* needs an admin.
  const guarded = new Hono<AuthedEnv & { Variables: { isAdmin: boolean; loginId: string } }>();
  guarded.use("*", async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "unauthenticated" }, 401);
    await llm.ready;
    c.set("loginId", session.session.id);
    c.set("userId", session.user.id);
    c.set("isAdmin", session.user.role === "admin");
    await next();
  });
  guarded.use("/admin/*", async (c, next) => {
    if (!c.get("isAdmin")) return c.json({ error: "forbidden" }, 403);
    await next();
  });
  guarded.route("/admin/accounts", accountRoutes(db));
  guarded.route("/admin", adminRoutes(llm));
  guarded.get("/admin/models", c => c.json(llm.enabledModels()));
  guarded.route("/chatgpt", chatgpt.routes);
  guarded.use("*", async (c, next) => {
    const selected = c.get("isAdmin") && chatgpt.local(c) ? chatgpt.active(c.get("userId")) : undefined;
    const expected = c.req.header("x-polifonia-connection");
    if (c.req.method === "POST" && expected && expected !== (selected?.provider ?? "shared"))
      return c.json({ error: "connection_changed" }, 409);
    if (!selected) return next();
    if (c.req.method === "POST" && c.req.header("origin") !== new URL(c.req.url).origin)
      return c.json({ error: "forbidden" }, 403);
    const inference = c.req.method === "POST" && /^\/api\/(suggestions(?:\/.*)?|sessions(?:\/[^/]+\/synthesis)?)$/.test(c.req.path);
    if (inference && selected.issue) return c.json({ error: "chatgpt_" + selected.issue }, 409);
    await llm.withPersonalModel(selected, next);
    if (inference && c.res.status === 502) {
      const issue = chatgpt.active(c.get("userId"))?.issue;
      if (issue) c.res = c.json({ error: "chatgpt_" + issue }, 409);
    }
  });
  guarded.route("/", modelRoutes(llm));
  guarded.route("/", libraryRoutes(db, llm));
  guarded.route("/", sessionRoutes(db, createSessions(db, llm, opts.retryDelayMs)));
  guarded.route("/", suggestionRoutes(db, llm, opts.retryDelayMs ?? 1_000));
  app.route("/api", guarded);

  return app;
}
