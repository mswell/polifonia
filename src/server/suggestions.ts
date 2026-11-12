// Suggesting Personas from the Topic (docs/v1.md §7): only on request, on the strong default.
// Suggested Personas live only in the page and the Session until the person saves them.
import { Hono } from "hono";
import { z } from "zod";
import { nextModel, spreadModels } from "./built-in-tables.ts";
import type { Db } from "./db.ts";
import { InputError, libraryErrors, readBody, type AuthedEnv } from "./library.ts";
import type { Llm, ModelRef } from "./llm.ts";
import { onePersonaPrompt, PERSONAS_TOOL, SUGGESTION_SYSTEM, suggestionPrompt } from "./prompts.ts";
import { suggestion } from "./schema.ts";
import { modelCalls } from "./session.ts";

const FIRST_COUNT = 4;
const MAX_PERSONAS = 6;

// Same limits as a saved Persona, so a suggestion can always be saved or started as is.
const optional = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => v?.trim() || null);
const SuggestedPersona = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(200),
  stake: z.string().trim().min(1).max(1000),
  values: optional(1000),
  distrusts: optional(1000),
  tone: optional(300),
});
type Suggested = z.infer<typeof SuggestedPersona>;

/** `count` Personas with distinct names, none named like `taken`; extra ones are dropped. */
function personasSchema(count: number, taken: string[]) {
  const lower = (s: string) => s.toLowerCase();
  return z
    .object({ personas: z.array(SuggestedPersona).min(count) })
    .transform((r) => r.personas.slice(0, count))
    .refine((list) => {
      const names = [...taken, ...list.map((p) => p.name)].map(lower);
      return new Set(names).size === names.length;
    });
}

/** What the page sends back about the Personas it shows: enough for the prompt, plus the model. */
function cardsField(body: Record<string, unknown>) {
  const list = Array.isArray(body.personas) ? body.personas : [];
  return list.map((raw, i) => {
    const p = SuggestedPersona.extend({ model: z.object({ provider: z.string(), model: z.string() }).optional() }).safeParse(raw);
    if (!p.success) throw new InputError({ error: "invalid", field: `personas.${i}` });
    return p.data;
  });
}

function topicField(body: Record<string, unknown>) {
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  if (!topic) throw new InputError({ error: "required", field: "topic" });
  if (topic.length > 4000) throw new InputError({ error: "too_long", field: "topic" });
  return topic;
}

export function suggestionRoutes(db: Db, llm: Llm, retryDelayMs: number) {
  const app = new Hono<AuthedEnv>();
  app.onError(libraryErrors);
  const { structured } = modelCalls(llm, retryDelayMs);

  /** One call on the strong default. Its cost is recorded for the account even when it fails. */
  async function suggest(userId: string, prompt: string, schema: z.ZodType<Suggested[]>) {
    const { models, defaults } = llm.enabledModels();
    if (!defaults.strong || !models.length) throw new InputError({ error: "no_models" });
    let cost = 0;
    let costUnknown = false;
    const personas = await structured(
      defaults.strong,
      { system: SUGGESTION_SYSTEM, prompt, reasoning: "low", maxTokens: 4_000 },
      { ...PERSONAS_TOOL, schema },
      (c, unknown) => {
        cost += c;
        costUnknown ||= unknown;
      },
    );
    const id = crypto.randomUUID();
    db.insert(suggestion).values({ id, userId, cost, costUnknown, createdAt: new Date() }).run();
    return { id, personas, cost, costUnknown, models };
  }

  const withModel = (p: Suggested, m: { provider: string; id: string }) => ({ ...p, model: { provider: m.provider, model: m.id } });

  /** The first suggestion: 4 new Personas, the enabled models spread over them. */
  app.post("/suggestions", async (c) => {
    const topic = topicField(await readBody(c));
    const r = await suggest(c.get("userId"), suggestionPrompt(topic, FIRST_COUNT), personasSchema(FIRST_COUNT, []));
    if (!r.personas) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const picks = spreadModels(r.models, FIRST_COUNT);
    return c.json({ id: r.id, personas: r.personas.map((p, i) => withModel(p, picks[i])), cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  /**
   * One Persona, taking the others into account: "Swap" when `replace` is the index of the one it replaces
   * (it keeps that seat's model while enabled), "Add" otherwise (up to 6).
   */
  app.post("/suggestions/persona", async (c) => {
    const body: Record<string, unknown> = await readBody(c);
    const topic = topicField(body);
    const current = cardsField(body);
    const replace = typeof body.replace === "number" && current[body.replace] ? body.replace : null;
    if (replace === null && current.length >= MAX_PERSONAS) throw new InputError({ error: "persona_count", field: "personas" });
    const others = current.filter((_, i) => i !== replace);
    const replacing = replace === null ? null : current[replace];
    const r = await suggest(
      c.get("userId"),
      onePersonaPrompt(topic, others, replacing),
      personasSchema(1, others.map((p) => p.name)),
    );
    if (!r.personas) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const kept: ModelRef | undefined = replacing?.model && llm.isEnabled(replacing.model) ? replacing.model : undefined;
    const seated = others.flatMap((p) => (p.model ? [p.model] : []));
    const persona = kept ? { ...r.personas[0], model: kept } : withModel(r.personas[0], nextModel(r.models, seated));
    return c.json({ id: r.id, persona, cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  return app;
}
