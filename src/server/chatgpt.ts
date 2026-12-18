import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { chatgptApi, issuer, planScope, resource, scopes, PlanError, type Grant } from "./chatgpt-api.ts";
import type { Db } from "./db.ts";
import type { PersonalModel } from "./llm.ts";
import { personalConnection, setting } from "./schema.ts";
import { sealer } from "./sealer.ts";

type Profile = {
  clientId: string;
  sub: string;
  grant?: Grant;
  models: { id: string; name: string }[];
  selected?: string;
  issue?: string;
  welcomed?: boolean;
};
type Attempt = {
  user: string; session: string; origin: string; redirect: string;
  verifier: string; nonce: string; clientId?: string; expires: number;
};
type PendingCallback = Attempt & { code?: string; issued?: string };
type Env = { Variables: { userId: string; isAdmin: boolean; loginId: string } };
const random = () => randomBytes(32).toString("base64url");
const allowed = (g: Grant) => g.access && g.scopes.split(/\s+/).includes(planScope);

export function createChatgpt(db: Db, secret: string, baseURL?: string, request: typeof fetch = fetch) {
  const api = chatgptApi(request);
  const attempts = new Map<string, Attempt>();
  const returns = new Map<string, PendingCallback>();
  const exchanging = new Map<string, string>();
  const refreshing = new Map<string, Promise<void>>();
  const routes = new Hono<Env>();

  function local(c: Context) {
    const url = new URL(c.req.url);
    return (!baseURL || new URL(baseURL).origin === url.origin) && url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  }

  function hostId() {
    const key = "chatgpt_host";
    db.insert(setting).values({ key, value: "urn:uuid:" + randomUUID() }).onConflictDoNothing().run();
    return db.select().from(setting).where(eq(setting.key, key)).get()!.value;
  }

  function read(user: string): Profile | undefined {
    const row = db.select().from(personalConnection).where(and(
      eq(personalConnection.userId, user), eq(personalConnection.provider, "chatgpt"),
    )).get();
    if (!row) return;
    const raw = sealer(secret, "chatgpt:" + user).open(row.sealed);
    if (!raw) return { sub: "", clientId: "", issue: "reconnect", models: [] };
    return JSON.parse(raw);
  }

  function save(user: string, profile: Profile) {
    const sealed = sealer(secret, "chatgpt:" + user).seal(JSON.stringify(profile));
    db.insert(personalConnection).values({ userId: user, provider: "chatgpt", sealed }).onConflictDoUpdate({
      target: [personalConnection.userId, personalConnection.provider], set: { sealed },
    }).run();
  }

  function clearPending(user: string) {
    exchanging.delete(user);
    for (const map of [attempts, returns]) {
      for (const [key, a] of map) if (user === a.user || a.expires <= Date.now()) map.delete(key);
    }
  }

  routes.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    c.header("Referrer-Policy", "no-referrer");
    if (!local(c) || !c.get("isAdmin") || (c.req.method !== "GET" && c.req.header("origin") !== new URL(c.req.url).origin))
      return c.json({ error: "forbidden" }, 403);
    await next();
  });

  routes.get("/", c => {
    const p = read(c.get("userId"));
    return c.json({ models: p?.models ?? [], registered: !!p?.clientId, selected: p?.selected, connected: !!p?.grant, issue: p?.issue });
  });

  routes.post("/start", async c => {
    const user = c.get("userId");
    const previous = read(user);
    const newAccount = (await c.req.json().catch(() => null))?.newAccount === true;
    if (previous?.grant) return c.json({ error: "disconnect_first" }, 409);
    const clientId = newAccount ? undefined : previous?.clientId || undefined;
    const url = new URL(c.req.url);
    const origin = url.origin;
    url.hostname = "127.0.0.1";
    const redirect = url.origin + "/auth/callback";
    const state = random(), nonce = random(), verifier = random();
    clearPending(user);
    attempts.set(state, { user, session: c.get("loginId"), origin, redirect, nonce, verifier, clientId, expires: Date.now() + 600_000 });
    const query = new URLSearchParams({
      client_id: clientId ?? "dynamic_agent_client", ext_agent_host_id: hostId(), response_type: "code",
      redirect_uri: redirect, scope: scopes, resource, state, nonce, code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    if (!clientId) query.set("agent_name_hint", "Polifonia");
    if (clientId && previous?.issue === "permission") query.set("prompt", "consent");
    return c.json({ url: issuer + "/api/accounts/authorize?" + query });
  });

  // The required numeric loopback callback cannot read a localhost cookie. Send a single-use
  // ticket back to the original origin before exchanging any code. Never forward the code.
  function callback(c: Context) {
    c.header("Cache-Control", "no-store");
    c.header("Referrer-Policy", "no-referrer");
    const state = c.req.query("state") ?? "";
    const a = attempts.get(state);
    attempts.delete(state);
    const url = new URL(c.req.url);
    if (!a || a.expires <= Date.now() || url.origin + url.pathname !== a.redirect) return c.body(null, 400);
    const ticket = random();
    returns.set(ticket, { ...a, code: c.req.query("error") ? undefined : c.req.query("code"), issued: c.req.query("client_id") });
    return c.redirect(a.origin + "/api/chatgpt/finish?ticket=" + ticket, 303);
  }

  routes.get("/finish", async c => {
    const ticket = c.req.query("ticket") ?? "";
    const a = returns.get(ticket);
    returns.delete(ticket);
    const redirect = (result: string) => c.redirect("/app/#admin/chatgpt/" + result, 303);
    if (!a || a.user !== c.get("userId") || a.session !== c.get("loginId") ||
      a.origin !== new URL(c.req.url).origin || a.expires <= Date.now()) return redirect("failed");
    if (!a.code) return redirect("cancelled");
    const clientId = a.clientId ?? a.issued;
    if (!clientId || clientId === "dynamic_agent_client" || (a.issued && a.issued !== clientId)) return redirect("failed");
    exchanging.set(a.user, ticket);
    try {
      const prior = read(a.user);
      const grant = await api.token(clientId, { grant_type: "authorization_code", code: a.code, code_verifier: a.verifier, redirect_uri: a.redirect });
      const sub = await api.verify(grant.idToken, clientId, a.nonce);
      if (a.clientId && (prior?.sub !== sub || prior.clientId !== clientId)) return redirect("failed");
      if (exchanging.get(a.user) !== ticket) {
        await api.revoke(clientId, grant.refresh);
        return redirect("cancelled");
      }
      if (!allowed(grant)) {
        save(a.user, { clientId, sub, models: [], issue: "permission", welcomed: prior?.welcomed });
        return redirect("permission");
      }
      const models = await api.catalog(grant.access).catch(async () => {
        await api.revoke(clientId, grant.refresh);
        return null;
      });
      if (!models) {
        if (exchanging.get(a.user) === ticket)
          save(a.user, { clientId, sub, models: [], issue: "failed", welcomed: prior?.welcomed });
        return redirect("failed");
      }
      if (exchanging.get(a.user) !== ticket) {
        await api.revoke(clientId, grant.refresh);
        return redirect("cancelled");
      }
      const selected = models.find(m => m.id === prior?.selected)?.id ?? models[0].id;
      save(a.user, { clientId, sub, grant, models, selected, welcomed: true });
      return redirect(prior?.welcomed ? "connected" : "welcome");
    } catch {
      return redirect("failed");
    } finally {
      if (exchanging.get(a.user) === ticket) exchanging.delete(a.user);
    }
  });

  routes.post("/select", async c => {
    const user = c.get("userId");
    const model = (await c.req.json().catch(() => null))?.model;
    const p = read(user);
    if (!p || (model !== null && (!p.grant || !p.models.some(m => m.id === model))))
      return c.json({ error: "invalid" }, 400);
    save(user, { ...p, selected: model ?? undefined, issue: p.issue === "limit" ? undefined : p.issue });
    return c.json({ ok: true });
  });

  routes.post("/disconnect", async c => {
    const user = c.get("userId");
    clearPending(user);
    await refreshing.get(user)?.catch(() => {});
    const p = read(user);
    if (p) save(user, { clientId: p.clientId, sub: p.sub, models: [], welcomed: p.welcomed });
    const revoked = !p?.grant || await api.revoke(p.clientId, p.grant.refresh);
    return c.json({ revoked });
  });

  async function refresh(user: string, p: Profile) {
    if (!p.grant?.refresh) throw new PlanError("reconnect");
    const grant = await api.token(p.clientId, { grant_type: "refresh_token", refresh_token: p.grant.refresh }, p.grant);
    if (!allowed(grant)) throw new PlanError("reconnect");
    const current = read(user);
    if (current?.grant?.refresh === p.grant.refresh) save(user, { ...current, grant });
  }

  function active(user: string): PersonalModel | undefined {
    const p = read(user);
    if (!p?.selected) return;
    const model = p.selected;
    return {
      provider: "chatgpt", model, issue: p.issue, name: p.models.find(m => m.id === model)?.name ?? model,
      async complete(req) {
        try {
          const current = read(user);
          if (current?.issue) throw new PlanError(current.issue);
          if (!current?.grant || current.clientId !== p.clientId) throw new PlanError("disconnected");
          if (current.grant.expires <= Date.now() + 60_000) {
            if (!refreshing.has(user)) refreshing.set(user, refresh(user, current).finally(() => refreshing.delete(user)));
            await refreshing.get(user);
          }
          const fresh = read(user);
          if (!fresh?.grant || fresh.clientId !== p.clientId) throw new PlanError("disconnected");
          return await api.complete(fresh.grant.access, model, req);
        } catch (error) {
          // Never propagate upstream response bodies, credentials or request headers into Session logs.
          const failure = error instanceof PlanError ? error : new PlanError("failed");
          const latest = read(user);
          if (latest?.grant && latest.clientId === p.clientId && ["reconnect", "limit"].includes(failure.message))
            save(user, { ...latest, issue: failure.message, grant: failure.message === "limit" ? latest.grant : undefined });
          throw failure;
        }
      },
    };
  }

  routes.onError((_, c) => c.json({ error: "chatgpt_failed" }, 400));
  return { routes, callback, local, active };
}
