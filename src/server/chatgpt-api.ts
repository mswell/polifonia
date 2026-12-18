import { createLocalJWKSet, jwtVerify } from "jose";
import { Stream } from "openai/core/streaming";
import { z } from "zod";
import type { CompleteResult, CompletionRequest } from "./llm.ts";

export const issuer = "https://auth.openai.com";
export const resource = "https://api.openai.com/v1";
export const planScope = "chatgpt.tokens.use.direct";
export const scopes = "openid profile email offline_access resource.invoke " + planScope;

export class PlanError extends Error {}
const tokenSchema = z.object({
  access_token: z.string().min(1).optional(), refresh_token: z.string().min(1).optional(),
  expires_in: z.number().positive().optional(), id_token: z.string().optional(), scope: z.string().optional(),
});
export type Grant = { access: string; refresh: string; expires: number; scopes: string; idToken: string };

export function chatgptApi(request: typeof fetch) {
  const get = (url: string, init?: RequestInit) =>
    request(url, { redirect: "error", signal: AbortSignal.timeout(15_000), ...init });
  const post = (url: string, params: Record<string, string>) =>
    get(url, { method: "POST", body: new URLSearchParams(params) });

  async function token(clientId: string, params: Record<string, string>, previous?: Grant): Promise<Grant> {
    const response = await post(issuer + "/api/accounts/oauth/token", { client_id: clientId, resource, ...params });
    if (!response.ok) throw new PlanError(response.status === 400 || response.status === 401 ? "reconnect" : "failed");
    const result = tokenSchema.parse(await response.json());
    return {
      access: result.access_token ?? "", refresh: result.refresh_token ?? previous?.refresh ?? "",
      expires: Date.now() + (result.expires_in ?? 0) * 1000,
      scopes: result.scope ?? previous?.scopes ?? "", idToken: result.id_token ?? previous?.idToken ?? "",
    };
  }

  async function verify(idToken: string, clientId: string, nonce: string) {
    const res = await get(issuer + "/.well-known/jwks.json");
    if (!res.ok) throw new PlanError("failed");
    const { payload } = await jwtVerify(idToken, createLocalJWKSet(await res.json()), {
      issuer, audience: clientId, algorithms: ["RS256", "ES256"], requiredClaims: ["exp", "sub", "nonce"],
    });
    if (!payload.sub || payload.nonce !== nonce || (payload.azp && payload.azp !== clientId)) throw new PlanError("failed");
    return payload.sub;
  }

  async function revoke(clientId: string, refresh: string) {
    if (!refresh) return false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const discovery = await get(issuer + "/.well-known/openid-configuration");
        const config = await discovery.json();
        if (config.issuer !== issuer || new URL(config.revocation_endpoint).origin !== issuer) return false;
        const res = await post(config.revocation_endpoint, { client_id: clientId, token: refresh, token_type_hint: "refresh_token" });
        if (res.status < 500) return res.status === 200;
      } catch { /* One retry before warning that only the local copy was removed. */ }
      if (!attempt) await new Promise(resolve => setTimeout(resolve, 500));
    }
    return false;
  }

  async function catalog(access: string) {
    const res = await get(resource + "/models", { headers: { authorization: "Bearer " + access } });
    if (!res.ok) throw new PlanError("failed");
    const { models } = z.object({ models: z.array(z.unknown()) }).parse(await res.json());
    const visible = z.object({ visibility: z.literal("list"), slug: z.string().min(1), display_name: z.string().min(1) });
    const list = models.flatMap(model => {
      const item = visible.safeParse(model);
      return item.success ? [{ id: item.data.slug, name: item.data.display_name }] : [];
    });
    if (!list.length) throw new PlanError("noModels");
    return list;
  }

  async function complete(access: string, model: string, req: CompletionRequest): Promise<CompleteResult> {
    // The plan route doesn't accept max_output_tokens or ordinary top-level function tools.
    // Reuse the Session's validated plain-JSON path for every structured reply.
    const instructions = (req.system ?? "") + (req.tool
      ? "\nReturn only a JSON object for " + req.tool.name + " matching this schema: " + JSON.stringify(req.tool.schema) : "");
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(180_000), ...(req.signal ? [req.signal] : [])]);
    const res = await get(resource + "/responses", {
      method: "POST", signal, headers: { authorization: "Bearer " + access, "content-type": "application/json" },
      body: JSON.stringify({ model, instructions, input: [{ role: "user", content: req.prompt }], store: false, stream: true }),
    });
    if (!res.ok) {
      const code = (await res.json().catch(() => null))?.error?.code;
      throw failure(code, res.status);
    }
    type Event = { type: string; delta?: string; response?: { error?: { code?: string }; usage?: { input_tokens: number; output_tokens: number } } };
    let text = "";
    for await (const event of Stream.fromSSEResponse<Event>(res, controller)) {
      if (event.type === "response.output_text.delta") text += event.delta ?? "";
      if (event.type === "response.failed" || event.type === "response.incomplete") throw failure(event.response?.error?.code);
      if (event.type === "response.completed") {
        const usage = event.response?.usage;
        return { text: text.trim(), inputTokens: usage?.input_tokens ?? 0, outputTokens: usage?.output_tokens ?? 0,
          cost: 0, costUnknown: true, truncated: false };
      }
    }
    throw new PlanError("failed");
  }

  return { token, verify, catalog, complete, revoke };
}

function failure(code?: string, status?: number) {
  if (code === "subscription_sharing_usage_limit_exceeded" || code === "subscription_sharing_usage_unavailable" || status === 429)
    return new PlanError("limit");
  return new PlanError(status === 401 || status === 403 ? "reconnect" : "failed");
}
