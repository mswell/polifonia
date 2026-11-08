import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { APIError } from "better-auth/api";
import { createAuth } from "./auth.ts";
import type { Db } from "./db.ts";
import { user } from "./schema.ts";

export type AppOptions = {
  secret: string | undefined;
  db: Db;
  /** One-time code printed to the log on an empty install; null when an admin already exists. */
  installCode: string | null;
  baseURL?: string;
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
  const app = new Hono();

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

  return app;
}
