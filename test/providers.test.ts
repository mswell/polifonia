import { describe, expect, it } from "vitest";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { openDb } from "../src/server/db.ts";
import { provider as providerTable } from "../src/server/schema.ts";
import { addAccount, ADMIN, appWithFaux, call, cookieFrom, fakeEnv, fakeOpenAiServer, json, makeApp, makeFaux, post, signUpAdmin, type App } from "./helpers.ts";

const KEY = "sk-faux-very-secret-123";

async function setup(env: Record<string, string> = {}) {
  const f = makeFaux();
  const app = makeApp({ llm: { extraProviders: [f.kind], authContext: fakeEnv(env) } });
  const cookie = await signUpAdmin(app);
  return { app, cookie, ...f };
}

async function providerStatus(app: App, cookie: string, id: string) {
  const body = await json(await call(app, "GET", "/api/admin/providers", undefined, cookie));
  return body.providers.find((p: { id: string }) => p.id === id)?.status;
}

describe("saving a provider", () => {
  it("tests the key, stores it and never sends it back", async () => {
    const { app, cookie, ok } = await setup();
    expect(await providerStatus(app, cookie, "faux")).toBe("none");

    ok();
    const res = await call(app, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, cookie);
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain(KEY);

    const list = await call(app, "GET", "/api/admin/providers", undefined, cookie);
    expect(await list.clone().text()).not.toContain(KEY);
    expect(await providerStatus(app, cookie, "faux")).toBe("saved");
  });

  it("shows the provider's error when the test call fails and stores nothing", async () => {
    const { app, cookie, faux } = await setup();
    faux.appendResponses([fauxAssistantMessage("", { stopReason: "error", errorMessage: "401 invalid api key" })]);

    const res = await call(app, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, cookie);
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: "test_failed", message: "401 invalid api key" });
    expect(await providerStatus(app, cookie, "faux")).toBe("none");
  });

  it("is admin only", async () => {
    const { app, db } = await appWithFaux();
    expect((await call(app, "GET", "/api/admin/providers")).status).toBe(401);
    expect((await call(app, "PUT", "/api/admin/providers/faux", { apiKey: KEY })).status).toBe(401);
    const member = await addAccount(app, db, "bea@example.com");
    expect((await call(app, "GET", "/api/admin/providers", undefined, member)).status).toBe(403);
    expect((await call(app, "GET", "/api/models", undefined, member)).status).toBe(200);
  });
});

describe("providers configured by the environment", () => {
  it("show as configured by the environment and cannot be edited", async () => {
    const { app, cookie, ok } = await setup({ FAUX_API_KEY: "from-env", OPENROUTER_API_KEY: "from-env" });
    expect(await providerStatus(app, cookie, "faux")).toBe("env");
    expect(await providerStatus(app, cookie, "openrouter")).toBe("env");

    ok();
    const res = await call(app, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, cookie);
    expect(res.status).toBe(400);
    expect((await json(res)).error).toBe("configured_by_env");
  });

  it("count as connected at boot: recommended models enabled and defaults filled", async () => {
    const { app, cookie } = await setup({ ANTHROPIC_API_KEY: "from-env" });
    const body = await enabled(app, cookie);
    expect(body.models.map((m: { id: string }) => m.id)).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
    expect(body.defaults).toEqual({
      strong: { provider: "anthropic", model: "claude-opus-5-5" },
      intermediate: { provider: "anthropic", model: "claude-sonnet-5-5" },
    });
  });

  it("include Bedrock, Azure and Vertex, which have no form on screen", async () => {
    const { app, cookie } = await setup();
    const body = await json(await call(app, "GET", "/api/admin/providers", undefined, cookie));
    const envOnly = body.providers.filter((p: { envOnly: boolean }) => p.envOnly).map((p: { id: string }) => p.id);
    expect(envOnly).toEqual(["amazon-bedrock", "azure", "google-vertex"]);

    const res = await call(app, "PUT", "/api/admin/providers/azure", { apiKey: KEY }, cookie);
    expect((await json(res)).error).toBe("unknown_provider");
  });
});

describe("a changed POLIFONIA_SECRET", () => {
  it("starts anyway, flags saved keys as unreadable and keeps env keys working", async () => {
    const db = openDb(":memory:");
    const f = makeFaux();
    const env = fakeEnv({ OPENAI_API_KEY: "from-env" });
    const before = makeApp({ db, llm: { extraProviders: [f.kind], authContext: env } });
    const cookie1 = await signUpAdmin(before);
    f.ok();
    await call(before, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, cookie1);
    expect((await json(await call(before, "GET", "/api/admin/providers", undefined, cookie1))).keysUnreadable).toBe(false);
    const stored = db.select().from(providerTable).all().map((r) => r.credential ?? "");
    expect(stored.length).toBe(1);
    expect(stored[0]).not.toContain(KEY);

    const after = makeApp({ db, secret: "a-whole-new-secret-a-whole-new-secret", installCode: null, llm: { extraProviders: [f.kind], authContext: env } });
    const cookie = cookieFrom(await post(after, "/api/auth/sign-in/email", { email: ADMIN.email, password: ADMIN.password }));
    const body = await json(await call(after, "GET", "/api/admin/providers", undefined, cookie));
    expect(body.keysUnreadable).toBe(true);
    expect(await providerStatus(after, cookie, "faux")).toBe("unreadable");
    expect(await providerStatus(after, cookie, "openai")).toBe("env");

    f.ok();
    await call(after, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, cookie);
    expect(await providerStatus(after, cookie, "faux")).toBe("saved");
    expect((await json(await call(after, "GET", "/api/admin/providers", undefined, cookie))).keysUnreadable).toBe(false);
  });
});

async function connectFaux() {
  const s = await setup();
  s.ok();
  await call(s.app, "PUT", "/api/admin/providers/faux", { apiKey: KEY }, s.cookie);
  return s;
}

const enabled = async (app: App, cookie: string) => json(await call(app, "GET", "/api/models", undefined, cookie));

describe("enabled models", () => {
  it("start with the recommended short list and fill the defaults on the first connect", async () => {
    const { app, cookie } = await connectFaux();
    const body = await enabled(app, cookie);
    expect(body.models.map((m: { id: string }) => m.id).sort()).toEqual(["faux-mid", "faux-strong"]);
    expect(body.defaults).toEqual({
      strong: { provider: "faux", model: "faux-strong" },
      intermediate: { provider: "faux", model: "faux-mid" },
    });
  });

  it("can be searched in the catalog, added and removed", async () => {
    const { app, cookie } = await connectFaux();
    const found = await json(await call(app, "GET", "/api/admin/catalog/faux?q=router", undefined, cookie));
    expect(found.models).toEqual([expect.objectContaining({ id: "faux-router", name: "Faux Router", enabled: false })]);

    await call(app, "POST", "/api/admin/models", { provider: "faux", model: "faux-router", enabled: true }, cookie);
    expect((await enabled(app, cookie)).models.map((m: { id: string }) => m.id)).toContain("faux-router");

    await call(app, "POST", "/api/admin/models", { provider: "faux", model: "faux-router", enabled: false }, cookie);
    expect((await enabled(app, cookie)).models.map((m: { id: string }) => m.id)).not.toContain("faux-router");
  });

  it("refuses to remove a default model or enable one outside the catalog", async () => {
    const { app, cookie } = await connectFaux();
    const res = await call(app, "POST", "/api/admin/models", { provider: "faux", model: "faux-strong", enabled: false }, cookie);
    expect((await json(res)).error).toBe("is_default");
    const res2 = await call(app, "POST", "/api/admin/models", { provider: "faux", model: "nope", enabled: true }, cookie);
    expect((await json(res2)).error).toBe("unknown_model");
    const res3 = await call(app, "POST", "/api/admin/models", { provider: "anthropic", model: "claude-opus-5-5", enabled: true }, cookie);
    expect((await json(res3)).error).toBe("not_connected");
  });

  it("mark price 0 as unknown cost unless the model is :free or local", async () => {
    const { app, cookie } = await connectFaux();
    for (const model of ["faux-router", "faux-gift:free"])
      await call(app, "POST", "/api/admin/models", { provider: "faux", model, enabled: true }, cookie);
    const byId = Object.fromEntries((await enabled(app, cookie)).models.map((m: any) => [m.id, m.costUnknown]));
    expect(byId).toEqual({ "faux-strong": false, "faux-mid": false, "faux-router": true, "faux-gift:free": false });
    const tiers = Object.fromEntries((await enabled(app, cookie)).models.map((m: any) => [m.id, m.priceTier]));
    // By output price per million tokens: under 3 is $, under 15 is $$, else $$$; no tier when free or unknown.
    expect(tiers).toEqual({ "faux-strong": "$$$", "faux-mid": "$$", "faux-router": null, "faux-gift:free": null });
  });
});

describe("default models", () => {
  it("can be changed to any enabled model", async () => {
    const { app, cookie } = await connectFaux();
    const strong = { provider: "faux", model: "faux-mid" };
    const intermediate = { provider: "faux", model: "faux-strong" };
    expect((await call(app, "PUT", "/api/admin/defaults", { strong, intermediate }, cookie)).status).toBe(200);
    expect((await enabled(app, cookie)).defaults).toEqual({ strong, intermediate });

    const res = await call(app, "PUT", "/api/admin/defaults", { strong: { provider: "faux", model: "faux-router" }, intermediate }, cookie);
    expect((await json(res)).error).toBe("not_enabled");
  });

  it("keeps a default Spending limit the admin sets", async () => {
    const { app, cookie } = await connectFaux();
    expect((await enabled(app, cookie)).spendingLimit).toBe(1);
    expect((await call(app, "PUT", "/api/admin/spending-limit", { spendingLimit: 2.5 }, cookie)).status).toBe(200);
    expect((await enabled(app, cookie)).spendingLimit).toBe(2.5);
    for (const bad of [0, -1, "3"])
      expect((await json(await call(app, "PUT", "/api/admin/spending-limit", { spendingLimit: bad }, cookie))).error).toBe("invalid");
  });
});

describe("OpenAI-compatible endpoint", () => {
  it("lists the endpoint's models, sending the optional key", async () => {
    const server = await fakeOpenAiServer(["llama3", "qwen3"]);
    const { app, cookie } = await setup();
    const res = await call(app, "POST", "/api/admin/providers/compatible/probe", { baseUrl: server.url, apiKey: "local-key" }, cookie);
    expect(await json(res)).toEqual({ models: ["llama3", "qwen3"] });
    expect(server.seen).toContainEqual({ path: "/v1/models", auth: "Bearer local-key" });
    server.close();
  });

  it("saves marked models as local and free unless the admin gives a price", async () => {
    const server = await fakeOpenAiServer(["llama3", "qwen3", "mystery"]);
    const { app, cookie } = await setup();
    const res = await call(app, "PUT", "/api/admin/providers/compatible", {
      baseUrl: `${server.url}/v1`,
      models: [
        { id: "llama3" },
        { id: "qwen3", local: false, inputPrice: 0.5, outputPrice: 1.5, contextWindow: 65536, maxTokens: 8192 },
        { id: "mystery", local: false },
      ],
    }, cookie);
    expect(res.status).toBe(200);
    expect(server.seen.some((s) => s.path === "/v1/chat/completions")).toBe(true);
    expect(await providerStatus(app, cookie, "compatible")).toBe("saved");

    const byId = Object.fromEntries((await enabled(app, cookie)).models.map((m: any) => [m.id, m]));
    expect(byId.llama3).toMatchObject({ provider: "compatible", local: true, costUnknown: false, inputPrice: 0, outputPrice: 0 });
    expect(byId.qwen3).toMatchObject({ local: false, costUnknown: false, inputPrice: 0.5, outputPrice: 1.5, contextWindow: 65536, maxTokens: 8192 });
    expect(byId.mystery).toMatchObject({ local: false, costUnknown: true });
    expect((await enabled(app, cookie)).defaults.strong).toEqual({ provider: "compatible", model: "llama3" });
    server.close();
  });

  it("drops a removed model until the endpoint is read again", async () => {
    const server = await fakeOpenAiServer(["llama3", "qwen3"]);
    const { app, cookie } = await setup();
    await call(app, "PUT", "/api/admin/providers/compatible", { baseUrl: server.url, models: [{ id: "llama3" }, { id: "qwen3" }] }, cookie);
    await call(app, "POST", "/api/admin/models", { provider: "compatible", model: "qwen3", enabled: false }, cookie);
    expect((await enabled(app, cookie)).models.map((m: { id: string }) => m.id)).toEqual(["llama3"]);
    const catalog = await json(await call(app, "GET", "/api/admin/catalog/compatible", undefined, cookie));
    expect(catalog.models.map((m: { id: string }) => m.id)).toEqual(["llama3"]);
    server.close();
  });

  it("only reuses the saved key for the same URL", async () => {
    const first = await fakeOpenAiServer(["llama3"]);
    const other = await fakeOpenAiServer(["x"]);
    const { app, cookie } = await setup();
    await call(app, "PUT", "/api/admin/providers/compatible", { baseUrl: first.url, apiKey: "saved-key", models: [{ id: "llama3" }] }, cookie);
    await call(app, "POST", "/api/admin/providers/compatible/probe", { baseUrl: first.url }, cookie);
    expect(first.seen.at(-1)).toEqual({ path: "/v1/models", auth: "Bearer saved-key" });
    await call(app, "POST", "/api/admin/providers/compatible/probe", { baseUrl: other.url }, cookie);
    expect(other.seen.at(-1)).toEqual({ path: "/v1/models", auth: undefined });
    first.close();
    other.close();
  });

  it("shows the error when the endpoint can't be reached", async () => {
    const { app, cookie } = await setup();
    const res = await call(app, "PUT", "/api/admin/providers/compatible", { baseUrl: "http://127.0.0.1:9", models: [{ id: "x" }] }, cookie);
    expect(res.status).toBe(400);
    expect((await json(res)).error).toBe("test_failed");
  });
});

describe("session cost estimate with the defaults", () => {
  it("prices a typical Session from the table", async () => {
    const { app, cookie } = await connectFaux();
    // 12 Persona turns on faux-strong (1500 in / 500 out), 3 Moderator calls on faux-mid (3000 / 400),
    // 1 Synthesis on faux-strong (12000 / 1500): 0.144 + 0.015 + 0.0585.
    const { estimate } = await enabled(app, cookie);
    expect(estimate.usd).toBeCloseTo(0.2175, 6);
    expect(estimate).toMatchObject({ free: false, costUnknown: false });
  });

  it("is free on a local endpoint", async () => {
    const server = await fakeOpenAiServer(["llama3"]);
    const { app, cookie } = await setup();
    await call(app, "PUT", "/api/admin/providers/compatible", { baseUrl: server.url, models: [{ id: "llama3" }] }, cookie);
    expect((await enabled(app, cookie)).estimate).toMatchObject({ usd: 0, free: true, costUnknown: false });
    server.close();
  });

  it("is absent before any provider is connected", async () => {
    const { app, cookie } = await setup();
    expect(await enabled(app, cookie)).toEqual({ models: [], defaults: { strong: null, intermediate: null }, estimate: null, spendingLimit: 1 });
  });
});

