import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app.ts";
import { openDb } from "../src/server/db.ts";

const SECRET = "test-secret-test-secret-test-secret-00";

function makeApp() {
  return createApp({ secret: SECRET, db: openDb(":memory:"), installCode: "INSTALL-123" });
}

describe("health", () => {
  it("answers ok", async () => {
    const res = await makeApp().request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("POLIFONIA_SECRET", () => {
  it("refuses to start without it and shows the Quickstart command", () => {
    expect(() => createApp({ secret: undefined, db: openDb(":memory:"), installCode: null })).toThrow(
      "openssl rand -base64 32",
    );
    expect(() => createApp({ secret: "  ", db: openDb(":memory:"), installCode: null })).toThrow(
      "POLIFONIA_SECRET",
    );
  });
});

const ADMIN = { name: "Ana", email: "ana@example.com", password: "correct horse battery" };

function post(app: ReturnType<typeof makeApp>, path: string, body: unknown, cookie?: string) {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}

/** Turns Set-Cookie headers into a Cookie header, like a browser would. */
function cookieFrom(res: Response) {
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

async function sessionUser(app: ReturnType<typeof makeApp>, cookie: string) {
  const res = await app.request("/api/auth/get-session", { headers: { cookie } });
  return ((await res.json()) as { user: { email: string; role: string } } | null)?.user ?? null;
}

describe("install code", () => {
  it("creates the first admin and logs them in", async () => {
    const app = makeApp();
    expect(await (await app.request("/api/setup")).json()).toEqual({ needed: true });

    const res = await post(app, "/api/setup", { ...ADMIN, code: "INSTALL-123" });
    expect(res.status).toBe(200);

    const user = await sessionUser(app, cookieFrom(res));
    expect(user).toMatchObject({ email: ADMIN.email, role: "admin" });
    expect(await (await app.request("/api/setup")).json()).toEqual({ needed: false });
  });

  it("rejects a wrong code and creates no account", async () => {
    const app = makeApp();
    const res = await post(app, "/api/setup", { ...ADMIN, code: "WRONG" });
    expect(res.status).toBe(403);
    expect(res.headers.getSetCookie()).toEqual([]);
    expect(await (await app.request("/api/setup")).json()).toEqual({ needed: true });
  });

  it("stops working once an admin exists", async () => {
    const app = makeApp();
    await post(app, "/api/setup", { ...ADMIN, code: "INSTALL-123" });
    const res = await post(app, "/api/setup", { name: "Eve", email: "eve@example.com", password: "another long one", code: "INSTALL-123" });
    expect(res.status).toBe(403);
  });

  it("is not needed when the install already has an admin at boot", async () => {
    const app = createApp({ secret: SECRET, db: openDb(":memory:"), installCode: null });
    const res = await post(app, "/api/setup", { ...ADMIN, code: "INSTALL-123" });
    expect(res.status).toBe(403);
  });
});

describe("accounts", () => {
  it("has no self sign-up", async () => {
    const app = makeApp();
    const res = await post(app, "/api/auth/sign-up/email", ADMIN);
    expect(res.status).toBe(404);
  });
});

describe("login", () => {
  async function appWithAdmin() {
    const app = makeApp();
    await post(app, "/api/setup", { ...ADMIN, code: "INSTALL-123" });
    return app;
  }

  it("signs in with the right password and out again", async () => {
    const app = await appWithAdmin();
    const res = await post(app, "/api/auth/sign-in/email", { email: ADMIN.email, password: ADMIN.password });
    expect(res.status).toBe(200);
    const cookie = cookieFrom(res);
    expect(await sessionUser(app, cookie)).toMatchObject({ email: ADMIN.email });

    const out = await post(app, "/api/auth/sign-out", {}, cookie);
    expect(out.status).toBe(200);
    expect(await sessionUser(app, cookie)).toBeNull();
  });

  it("refuses a wrong password", async () => {
    const app = await appWithAdmin();
    const res = await post(app, "/api/auth/sign-in/email", { email: ADMIN.email, password: "wrong password!" });
    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie()).toEqual([]);
  });
});
