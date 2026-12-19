// The only module that knows pi-ai (docs/v1.md §14). Everything else talks to models through here.
import { AsyncLocalStorage } from "node:async_hooks";
import { sealer } from "./sealer.ts";
import {
  Type,
  calculateCost,
  createModels,
  createProvider,
  defaultProviderAuthContext,
  type AuthContext,
  type Credential,
  type CredentialStore,
  type Model,
  type Provider,
} from "@earendil-works/pi-ai";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { amazonBedrockProvider } from "@earendil-works/pi-ai/providers/amazon-bedrock";
import { azureProvider } from "@earendil-works/pi-ai/providers/azure";
import { googleProvider } from "@earendil-works/pi-ai/providers/google";
import { googleVertexProvider } from "@earendil-works/pi-ai/providers/google-vertex";
import { openaiProvider } from "@earendil-works/pi-ai/providers/openai";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { and, eq } from "drizzle-orm";
import type { Db } from "./db.ts";
import { enabledModel, provider as providerTable, setting } from "./schema.ts";

export type ProviderKind = {
  id: string;
  name: string;
  /** Bedrock, Azure and Vertex: configured through the environment only. */
  envOnly?: boolean;
  /** Recommended models, enabled on connect: one strong and one intermediate per vendor. */
  strong: string[];
  intermediate: string[];
  create: () => Provider;
};

// ponytail: hand-picked from the pi-ai 1.4.0 catalog; revisit on the monthly pi-ai update (a test checks they exist).
export const PROVIDER_KINDS: ProviderKind[] = [
  {
    id: "openrouter",
    name: "OpenRouter",
    strong: ["anthropic/claude-opus-5.5", "openai/gpt-5.6-sol", "google/gemini-4-argon", "deepseek/deepseek-v4-pro-0813"],
    intermediate: ["anthropic/claude-sonnet-5.5", "openai/gpt-5.6-terra", "google/gemini-3.8-flash", "deepseek/deepseek-v4.1-flash"],
    create: openrouterProvider,
  },
  { id: "anthropic", name: "Anthropic", strong: ["claude-opus-5-5"], intermediate: ["claude-sonnet-5-5"], create: anthropicProvider },
  { id: "openai", name: "OpenAI", strong: ["gpt-5.6-sol"], intermediate: ["gpt-5.6-terra"], create: openaiProvider },
  { id: "google", name: "Google", strong: ["gemini-4-argon"], intermediate: ["gemini-3.8-flash"], create: googleProvider },
  {
    id: "amazon-bedrock",
    name: "Amazon Bedrock",
    envOnly: true,
    strong: ["global.anthropic.claude-opus-5-5"],
    intermediate: ["global.anthropic.claude-sonnet-5-5"],
    create: amazonBedrockProvider,
  },
  { id: "azure", name: "Azure OpenAI", envOnly: true, strong: ["gpt-5.6-sol"], intermediate: ["gpt-5.6-terra"], create: azureProvider },
  {
    id: "google-vertex",
    name: "Vertex AI",
    envOnly: true,
    strong: ["gemini-4-argon"],
    intermediate: ["gemini-3.8-flash"],
    create: googleVertexProvider,
  },
];

export type ModelRef = { provider: string; model: string };
export type Defaults = { strong: ModelRef | null; intermediate: ModelRef | null };

/** pi-ai can't tell "free" from "no price" (routers like openrouter/auto list 0). docs/v1.md §4. */
function isCostUnknown(m: Model<string>, local: boolean) {
  return m.cost.input === 0 && m.cost.output === 0 && !local && !m.id.endsWith(":free");
}

/** Some models put their reasoning inline; an unclosed <think> runs to the end (cut by maxTokens). */
const withoutThinking = (text: string) => text.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();

/** The OpenAI-compatible endpoint (Ollama, vLLM, LiteLLM): no catalog, the admin marks models. */
export const COMPATIBLE = "compatible";
const COMPATIBLE_NAME = "OpenAI-compatible endpoint";

type CompatModelRow = {
  modelId: string;
  name?: string | null;
  local?: boolean | null;
  inputPrice?: number | null;
  outputPrice?: number | null;
  contextWindow?: number | null;
  maxTokens?: number | null;
};

// ponytail: /v1/models says nothing about limits; these defaults are editable under "advanced".
const COMPAT_CONTEXT = 32_768;
const COMPAT_MAX_TOKENS = 4_096;

function compatModel(baseUrl: string, r: CompatModelRow): Model<"openai-completions"> {
  const paid = !r.local;
  return {
    id: r.modelId,
    name: r.name ?? r.modelId,
    api: "openai-completions",
    provider: COMPATIBLE,
    baseUrl,
    reasoning: false,
    input: ["text"],
    cost: { input: paid ? (r.inputPrice ?? 0) : 0, output: paid ? (r.outputPrice ?? 0) : 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: r.contextWindow ?? COMPAT_CONTEXT,
    maxTokens: r.maxTokens ?? COMPAT_MAX_TOKENS,
    // Ollama, vLLM and SGLang reject these (pi-ai README, "createProvider").
    compat: { supportsDeveloperRole: false, supportsReasoningEffort: false },
  };
}

function compatProvider(baseUrl: string, rows: CompatModelRow[]): Provider {
  return createProvider({
    id: COMPATIBLE,
    name: COMPATIBLE_NAME,
    baseUrl,
    // The key is optional: a local server usually has none.
    auth: {
      apiKey: {
        name: "Endpoint key",
        // pi-ai's OpenAI client needs some key; keyless servers ignore the placeholder.
        resolve: async ({ credential }) =>
          credential?.key ? { auth: { apiKey: credential.key }, source: "stored credential" } : { auth: { apiKey: "none" } },
      },
    },
    models: rows.map((r) => compatModel(baseUrl, r)),
    api: openAICompletionsApi(),
  });
}

/** Accepts "http://host:11434" or ".../v1"; returns the API root ending in /vN. */
function normalizeBaseUrl(raw: unknown) {
  let url: URL;
  try {
    url = new URL(String(raw ?? "").trim());
  } catch {
    throw new LlmError("invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new LlmError("invalid_url");
  const path = url.pathname.replace(/\/+$/, "");
  return url.origin + (/\/v\d+$/.test(path) ? path : `${path}/v1`);
}

const price = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
const positiveInt = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : undefined);

/** $/$$/$$$ for the model picker, by output price per million tokens. None when free or unknown. */
function priceTier(m: Model<string>, local: boolean): "$" | "$$" | "$$$" | null {
  if (local || m.cost.output === 0) return null;
  return m.cost.output < 3 ? "$" : m.cost.output < 15 ? "$$" : "$$$";
}

const pick = (r: ModelRef): ModelRef => ({ provider: r.provider, model: r.model });

export type Reasoning = "off" | "low";

export type CompletionRequest = {
  system?: string;
  prompt: string;
  reasoning: Reasoning;
  maxTokens?: number;
  signal?: AbortSignal;
  /** Offer one tool (JSON schema) for structured output; strict schemas where the provider supports them. */
  tool?: { name: string; description: string; schema: Record<string, unknown> };
};

export type PersonalModel = ModelRef & {
  issue?: string;
  name: string;
  complete: (req: CompletionRequest) => Promise<CompleteResult>;
};

export type CompleteResult = {
  text: string;
  /** Arguments of the requested tool, when the model called it. */
  toolArgs?: unknown;
  inputTokens: number;
  outputTokens: number;
  /** OpenRouter response cost in USD when available, otherwise the catalog estimate. */
  cost: number;
  costUnknown: boolean;
  /** The model hit maxTokens. */
  truncated: boolean;
};

export type ProviderStatus = "none" | "saved" | "unreadable" | "env";

export type LlmOptions = {
  /** Where pi-ai reads env vars and files. Tests inject a fake one. */
  authContext?: AuthContext;
  /** Extra provider kinds, e.g. the faux provider in tests. */
  extraProviders?: ProviderKind[];
};

export class LlmError extends Error {
  code: string;
  constructor(code: string, message = code) {
    super(message);
    this.code = code;
  }
}

export function createLlm(db: Db, secret: string, opts: LlmOptions = {}) {
  const authContext = opts.authContext ?? defaultProviderAuthContext();
  const kinds = [...PROVIDER_KINDS, ...(opts.extraProviders ?? [])];
  const kindById = new Map(kinds.map((k) => [k.id, k]));
  const box = sealer(secret);
  // Session loops outlive their HTTP request. Keep their selected connection isolated across concurrent runs.
  const personal = new AsyncLocalStorage<PersonalModel>();
  const matches = (m: PersonalModel, ref: ModelRef) => m.provider === ref.provider && m.model === ref.model;

  const row = (id: string) => db.select().from(providerTable).where(eq(providerTable.id, id)).get();

  const credentials: CredentialStore = {
    async read(id) {
      const sealed = row(id)?.credential;
      const text = sealed ? box.open(sealed) : null;
      return text ? (JSON.parse(text) as Credential) : undefined;
    },
    async list() {
      return db
        .select({ id: providerTable.id, credential: providerTable.credential })
        .from(providerTable)
        .all()
        .filter((r) => r.credential)
        .map((r) => ({ providerId: r.id, type: "api_key" as const }));
    },
    async modify(id, fn) {
      const next = await fn(await credentials.read(id));
      if (next) writeCredential(id, next);
      return next ?? credentials.read(id);
    },
    async delete(id) {
      db.update(providerTable).set({ credential: null, updatedAt: new Date() }).where(eq(providerTable.id, id)).run();
    },
  };

  function writeCredential(id: string, credential: Credential | null) {
    const now = new Date();
    const sealed = credential ? box.seal(JSON.stringify(credential)) : null;
    db.insert(providerTable)
      .values({ id, credential: sealed, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: providerTable.id, set: { credential: sealed, updatedAt: now } })
      .run();
  }

  // A sealed known value tells "POLIFONIA_SECRET changed" apart from "no keys yet" (docs/v1.md §12).
  const CHECK = "polifonia";
  const getSetting = (key: string) => db.select().from(setting).where(eq(setting.key, key)).get()?.value;
  const putSetting = (key: string, value: string) =>
    db.insert(setting).values({ key, value }).onConflictDoUpdate({ target: setting.key, set: { value } }).run();
  const check = getSetting("secret_check");
  let keysUnreadable = !!check && box.open(check) !== CHECK;
  if (!check) putSetting("secret_check", box.seal(CHECK));

  /** Once no saved key is unreadable any more, the current secret becomes the reference. */
  function settleSecretCheck() {
    if (!keysUnreadable) return;
    const rows = db.select({ credential: providerTable.credential }).from(providerTable).all();
    if (rows.some((r) => r.credential && box.open(r.credential) === null)) return;
    putSetting("secret_check", box.seal(CHECK));
    keysUnreadable = false;
  }

  const models = createModels({ credentials, authContext });
  for (const kind of kinds) models.setProvider(kind.create());

  const compatRows = () =>
    db.select().from(enabledModel).where(eq(enabledModel.providerId, COMPATIBLE)).orderBy(enabledModel.createdAt).all();

  function registerCompatible() {
    const baseUrl = row(COMPATIBLE)?.baseUrl;
    if (baseUrl) models.setProvider(compatProvider(baseUrl, compatRows()));
  }
  registerCompatible();

  async function status(id: string): Promise<ProviderStatus> {
    const r = row(id);
    if (r) return r.credential && box.open(r.credential) === null ? "unreadable" : "saved";
    try {
      return (await models.getAuth(id)) ? "env" : "none";
    } catch {
      return "none";
    }
  }

  function enable(providerId: string, modelIds: string[]) {
    const now = new Date();
    for (const modelId of modelIds) {
      db.insert(enabledModel).values({ providerId, modelId, createdAt: now }).onConflictDoNothing().run();
    }
  }

  const sameRef = (a: ModelRef | null, b: ModelRef) => !!a && a.provider === b.provider && a.model === b.model;
  const enabledRows = () => db.select().from(enabledModel).orderBy(enabledModel.createdAt).all();

  /** The pi-ai model behind a ref, or undefined when its provider or catalog no longer has it. */
  function lookup(ref: ModelRef): { model: Model<string>; local: boolean } | undefined {
    const model = models.getModel(ref.provider, ref.model);
    if (!model) return undefined;
    const local = ref.provider === COMPATIBLE && !!compatRows().find((r) => r.modelId === ref.model)?.local;
    return { model, local };
  }

  function describe({ model, local }: { model: Model<string>; local: boolean }) {
    return {
      provider: model.provider,
      id: model.id,
      name: model.name,
      vendor: model.provider === "openrouter" ? model.id.split("/")[0] : model.provider,
      inputPrice: model.cost.input,
      outputPrice: model.cost.output,
      local,
      costUnknown: isCostUnknown(model, local),
      priceTier: priceTier(model, local),
      contextWindow: model.contextWindow,
      maxTokens: model.maxTokens,
    };
  }

  function getDefaults(): Defaults {
    const read = (key: string) => {
      const v = getSetting(key);
      return v ? (JSON.parse(v) as ModelRef) : null;
    };
    return { strong: read("default_strong"), intermediate: read("default_intermediate") };
  }

  /** The Spending limit new, suggested and built-in Tables start with; the admin sets it (US$ 1 until then). */
  const defaultSpendingLimit = () => Number(getSetting("default_spending_limit") ?? 1);

  /** Fills an empty (or no longer enabled) default with the first enabled recommended model of that tier, else the first enabled one. */
  function ensureDefaults() {
    const rows = enabledRows();
    const current = getDefaults();
    for (const tier of ["strong", "intermediate"] as const) {
      const ref = current[tier];
      if (ref && rows.some((r) => sameRef(ref, { provider: r.providerId, model: r.modelId }))) continue;
      if (rows.length === 0) continue;
      const choice = rows.find((r) => kindById.get(r.providerId)?.[tier].includes(r.modelId)) ?? rows[0];
      putSetting(`default_${tier}`, JSON.stringify({ provider: choice.providerId, model: choice.modelId }));
    }
  }

  async function savedKey(id: string) {
    const c = await credentials.read(id);
    return c?.type === "api_key" ? c.key : undefined;
  }

  /** The saved endpoint key, but only for the URL it was saved with: never send it to a new host. */
  const savedEndpointKey = async (baseUrl: string) =>
    row(COMPATIBLE)?.baseUrl === baseUrl ? savedKey(COMPATIBLE) : undefined;

  const typedKey = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  /** A provider configured by env counts as connected the first time it is seen, like a saved one. */
  async function connectEnvProviders() {
    for (const k of kinds) {
      if (getSetting(`connected:${k.id}`) || row(k.id) || (await status(k.id)) !== "env") continue;
      enable(k.id, [...k.strong, ...k.intermediate]);
      putSetting(`connected:${k.id}`, "1");
    }
    ensureDefaults();
  }
  const ready = connectEnvProviders();

  /** Rough cost of one Session with the default models, from the price table (docs/v1.md §11). */
  function estimateSession(d: Defaults) {
    const strong = d.strong && lookup(d.strong);
    const mid = d.intermediate && lookup(d.intermediate);
    if (!strong || !mid) return null;
    // ponytail: fixed shape of a typical Session (4 Personas × 3 Rounds, 3 Moderator calls, 1 Synthesis);
    // replace with real averages once Sessions record their usage.
    const calls: [Model<string>, number, number, number][] = [
      [strong.model, 12, 1_500, 500],
      [mid.model, 3, 3_000, 400],
      [strong.model, 1, 12_000, 1_500],
    ];
    const usd = calls.reduce((sum, [m, n, inTok, outTok]) => sum + (n * (inTok * m.cost.input + outTok * m.cost.output)) / 1e6, 0);
    return {
      usd,
      free: strong.local && mid.local,
      costUnknown: isCostUnknown(strong.model, strong.local) || isCostUnknown(mid.model, mid.local),
    };
  }

  /**
   * One cheap request with the given key, in a throwaway collection so nothing is stored on failure.
   * The key goes through a credential store, so auth resolves exactly as it will for real calls.
   */
  async function testCall(provider: Provider, model: Model<string> | undefined, apiKey?: string) {
    if (!model) throw new LlmError("no_model");
    const credential: Credential | undefined = apiKey ? { type: "api_key", key: apiKey } : undefined;
    const store: CredentialStore = {
      read: async () => credential,
      list: async () => (credential ? [{ providerId: provider.id, type: "api_key" }] : []),
      modify: async () => credential,
      delete: async () => {},
    };
    const tmp = createModels({ credentials: store, authContext });
    tmp.setProvider(provider);
    const res = await tmp.completeSimple(
      model,
      { messages: [{ role: "user", content: "Reply with OK.", timestamp: Date.now() }] },
      // no `reasoning` = off, or the model's minimum
    );
    if (res.stopReason === "error") throw new LlmError("test_failed", res.errorMessage ?? "error");
  }

  return {
    /** Resolves once env-configured providers are connected. Await before serving requests. */
    ready,
    withPersonalModel: (model: PersonalModel, next: () => Promise<void>) => personal.run(model, next),

    async providers() {
      const providers = await Promise.all(
        kinds.map(async (k) => ({ id: k.id, name: k.name, envOnly: !!k.envOnly, status: await status(k.id) })),
      );
      const compat = row(COMPATIBLE);
      providers.push({ id: COMPATIBLE, name: COMPATIBLE_NAME, envOnly: false, status: await status(COMPATIBLE) });
      return { keysUnreadable, providers, compatibleBaseUrl: compat?.baseUrl ?? null };
    },

    /** Saves a key after a successful test call; enables the recommended models on first connect. */
    async saveProvider(id: string, input: { apiKey?: unknown }) {
      const kind = kindById.get(id);
      if (!kind || kind.envOnly) throw new LlmError("unknown_provider");
      if ((await status(id)) === "env") throw new LlmError("configured_by_env");
      const apiKey = typedKey(input.apiKey);
      if (!apiKey) throw new LlmError("missing_key");

      const provider = kind.create();
      const testModel = [...kind.intermediate, ...kind.strong]
        .map((m) => provider.getModels().find((x) => x.id === m))
        .find(Boolean);
      await testCall(provider, testModel, apiKey);

      const firstConnect = !row(id);
      writeCredential(id, { type: "api_key", key: apiKey });
      if (firstConnect) enable(id, [...kind.strong, ...kind.intermediate]);
      ensureDefaults();
      settleSecretCheck();
    },

    /** Reads the endpoint's /v1/models. The key is optional; the saved one is used when omitted. */
    async probeCompatible(input: { baseUrl?: unknown; apiKey?: unknown }) {
      const baseUrl = normalizeBaseUrl(input.baseUrl);
      const key = typedKey(input.apiKey) || (await savedEndpointKey(baseUrl));
      let res: Response;
      try {
        res = await fetch(`${baseUrl}/models`, {
          headers: key ? { authorization: `Bearer ${key}` } : {},
          signal: AbortSignal.timeout(10_000),
        });
      } catch (err) {
        throw new LlmError("unreachable", err instanceof Error ? err.message : String(err));
      }
      if (!res.ok) throw new LlmError("unreachable", `HTTP ${res.status}`);
      const body = (await res.json().catch(() => null)) as { data?: { id?: unknown }[] } | null;
      if (!Array.isArray(body?.data)) throw new LlmError("unreachable", "no model list at /models");
      const ids = body.data.map((m) => m.id).filter((id): id is string => typeof id === "string");
      return { models: ids.sort() };
    },

    /** Saves the endpoint and its marked models after a test call on the first one. */
    async saveCompatible(input: { baseUrl?: unknown; apiKey?: unknown; models?: unknown }) {
      const baseUrl = normalizeBaseUrl(input.baseUrl);
      const list = Array.isArray(input.models) ? (input.models as Record<string, unknown>[]) : [];
      const rows: CompatModelRow[] = [];
      for (const m of list) {
        if (typeof m?.id !== "string" || !m.id.trim() || rows.some((r) => r.modelId === m.id)) throw new LlmError("invalid_models");
        rows.push({
          modelId: m.id,
          local: m.local !== false,
          inputPrice: price(m.inputPrice),
          outputPrice: price(m.outputPrice),
          contextWindow: positiveInt(m.contextWindow),
          maxTokens: positiveInt(m.maxTokens),
        });
      }
      if (rows.length === 0) throw new LlmError("invalid_models");
      const apiKey = typedKey(input.apiKey) || (await savedEndpointKey(baseUrl));

      await testCall(compatProvider(baseUrl, rows), compatModel(baseUrl, rows[0]), apiKey);

      const now = new Date();
      const credential = apiKey ? box.seal(JSON.stringify({ type: "api_key", key: apiKey })) : null;
      db.transaction((tx) => {
        tx.insert(providerTable)
          .values({ id: COMPATIBLE, credential, baseUrl, createdAt: now, updatedAt: now })
          .onConflictDoUpdate({ target: providerTable.id, set: { credential, baseUrl, updatedAt: now } })
          .run();
        tx.delete(enabledModel).where(eq(enabledModel.providerId, COMPATIBLE)).run();
        for (const r of rows) tx.insert(enabledModel).values({ ...r, providerId: COMPATIBLE, createdAt: now }).run();
      });
      registerCompatible();
      ensureDefaults();
      settleSecretCheck();
    },

    /** One model call. Returns only the answer text: reasoning blocks are dropped (docs/v1.md §5). */
    async complete(ref: ModelRef, req: CompletionRequest): Promise<CompleteResult> {
      const selected = personal.getStore();
      if (selected) {
        if (!matches(selected, ref)) throw new LlmError("model_not_enabled");
        return selected.complete(req);
      }
      const found = lookup(ref);
      if (!found) throw new LlmError("unknown_model", `${ref.provider}/${ref.model}`);
      const tools = req.tool && [
        {
          name: req.tool.name,
          description: req.tool.description,
          parameters: Type.Unsafe(req.tool.schema),
          constrainedSampling: { type: "json_schema" as const, strict: "prefer" as const },
        },
      ];
      // pi-ai replaces raw usage.cost with catalog math. Each usage event reports a total, not a delta.
      let responseCost: number | undefined;
      const res = await models.completeSimple(
        found.model,
        { systemPrompt: req.system, messages: [{ role: "user", content: req.prompt, timestamp: Date.now() }], tools },
        {
          // No `reasoning` means off; models that can't turn it off get their minimum from pi-ai.
          reasoning: req.reasoning === "off" ? undefined : req.reasoning,
          maxTokens: req.maxTokens,
          signal: req.signal,
          onProviderStreamEvent: ref.provider === "openrouter" ? (event) => {
            const cost = (event as { usage?: { cost?: unknown } } | null)?.usage?.cost;
            if (typeof cost === "number" && Number.isFinite(cost) && cost >= 0) responseCost = cost;
          } : undefined,
        },
      );
      if (res.stopReason === "error" || res.stopReason === "aborted")
        throw new LlmError(res.stopReason, res.errorMessage ?? res.stopReason);
      return {
        text: withoutThinking(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")),
        toolArgs: res.content.flatMap((b) => (b.type === "toolCall" && b.name === req.tool?.name ? [b.arguments] : []))[0],
        inputTokens: res.usage.input + res.usage.cacheRead + res.usage.cacheWrite,
        outputTokens: res.usage.output,
        cost: responseCost ?? calculateCost(found.model, res.usage).total,
        costUnknown: responseCost === undefined && isCostUnknown(found.model, found.local),
        truncated: res.stopReason === "length",
      };
    },

    /** Price-table cost of a call that hasn't happened. 0 for a model without price: it stays out of the Spending limit. */
    estimateCost(ref: ModelRef, inputTokens: number, outputTokens: number) {
      const m = lookup(ref)?.model;
      return m ? (inputTokens * m.cost.input + outputTokens * m.cost.output) / 1e6 : 0;
    },

    /** Whether people may pick this model now (enabled and still in its provider's catalog). */
    isEnabled(ref: ModelRef) {
      const selected = personal.getStore();
      if (selected) return matches(selected, ref);
      return enabledRows().some((r) => sameRef(ref, { provider: r.providerId, model: r.modelId })) && !!lookup(ref);
    },

    /** Models people can pick, plus the instance defaults. */
    enabledModels() {
      const selected = personal.getStore();
      if (selected) {
        const ref = pick(selected);
        return {
          models: [{
            provider: ref.provider, id: ref.model, name: selected.name, vendor: ref.provider,
            inputPrice: 0, outputPrice: 0, costUnknown: true, priceTier: null, local: false,
            contextWindow: 0, maxTokens: 0,
          }],
          defaults: { strong: ref, intermediate: ref }, estimate: null, spendingLimit: defaultSpendingLimit(),
        };
      }
      const list = enabledRows().flatMap((r) => {
        const found = lookup({ provider: r.providerId, model: r.modelId });
        return found ? [describe(found)] : []; // ponytail: hidden when gone; "modelo indisponível" comes with Personas
      });
      const defaults = getDefaults();
      return { models: list, defaults, estimate: estimateSession(defaults), spendingLimit: defaultSpendingLimit() };
    },

    /** Searches a provider's catalog by id or name. */
    catalog(providerId: string, query: string) {
      const q = query.trim().toLowerCase();
      const on = new Set(enabledRows().filter((r) => r.providerId === providerId).map((r) => r.modelId));
      return models
        .getModels(providerId)
        .filter((m) => !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
        .slice(0, 50)
        .map((m) => ({ ...describe(lookup({ provider: providerId, model: m.id }) ?? { model: m, local: false }), enabled: on.has(m.id) }));
    },

    async setEnabled(ref: ModelRef, on: boolean) {
      if (on) {
        if (!lookup(ref)) throw new LlmError("unknown_model");
        const st = await status(ref.provider);
        if (st !== "saved" && st !== "env") throw new LlmError("not_connected");
        enable(ref.provider, [ref.model]);
        ensureDefaults();
        return;
      }
      const d = getDefaults();
      if (sameRef(d.strong, ref) || sameRef(d.intermediate, ref)) throw new LlmError("is_default");
      db.delete(enabledModel)
        .where(and(eq(enabledModel.providerId, ref.provider), eq(enabledModel.modelId, ref.model)))
        .run();
      if (ref.provider === COMPATIBLE) registerCompatible(); // its catalog is the marked models
    },

    defaultSpendingLimit,

    setDefaultSpendingLimit(usd: unknown) {
      if (typeof usd !== "number" || !Number.isFinite(usd) || usd <= 0) throw new LlmError("invalid");
      putSetting("default_spending_limit", String(usd));
    },

    setDefaults(input: { strong?: ModelRef; intermediate?: ModelRef }) {
      const rows = enabledRows();
      for (const tier of ["strong", "intermediate"] as const) {
        const ref = input[tier];
        if (!ref || !rows.some((r) => r.providerId === ref.provider && r.modelId === ref.model))
          throw new LlmError("not_enabled");
      }
      putSetting("default_strong", JSON.stringify(pick(input.strong!)));
      putSetting("default_intermediate", JSON.stringify(pick(input.intermediate!)));
    },
  };
}

export type Llm = ReturnType<typeof createLlm>;
