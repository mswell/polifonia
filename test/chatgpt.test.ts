import { createHash } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { expect, it } from "vitest";
import { openDb } from "../src/server/db.ts";
import { addAccount, call, fakeEnv, json, makeApp, signUpAdmin } from "./helpers.ts";

async function fixture(scope = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct") {
  const db = openDb(":memory:");
  const keys = await generateKeyPair("RS256");
  let auth: URLSearchParams;
  let exchanges = 0;
  let limit = false;
  const requests: any[] = [];
  const mock: typeof fetch = async (url, init) => {
    const path = String(url);
    if (path.endsWith("openid-configuration")) return Response.json({ issuer: "https://auth.openai.com", revocation_endpoint: "https://auth.openai.com/revoke" });
    if (path.endsWith("/revoke")) return new Response("");
    if (path.endsWith("jwks.json")) return Response.json({ keys: [await exportJWK(keys.publicKey)] });
    if (path.endsWith("/oauth/token")) {
      const body = new URLSearchParams(String(init?.body));
      exchanges++;
      expect(body.get("client_id")).toBe("issued");
      expect(body.get("resource")).toBe("https://api.openai.com/v1");
      if (body.get("grant_type") === "refresh_token") {
        expect(body.get("refresh_token")).toBe("secret-refresh");
        return Response.json({ access_token: "renewed", refresh_token: "rotated", expires_in: 3600 });
      }
      expect(createHash("sha256").update(body.get("code_verifier")!).digest("base64url")).toBe(auth.get("code_challenge"));
      expect(body.get("redirect_uri")).toBe(auth.get("redirect_uri"));
      const id_token = await new SignJWT({ nonce: body.get("code") === "wrong" ? "bad" : auth.get("nonce") })
        .setProtectedHeader({ alg: "RS256" }).setSubject("me").setIssuer("https://auth.openai.com")
        .setAudience("issued").setExpirationTime("1h").sign(keys.privateKey);
      return Response.json({ id_token, access_token: "secret-access", refresh_token: "secret-refresh", expires_in: 30, scope });
    }
    if (path.endsWith("/models")) return Response.json({ models: [
      { slug: "m", display_name: "Model", visibility: "list" },
      { slug: "hidden", display_name: "Hidden", visibility: "hide" },
    ] });
    if (path !== "https://api.openai.com/v1/responses") throw new Error("Unexpected endpoint");
    const req = JSON.parse(String(init?.body));
    requests.push({ ...req, bearer: new Headers(init?.headers).get("authorization") });
    const text = req.instructions.includes("record_summary")
      ? JSON.stringify({ positions: {}, clashes: [], new_arguments: [], continue: false, provocation: "" })
      : req.instructions.includes("record_synthesis")
        ? JSON.stringify({ consensus: [], disagreements: [], risks: [], open_questions: [], unverified: [], recommendation: { actions: [], conditions: [] } })
        : "An answer.";
    const event = (data: object) => "data: " + JSON.stringify(data) + "\n\n";
    if (limit) return new Response(event({ type: "response.output_text.delta", delta: '{"questions":[]}' }) +
      event({ type: "response.failed", response: { error: { code: "subscription_sharing_usage_limit_exceeded" } } }));
    return new Response(event({ type: "response.output_text.delta", delta: text }) +
      event({ type: "response.completed", response: { usage: { input_tokens: 32, output_tokens: 10 } } }));
  };
  const app = makeApp({ db, chatgptFetch: mock, llm: { authContext: fakeEnv({ OPENAI_API_KEY: "shared" }) } });
  const cookie = await signUpAdmin(app);
  const models = async (who = cookie) => json(await call(app, "GET", "/api/models", undefined, who));
  const begin = async () => {
    const r = await call(app, "POST", "/api/chatgpt/start", {}, cookie);
    expect(r.status).toBe(200);
    auth = new URL((await json(r)).url).searchParams;
    return auth;
  };
  const finish = async (who = cookie, code = "ok") => {
    const r = await app.request(auth.get("redirect_uri") + "?client_id=issued&code=" + code + "&state=" + auth.get("state"));
    return app.request(r.headers.get("location")!, { headers: { cookie: who } });
  };
  return { app, db, cookie, models, begin, finish, requests, reachLimit: () => { limit = true; }, exchanges: () => exchanges };
}

it("uses only the owner's personal plan from login through parallel turns and Synthesis, preserving the shared default", async () => {
  const f = await fixture();
  const { app, db, cookie } = f;
  const guest = await addAccount(app, db, "guest@example.com");
  const auth = await f.begin();
  expect(auth.get("client_id")).toBe("dynamic_agent_client");
  expect(auth.get("redirect_uri")).toBe("http://127.0.0.1/auth/callback");
  expect(auth.get("ext_agent_host_id")).toMatch(/^urn:uuid:/);
  expect((await f.finish()).headers.get("location")).toContain("#admin/chatgpt/welcome");
  expect((await f.models()).models.map((m: any) => m.id)).toEqual(["m"]);
  expect((await call(app, "GET", "/api/chatgpt", undefined, guest)).status).toBe(403);
  expect((await json(await call(app, "GET", "/api/admin/models", undefined, cookie))).defaults.strong.provider).toBe("openai");
  expect((await f.models(guest)).defaults.strong.provider).toBe("openai");
  expect(JSON.stringify(await f.models())).not.toContain("secret-");
  expect(db.$client.serialize().includes("secret-refresh")).toBe(false);
  const personas = ["A", "B"].map(name => ({ name, role: name, stake: name }));
  const result = await json(await call(app, "POST", "/api/sessions", { topic: "Test", table: { name: "Demo", personas } }, cookie));
  expect(result.session?.id).toBeTruthy();
  await expect.poll(async () => {
    const r = await json(await call(app, "GET", "/api/sessions/" + result.session.id, undefined, cookie));
    return r.events.some((e: any) => e.type === "synthesis");
  }).toBe(true);
  expect(f.exchanges()).toBe(2);
  expect(f.requests.length).toBeGreaterThanOrEqual(7);
  for (const req of f.requests) {
    expect(req).toMatchObject({ model: "m", bearer: "Bearer renewed", stream: true, store: false });
    expect(req).not.toHaveProperty("max_output_tokens");
  }
  expect((await call(app, "POST", "/api/chatgpt/disconnect", {}, cookie)).status).toBe(200);
  expect((await f.models()).defaults.strong.provider).toBe("openai");
  const next = await f.begin();
  expect(next.get("client_id")).toBe("issued");
  expect(next.get("ext_agent_host_id")).toBe(auth.get("ext_agent_host_id"));
});

it("rejects remote installs, cross-origin initiation, callback replay, different sessions and invalid nonces", async () => {
  const f = await fixture();
  const guest = await addAccount(f.app, f.db, "other@example.com", "admin");
  for (const origin of ["https://example.org", "http://localhost:8888"]) {
    expect((await f.app.request("/api/chatgpt/start", { method: "POST", headers: { cookie: f.cookie, origin } })).status).toBe(403);
  }
  const remote = makeApp({db: f.db, baseURL: "http://polifonia.example.org"});
  expect((await call(remote, "POST", "/api/chatgpt/start", {}, f.cookie)).status).toBe(403);
  const params = await f.begin();
  const callback = params.get("redirect_uri") + "?client_id=issued&code=ok&state=";
  expect((await f.app.request(callback + "wrong")).status).toBe(400);
  await f.finish(guest);
  expect((await f.app.request(callback + params.get("state"))).status).toBe(400);
  expect(f.exchanges()).toBe(0);
  await f.begin();
  await f.finish(f.cookie, "wrong");
  expect((await f.models()).defaults.strong.provider).toBe("openai");
  expect(f.exchanges()).toBe(1);
});

it("keeps the shared provider when identity was granted without plan access", async () => {
  const f = await fixture("openid email profile");
  await f.begin();
  expect((await f.finish()).headers.get("location")).toContain("#admin/chatgpt/permission");
  expect((await f.models()).defaults.strong.provider).toBe("openai");
  expect((await f.begin()).get("client_id")).toBe("issued");
});

it("discards partial output at a plan limit, pauses further calls, and rejects a stale tab after switching", async () => {
  const f = await fixture();
  await f.begin();
  await f.finish();
  f.reachLimit();
  const suggest = () => call(f.app, "POST", "/api/suggestions/questions", {
    topic: "Test", personas: ["A", "B"].map(name => ({ name, role: name, stake: name })),
  }, f.cookie);
  expect((await json(await suggest())).error).toBe("chatgpt_limit");
  expect((await json(await suggest())).error).toBe("chatgpt_limit");
  expect(f.requests).toHaveLength(1);
  expect((await f.models()).defaults.strong.provider).toBe("chatgpt");
  expect((await call(f.app, "POST", "/api/chatgpt/select", { model: "hidden" }, f.cookie)).status).toBe(400);
  await call(f.app, "POST", "/api/chatgpt/select", { model: null }, f.cookie);
  expect((await f.models()).defaults.strong.provider).toBe("openai");
  const stale = await f.app.request("/api/suggestions", {
    method: "POST", headers: { cookie: f.cookie, origin: "http://localhost", "x-polifonia-connection": "chatgpt" },
  });
  expect(stale.status).toBe(409);
  expect(f.requests).toHaveLength(1);
});

it("returns from the numeric loopback to the original local admin on cancellation without exchanging a code", async () => {
  const f = await fixture();
  const origin = "http://localhost:3000";
  const local = makeApp({ db: f.db, baseURL: origin, chatgptFetch: async () => { throw new Error("Unexpected exchange"); } });
  const start = await local.request(origin + "/api/chatgpt/start", {
    method: "POST", headers: { origin, cookie: f.cookie, "content-type": "application/json" }, body: "{}",
  });
  expect(start.status).toBe(200);
  const params = new URL((await json(start)).url).searchParams;
  expect(params.get("redirect_uri")).toBe("http://127.0.0.1:3000/auth/callback");
  const callback = await local.request(params.get("redirect_uri") + "?error=access_denied&state=" + params.get("state"));
  expect(callback.status).toBe(303);
  const ticket = callback.headers.get("location")!;
  expect(new URL(ticket).origin).toBe(origin);
  const finish = () => local.request(ticket, { headers: { cookie: f.cookie } });
  expect((await finish()).headers.get("location")).toBe("/app/#admin/chatgpt/cancelled");
  expect((await finish()).headers.get("location")).toBe("/app/#admin/chatgpt/failed");
});
