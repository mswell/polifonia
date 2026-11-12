import {
  envApiKeyAuth,
  fauxAssistantMessage,
  fauxProvider,
  type AuthContext,
} from "@earendil-works/pi-ai";
import { createApp, type AppOptions } from "../src/server/app.ts";
import { openDb, type Db } from "../src/server/db.ts";
import type { ProviderKind } from "../src/server/llm.ts";

export const SECRET = "test-secret-test-secret-test-secret-00";
export const ADMIN = { name: "Ana", email: "ana@example.com", password: "correct horse battery" };

export type App = ReturnType<typeof createApp>;

/** Env seen by pi-ai in tests: only what the test sets, never the developer's shell. */
export function fakeEnv(vars: Record<string, string> = {}): AuthContext {
  return { env: async (name) => vars[name], fileExists: async () => false };
}

const zero = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

/** A scripted provider that behaves like a real one: it needs a key (FAUX_API_KEY or saved). */
export function makeFaux(id = "faux") {
  const faux = fauxProvider({
    provider: id,
    models: [
      { id: "faux-strong", name: "Faux Strong", cost: { input: 3, output: 15, cacheRead: 0, cacheWrite: 0 } },
      { id: "faux-mid", name: "Faux Mid", cost: { input: 1, output: 5, cacheRead: 0, cacheWrite: 0 } },
      { id: "faux-router", name: "Faux Router", cost: zero },
      { id: "faux-gift:free", name: "Faux Gift", cost: zero },
    ],
  });
  const kind: ProviderKind = {
    id,
    name: id,
    strong: ["faux-strong"],
    intermediate: ["faux-mid"],
    create: () => ({ ...faux.provider, auth: { apiKey: envApiKeyAuth("Faux key", ["FAUX_API_KEY"]) } }),
  };
  /** Queues `n` successful replies (e.g. for the test call made when a provider is saved). */
  const ok = (n = 1) => faux.appendResponses(Array.from({ length: n }, () => fauxAssistantMessage("OK")));
  return { faux, kind, ok };
}

export function makeApp(opts: Partial<AppOptions> & { db?: Db } = {}) {
  return createApp({
    secret: SECRET,
    db: openDb(":memory:"),
    installCode: "INSTALL-123",
    retryDelayMs: 0,
    ...opts,
    llm: { authContext: fakeEnv(), ...opts.llm },
  });
}

export function call(app: App, method: string, path: string, body?: unknown, cookie?: string) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json", origin: "http://localhost", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const post = (app: App, path: string, body: unknown, cookie?: string) => call(app, "POST", path, body, cookie);

/** Turns Set-Cookie headers into a Cookie header, like a browser would. */
export function cookieFrom(res: Response) {
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

export async function sessionUser(app: App, cookie: string) {
  const res = await app.request("/api/auth/get-session", { headers: { cookie } });
  return ((await res.json()) as { user: { email: string; role: string } } | null)?.user ?? null;
}

/** Creates the first admin and returns their cookie. */
export async function signUpAdmin(app: App) {
  return cookieFrom(await post(app, "/api/setup", { ...ADMIN, code: "INSTALL-123" }));
}

/** A tiny OpenAI-compatible server (like Ollama): lists models and streams "OK". Records auth headers. */
export async function fakeOpenAiServer(modelIds: string[]) {
  const { createServer } = await import("node:http");
  const seen: { path: string; auth?: string }[] = [];
  const server = createServer((req, res) => {
    seen.push({ path: req.url ?? "", auth: req.headers.authorization });
    if (req.url === "/v1/models") {
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ object: "list", data: modelIds.map((id) => ({ id, object: "model" })) }));
    }
    if (req.url === "/v1/chat/completions") {
      req.resume();
      res.setHeader("content-type", "text/event-stream");
      const chunk = (delta: object, finish: string | null, usage?: object) =>
        `data: ${JSON.stringify({ id: "c1", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, delta, finish_reason: finish }], ...(usage ? { usage } : {}) })}\n\n`;
      res.write(chunk({ role: "assistant", content: "OK" }, null));
      res.write(chunk({}, "stop", { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 }));
      return res.end("data: [DONE]\n\n");
    }
    res.statusCode = 404;
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}`, seen, close: () => server.close() };
}

export async function json(res: Response) {
  return (await res.json()) as any;
}

/** Admin signed up, faux provider connected (faux-strong / faux-mid enabled and default). */
export async function appWithFaux() {
  const db = openDb(":memory:");
  const f = makeFaux();
  const app = makeApp({ db, llm: { extraProviders: [f.kind] } });
  const cookie = await signUpAdmin(app);
  f.ok();
  await call(app, "PUT", "/api/admin/providers/faux", { apiKey: "sk-faux" }, cookie);
  return { app, db, cookie, ...f };
}

/**
 * Adds a second account straight in the database and signs it in.
 * ponytail: a shortcut past the invite flow (covered in accounts.test.ts) for tests that only need another account.
 */
export async function addAccount(app: App, db: Db, email: string, role: "user" | "admin" = "user") {
  const { hashPassword } = await import("better-auth/crypto");
  const { account, user } = await import("../src/server/schema.ts");
  const id = crypto.randomUUID();
  const now = new Date();
  db.insert(user).values({ id, name: email, email, emailVerified: false, role, createdAt: now, updatedAt: now }).run();
  db.insert(account)
    .values({ id: crypto.randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword("password-123"), createdAt: now, updatedAt: now })
    .run();
  return cookieFrom(await post(app, "/api/auth/sign-in/email", { email, password: "password-123" }));
}
