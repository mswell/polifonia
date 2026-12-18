import { afterEach, describe, expect, it, vi } from "vitest";
import { ADMIN, appWithFaux, call, cookieFrom, json, makeApp, post, sessionUser, signUpAdmin, type App } from "./helpers.ts";

const BEA = { name: "Bea", email: "bea@example.com", password: "bea long password" };

async function setup() {
  const app = makeApp();
  const admin = await signUpAdmin(app);
  return { app, admin };
}

async function invite(app: App, admin: string) {
  const res = await post(app, "/api/admin/accounts/invites", {}, admin);
  expect(res.status).toBe(201);
  return (await json(res)).token as string;
}

/** Invites Bea and accepts it; returns her cookie and id. */
async function addBea(app: App, admin: string) {
  const res = await post(app, `/api/links/${await invite(app, admin)}`, BEA);
  expect(res.status).toBe(200);
  const accounts = (await json(await call(app, "GET", "/api/admin/accounts", undefined, admin))).accounts;
  return { cookie: cookieFrom(res), id: accounts.find((a: { email: string }) => a.email === BEA.email).id as string };
}

const signIn = (app: App, who: { email: string; password: string }) =>
  post(app, "/api/auth/sign-in/email", { email: who.email, password: who.password });

afterEach(() => vi.useRealTimers());

describe("invite", () => {
  it("lets the person create a password and sign in", async () => {
    const { app, admin } = await setup();
    const token = await invite(app, admin);

    expect(await json(await app.request(`/api/links/${token}`))).toEqual({ kind: "invite" });
    const res = await post(app, `/api/links/${token}`, BEA);
    expect(res.status).toBe(200);
    expect(await sessionUser(app, cookieFrom(res))).toMatchObject({ email: BEA.email, role: "user" });
    expect((await signIn(app, BEA)).status).toBe(200);
  });

  it("works only once", async () => {
    const { app, admin } = await setup();
    const token = await invite(app, admin);
    await post(app, `/api/links/${token}`, BEA);

    expect((await app.request(`/api/links/${token}`)).status).toBe(404);
    const res = await post(app, `/api/links/${token}`, { ...BEA, email: "eve@example.com" });
    expect(res.status).toBe(404);
    expect((await signIn(app, { ...BEA, email: "eve@example.com" })).status).toBe(401);
  });

  it("expires after 7 days", async () => {
    const { app, admin } = await setup();
    const token = await invite(app, admin);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 7 * 86_400_000 + 1_000);

    expect((await post(app, `/api/links/${token}`, BEA)).status).toBe(404);
    expect((await signIn(app, BEA)).status).toBe(401);
  });

  it("keeps the link when the password is too short", async () => {
    const { app, admin } = await setup();
    const token = await invite(app, admin);
    const res = await post(app, `/api/links/${token}`, { ...BEA, password: "short" });
    expect(await json(res)).toEqual({ error: "PASSWORD_TOO_SHORT" });
    expect((await post(app, `/api/links/${token}`, BEA)).status).toBe(200);
  });

  it("is made by admins only", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    expect((await post(app, "/api/admin/accounts/invites", {}, bea.cookie)).status).toBe(403);
  });
});

describe("deactivate", () => {
  it("blocks login and ends open logins; reactivating lets them back in", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);

    expect((await call(app, "PATCH", `/api/admin/accounts/${bea.id}`, { disabled: true }, admin)).status).toBe(200);
    expect(await sessionUser(app, bea.cookie)).toBeNull();
    const refused = await signIn(app, BEA);
    expect(refused.status).toBe(403);
    expect(refused.headers.getSetCookie()).toEqual([]);
    const listed = (await json(await call(app, "GET", "/api/admin/accounts", undefined, admin))).accounts;
    expect(listed.find((a: { id: string }) => a.id === bea.id)).toMatchObject({ disabled: true });

    await call(app, "PATCH", `/api/admin/accounts/${bea.id}`, { disabled: false }, admin);
    const back = cookieFrom(await signIn(app, BEA));
    expect(await sessionUser(app, back)).toMatchObject({ email: BEA.email });
  });
});

describe("admin role", () => {
  async function adminId(app: App, admin: string) {
    const accounts = (await json(await call(app, "GET", "/api/admin/accounts", undefined, admin))).accounts;
    return accounts.find((a: { email: string }) => a.email === ADMIN.email).id as string;
  }

  it("can be given to another account", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    expect((await call(app, "PATCH", `/api/admin/accounts/${bea.id}`, { role: "admin" }, admin)).status).toBe(200);
    expect((await call(app, "GET", "/api/admin/accounts", undefined, bea.cookie)).status).toBe(200);
  });

  it("cannot leave the last admin by demoting, deactivating or deleting", async () => {
    const { app, admin } = await setup();
    const id = await adminId(app, admin);
    for (const res of [
      await call(app, "PATCH", `/api/admin/accounts/${id}`, { role: "user" }, admin),
      await call(app, "PATCH", `/api/admin/accounts/${id}`, { disabled: true }, admin),
      await call(app, "DELETE", `/api/admin/accounts/${id}`, undefined, admin),
    ]) {
      expect(res.status).toBe(409);
      expect(await json(res)).toEqual({ error: "last_admin" });
    }
    expect(await sessionUser(app, admin)).toMatchObject({ role: "admin" });
  });

  it("can step down once another admin exists", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    await call(app, "PATCH", `/api/admin/accounts/${bea.id}`, { role: "admin" }, admin);
    const res = await call(app, "PATCH", `/api/admin/accounts/${await adminId(app, admin)}`, { role: "user" }, admin);
    expect(res.status).toBe(200);
    expect((await call(app, "GET", "/api/admin/accounts", undefined, admin)).status).toBe(403);
  });
});

describe("delete", () => {
  it("removes the account and everything it created", async () => {
    const { app, cookie: admin } = await appWithFaux();
    const bea = await addBea(app, admin);
    await call(app, "POST", "/api/personas", { name: "CFO", role: "CFO", stake: "Cash" }, bea.cookie);

    expect((await call(app, "DELETE", `/api/admin/accounts/${bea.id}`, undefined, admin)).status).toBe(200);
    expect(await sessionUser(app, bea.cookie)).toBeNull();
    expect((await signIn(app, BEA)).status).toBe(401);
    const accounts = (await json(await call(app, "GET", "/api/admin/accounts", undefined, admin))).accounts;
    expect(accounts.map((a: { email: string }) => a.email)).toEqual([ADMIN.email]);

    // The same e-mail can come back, and starts empty.
    const again = await addBea(app, admin);
    expect((await json(await call(app, "GET", "/api/personas", undefined, again.cookie))).personas).toEqual([]);
  });

  it("answers 404 for an unknown account", async () => {
    const { app, admin } = await setup();
    expect((await call(app, "DELETE", "/api/admin/accounts/nobody", undefined, admin)).status).toBe(404);
  });
});

describe("password reset link", () => {
  it("sets a new password once, ends old logins and signs in", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    const made = await post(app, `/api/admin/accounts/${bea.id}/reset-link`, {}, admin);
    expect(made.status).toBe(201);
    const { token } = await json(made);

    expect(await json(await app.request(`/api/links/${token}`))).toEqual({ kind: "reset", email: BEA.email });
    const res = await post(app, `/api/links/${token}`, { password: "a brand new one" });
    expect(res.status).toBe(200);
    expect(await sessionUser(app, cookieFrom(res))).toMatchObject({ email: BEA.email });
    expect(await sessionUser(app, bea.cookie)).toBeNull();
    expect((await signIn(app, BEA)).status).toBe(401);
    expect((await signIn(app, { ...BEA, password: "a brand new one" })).status).toBe(200);
    expect((await post(app, `/api/links/${token}`, { password: "yet another one" })).status).toBe(404);
  });

  it("expires after 7 days", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    const { token } = await json(await post(app, `/api/admin/accounts/${bea.id}/reset-link`, {}, admin));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 7 * 86_400_000 + 1_000);
    expect((await post(app, `/api/links/${token}`, { password: "a brand new one" })).status).toBe(404);
  });

  it("does not sign in a deactivated account", async () => {
    const { app, admin } = await setup();
    const bea = await addBea(app, admin);
    const { token } = await json(await post(app, `/api/admin/accounts/${bea.id}/reset-link`, {}, admin));
    await call(app, "PATCH", `/api/admin/accounts/${bea.id}`, { disabled: true }, admin);
    expect((await post(app, `/api/links/${token}`, { password: "a brand new one" })).status).toBe(403);
  });
});

describe("admin privacy", () => {
  it("gives the admin no way to read another account's Personas, Tables or Sessions", async () => {
    const { app, cookie: admin } = await appWithFaux();
    const bea = await addBea(app, admin);
    const ids: string[] = [];
    for (const name of ["CFO", "CEO"]) {
      ids.push((await json(await call(app, "POST", "/api/personas", { name, role: name, stake: "x" }, bea.cookie))).persona.id);
    }
    const table = (await json(await call(app, "POST", "/api/tables", { name: "Secret", personaIds: ids }, bea.cookie))).table;
    const session = (await json(await call(app, "POST", "/api/sessions", { topic: "Secret topic", tableId: table.id }, bea.cookie))).session;

    for (const path of ["/api/personas", "/api/tables", "/api/sessions"]) {
      const body = JSON.stringify(await json(await call(app, "GET", path, undefined, admin)));
      expect(body).not.toContain("Secret");
      expect(body).not.toContain(ids[0]);
    }
    for (const path of [`/api/tables/${table.id}`, `/api/sessions/${session.id}`, `/api/sessions/${session.id}/events`, `/api/sessions/${session.id}/export`, `/api/personas/${ids[0]}/tables`]) {
      expect((await call(app, "GET", path, undefined, admin)).status, path).toBe(404);
    }
    expect((await call(app, "PUT", `/api/personas/${ids[0]}`, { name: "X", role: "x", stake: "x" }, admin)).status).toBe(404);
    expect((await call(app, "DELETE", `/api/tables/${table.id}`, undefined, admin)).status).toBe(404);

    const accounts = JSON.stringify(await json(await call(app, "GET", "/api/admin/accounts", undefined, admin)));
    expect(accounts).not.toContain("Secret");
  });
});

describe("polifonia reset-password", () => {
  it("prints a reset link that works like the admin's", async () => {
    const { resetPasswordCommand } = await import("../src/server/cli.ts");
    const { openDb } = await import("../src/server/db.ts");
    const db = openDb(":memory:");
    const app = makeApp({ db });
    await signUpAdmin(app);

    const out = resetPasswordCommand(db, ["reset-password", ADMIN.email.toUpperCase()], "https://poli.example");
    expect(out.code).toBe(0);
    const token = /^https:\/\/poli\.example\/app\/#link\/(\S+)$/m.exec(out.text)?.[1];
    expect((await post(app, `/api/links/${token}`, { password: "forgot it, new one" })).status).toBe(200);
    expect((await signIn(app, { ...ADMIN, password: "forgot it, new one" })).status).toBe(200);

    expect(resetPasswordCommand(db, ["reset-password", "nobody@example.com"], "https://poli.example").code).toBe(1);
    expect(resetPasswordCommand(db, [], "https://poli.example").code).toBe(1);
  });
});
