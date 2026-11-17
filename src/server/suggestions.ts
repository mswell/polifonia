// Suggesting Personas from the Topic (docs/v1.md §7): only on request, on the strong default.
// Suggested Personas live only in the page and the Session until the person saves them.
import { Hono } from "hono";
import { z } from "zod";
import { nextModel, spreadModels } from "./built-in-tables.ts";
import type { Db } from "./db.ts";
import { builtInTableView, findTable, InputError, libraryErrors, NotFound, readBody, type AuthedEnv } from "./library.ts";
import type { Llm, ModelRef } from "./llm.ts";
import { DESCRIBE_SYSTEM, describePrompt, onePersonaPrompt, PERSONA_TOOL, PERSONAS_TOOL, QUESTIONS_SYSTEM, QUESTIONS_TOOL, questionsPrompt, REVIEW_SYSTEM, REVIEW_TOOL, reviewPrompt, SUGGESTION_SYSTEM, suggestionPrompt } from "./prompts.ts";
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
  async function strongCall<T>(userId: string, system: string, prompt: string, tool: { name: string; description: string; schema: z.ZodType<T> }) {
    const { models, defaults } = llm.enabledModels();
    if (!defaults.strong || !models.length) throw new InputError({ error: "no_models" });
    let cost = 0;
    let costUnknown = false;
    const result = await structured(
      defaults.strong,
      { system, prompt, reasoning: "low", maxTokens: 4_000 },
      tool,
      (c, unknown) => {
        cost += c;
        costUnknown ||= unknown;
      },
    );
    const id = crypto.randomUUID();
    db.insert(suggestion).values({ id, userId, cost, costUnknown, createdAt: new Date() }).run();
    return { id, result, cost, costUnknown, models, strong: defaults.strong };
  }

  const suggest = (userId: string, prompt: string, schema: z.ZodType<Suggested[]>) =>
    strongCall(userId, SUGGESTION_SYSTEM, prompt, { ...PERSONAS_TOOL, schema });

  /** A saved or built-in Table (`tableId`), or the one being assembled (`personas`): 2 to 6 Personas. */
  function tableCards(body: Record<string, unknown>, userId: string): (Suggested & { model?: ModelRef })[] {
    let current: (Suggested & { model?: ModelRef })[];
    if (typeof body.tableId === "string") {
      const tb = builtInTableView(llm, body.tableId) ?? findTable(db, llm, userId, body.tableId);
      if (!tb) throw new NotFound();
      current = tb.personas;
    } else current = cardsField(body);
    if (current.length < 2 || current.length > MAX_PERSONAS) throw new InputError({ error: "persona_count", field: "personas" });
    return current;
  }

  const withModel = (p: Suggested, m: { provider: string; id: string }) => ({ ...p, model: { provider: m.provider, model: m.id } });

  /** The first suggestion: 4 new Personas, the enabled models spread over them. */
  app.post("/suggestions", async (c) => {
    const topic = topicField(await readBody(c));
    const r = await suggest(c.get("userId"), suggestionPrompt(topic, FIRST_COUNT), personasSchema(FIRST_COUNT, []));
    if (!r.result) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const picks = spreadModels(r.models, FIRST_COUNT);
    return c.json({ id: r.id, personas: r.result.map((p, i) => withModel(p, picks[i])), cost: r.cost, costUnknown: r.costUnknown }, 201);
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
    if (!r.result) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const kept: ModelRef | undefined = replacing?.model && llm.isEnabled(replacing.model) ? replacing.model : undefined;
    const seated = others.flatMap((p) => (p.model ? [p.model] : []));
    const persona = kept ? { ...r.result[0], model: kept } : withModel(r.result[0], nextModel(r.models, seated));
    return c.json({ id: r.id, persona, cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  /**
   * "Read the Table" (docs/v1.md §7): a short note and up to 2 Personas to add, for a saved Table (`tableId`),
   * a built-in one, or the one being assembled (`personas`). On a full Table each one replaces a seat (`replaces`).
   */
  app.post("/suggestions/review", async (c) => {
    const body: Record<string, unknown> = await readBody(c);
    const topic = typeof body.topic === "string" && body.topic.trim() ? topicField(body) : null;
    const current = tableCards(body, c.get("userId"));
    const full = current.length >= MAX_PERSONAS;
    const lower = (s: string) => s.toLowerCase();
    const names = current.map((p) => lower(p.name));
    const schema = z
      .object({
        note: z.string().trim().min(1).max(300),
        personas: z.array(SuggestedPersona.extend({ replaces: z.string().nullish() })).default([]),
      })
      .transform((r) => ({ note: r.note, personas: r.personas.slice(0, 2) })) // ponytail: extras dropped, not an error
      .refine(({ personas }) => {
        const fresh = personas.map((p) => lower(p.name));
        const replaced = personas.map((p) => lower(p.replaces ?? ""));
        return (
          new Set([...names, ...fresh]).size === names.length + fresh.length &&
          (!full || (replaced.every((n) => names.includes(n)) && new Set(replaced).size === replaced.length))
        );
      });
    const r = await strongCall(c.get("userId"), REVIEW_SYSTEM, reviewPrompt(topic, current, full), { ...REVIEW_TOOL, schema });
    if (!r.result) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const seated = current.flatMap((p) => (p.model ? [p.model] : []));
    const personas = r.result.personas.map(({ replaces, ...p }) => {
      const seat = full ? names.indexOf(lower(replaces!)) : -1;
      const kept = current[seat]?.model;
      const persona = kept && llm.isEnabled(kept) ? { ...p, model: kept } : withModel(p, nextModel(r.models, seated));
      seated.push(persona.model);
      return { ...persona, replaces: seat < 0 ? null : seat };
    });
    return c.json({ id: r.id, note: r.result.note, personas, cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  /**
   * Questions before the Session: up to 3 facts the Table needs from the person, each from a Persona at it.
   * None when the Topic is enough. Questions from a name not at the Table are dropped.
   */
  app.post("/suggestions/questions", async (c) => {
    const body: Record<string, unknown> = await readBody(c);
    const topic = topicField(body);
    const current = tableCards(body, c.get("userId"));
    const names = new Map(current.map((p) => [p.name.toLowerCase(), p.name]));
    const schema = z
      .object({ questions: z.array(z.object({ persona: z.string(), text: z.string().trim().min(1).max(300) })).default([]) })
      .transform((r) =>
        r.questions
          .flatMap((q) => {
            const persona = names.get(q.persona.trim().toLowerCase());
            return persona ? [{ persona, text: q.text }] : [];
          })
          .slice(0, 3), // ponytail: extras dropped, not an error
      );
    const r = await strongCall(c.get("userId"), QUESTIONS_SYSTEM, questionsPrompt(topic, current), { ...QUESTIONS_TOOL, schema });
    if (!r.result) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    return c.json({ id: r.id, questions: r.result, cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  /**
   * "Describe a Persona in a sentence" (docs/v1.md §7): a card from `text`, or, with `persona`, that card refined.
   * The model records only what the sentence changes; everything else is kept as it was.
   */
  app.post("/suggestions/describe", async (c) => {
    const body: Record<string, unknown> = await readBody(c);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) throw new InputError({ error: "required", field: "text" });
    if (text.length > 2000) throw new InputError({ error: "too_long", field: "text" });
    const current = body.persona ? cardsField({ personas: [body.persona] })[0] : null;
    // Refining: fields the model leaves out keep the current card's value.
    const keepUntouched = (changes: Partial<Suggested>) =>
      SuggestedPersona.parse({ ...current, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) });
    const schema = current ? SuggestedPersona.partial().transform(keepUntouched) : SuggestedPersona;
    const r = await strongCall(c.get("userId"), DESCRIBE_SYSTEM, describePrompt(text, current), { ...PERSONA_TOOL, schema });
    if (!r.result) return c.json({ error: "suggestion_failed", cost: r.cost, costUnknown: r.costUnknown }, 502);
    const model = current?.model && llm.isEnabled(current.model) ? current.model : r.strong;
    return c.json({ id: r.id, persona: { ...r.result, model }, cost: r.cost, costUnknown: r.costUnknown }, 201);
  });

  return app;
}
