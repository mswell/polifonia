import { language, proseLanguage, wrongLanguage } from "./language.ts";
import { isRoom, type Room } from "../rooms.ts";
// The Session loop: Rounds → Personas → Moderator → Synthesis (docs/v1.md §5). Runs in-process, no queue.
import { and, asc, desc, eq, inArray, isNull, max, sum } from "drizzle-orm";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { isLocale } from "../web/translations.ts";
import { PlanError } from "./chatgpt-api.ts";
import type { Db } from "./db.ts";
import { exportFileName, synthesisMarkdown } from "./export.ts";
import { builtInTableView, draftTableView, findTable, InputError, libraryErrors, NotFound, readBody, type AuthedEnv } from "./library.ts";
import type { CompletionRequest, Llm, ModelRef, Reasoning } from "./llm.ts";
import {
  critiquePrompt,
  moderatorSystem,
  moderatorPrompt,
  openingPrompt,
  personaSystem,
  summaryText,
  SYNTHESIS_SYSTEM,
  synthesisPrompt,
  TURN_WORDS,
  SUMMARY_TOOL,
  SYNTHESIS_TOOL,
  topicWithAnswers,
  type Answer,
  type ModeratorNotes,
  type PromptPersona,
} from "./prompts.ts";
import { sessionEvent, sessionRun, suggestion } from "./schema.ts";

export const MAX_ROUNDS = 4;

const ModeratorSchema = z.object({
  positions: z.record(z.string(), z.string()),
  clashes: z.array(z.string()),
  new_arguments: z.array(z.string()),
  continue: z.boolean(),
  provocation: z.string(),
});

/** At most `n` items: the extra ones are dropped, never rejected (docs/v1.md §6). */
const upTo = <T extends z.ZodType>(n: number, item: T) => z.array(item).transform((list) => list.slice(0, n));

/** The Synthesis sections; a source survives only if it points to a recorded turn (docs/v1.md §6). */
function synthesisSchema(transcript: TranscriptLine[]) {
  const source = z.object({ persona: z.string(), round: z.number() });
  const sourceList = z.array(source.optional().catch(undefined));
  const recorded = (list: z.infer<typeof sourceList>) =>
    list.flatMap(entry => {
      if (!entry) return [];
      const { persona, round } = entry;
      // ponytail: matched by name, as the model sees it; assumes names are unique on a Table.
      const turn = transcript.find((t) => t.round === round && t.name.toLowerCase() === persona.trim().toLowerCase());
      return turn ? [{ persona: turn.name, round }] : [];
    }).filter((a, i, all) => all.findIndex((b) => b.persona === a.persona && b.round === a.round) === i);
  const sources = sourceList.default([]).transform(recorded);
  const item = z.object({ text: z.string(), sources });
  // The writer interprets meaning. Check its assessment against every recorded turn,
  // including later objections omitted from the proposed citations.
  const agreement = item.extend({
    stances: z.array(z.enum(["full", "partial", "oppose", "unrelated"])).catch([]),
  });
  const consensus = z.array(agreement).transform(items => items.flatMap(({ text, sources, stances }) => {
    if (!text.trim() || stances.length !== transcript.length) return [];
    const latest = new Map<string, number>();
    transcript.forEach((turn, i) => {
      if (stances[i] !== "unrelated") latest.set(turn.name, i);
    });
    const support = sources.filter(source => transcript.some((turn, i) =>
      turn.name === source.persona && turn.round === source.round && stances[i] === "full",
    ));
    for (const [name, i] of latest) {
      if (!support.some(source => source.persona === name && source.round === transcript[i].round)) return [];
    }
    return [{ text, sources: support }];
  }).slice(0, 5));
  // Keep the proposal and its timing visible even when the first action appears on its own.
  const detail = z.string().trim().min(1);
  const cited = z.object({
    alternative: detail,
    when: detail,
    text: detail,
    sources: sourceList.min(1).transform(recorded).refine(list => list.length > 0),
  }).transform(({ alternative, when, text, sources }) => ({ text: `${alternative} (${when}): ${text}`, sources }));
  return z.object({
    consensus,
    disagreements: upTo(4, z.object({ topic: z.string(), sides: upTo(3, z.object({ position: z.string(), argument: z.string(), sources })) })),
    risks: upTo(5, item),
    open_questions: upTo(4, item),
    unverified: upTo(3, item),
    recommendation: z.object({ actions: upTo(5, cited), conditions: upTo(2, cited) }),
  });
}

/** Built by the app, never by a model. */
export type SynthesisHeader = {
  topic: string;
  /** ISO 8601: it travels as JSON. */
  date: string;
  personas: { name: string; role: string; model: ModelRef }[];
  rounds: number;
  reason: EndReason;
  cost: number;
  costUnknown: boolean;
};
export type Synthesis = z.infer<ReturnType<typeof synthesisSchema>> & { header: SynthesisHeader };
export type { ModeratorNotes };

export type SnapshotPersona = PromptPersona & { id: string; seat: number; model: ModelRef };

/** What a Session runs with: a frozen copy of the Table at start. */
export type Snapshot = {
  room?: Room;
  tableName: string;
  personas: SnapshotPersona[];
  moderatorModel: ModelRef;
  synthesisModel: ModelRef;
  spendingLimit: number;
  /** The person's answers to the Table's questions before the Session; absent on older Sessions. */
  answers?: Answer[];
};

/** Answered questions only; the rest were skipped. */
const AnswersSchema = z
  .array(z.object({ persona: z.string().trim().min(1).max(80), question: z.string().trim().min(1).max(300), answer: z.string().trim().max(1000) }))
  .max(3)
  .transform((list) => list.filter((a) => a.answer));

export type EndReason = "no_new_arguments" | "moderator" | "max_rounds" | "spending_limit" | "stopped_by_user" | "failure";

const SYNTHESIS_MAX_TOKENS = 6_000;
/** ponytail: ~4 characters per token, close enough for an estimate; a tokenizer per provider if it ever matters. */
const tokens = (text: string) => Math.ceil(text.length / 4);

export type EventType =
  | "session.started"
  | "round.started"
  | "turn"
  | "turn.failed"
  | "moderator.summary"
  | "cost"
  | "synthesis.started"
  | "synthesis"
  | "session.ended"
  | "session.interrupted";

// ponytail: event data is the app's own JSON from its own database; no runtime check on the way out.
export type SessionEvent = { seq: number; type: EventType; data: Record<string, unknown> };

type TranscriptLine = { round: number; personaId: string; name: string; text: string };
type RunInfo = { id: string; topic: string; snap: Snapshot; createdAt: Date };
/** Spent before the Rounds (the suggestion from the Topic): in the Session's total, outside its Spending limit. */
type Prepaid = { cost: number; costUnknown: boolean };

const synthesisRequest = (topic: string, transcript: TranscriptLine[]) => ({
  system: SYNTHESIS_SYSTEM,
  prompt: synthesisPrompt(topic, transcript), // the Topic as the models see it, with the person's answers
  reasoning: "low" as const,
  maxTokens: SYNTHESIS_MAX_TOKENS,
});

/** Pulls the first {...} out of a text reply, for models that answer in plain JSON instead of calling the tool. */
function jsonFromText(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

function toolSchema(schema: z.ZodType) {
  // "input": what the model writes, before the transforms that trim it.
  const { $schema: _, ...json } = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  return json;
}

/** Model calls with the Session's failure rules (docs/v1.md §5, Falhas): retryDelayMs, then twice that, between 3 tries. */
export function modelCalls(llm: Llm, retryDelayMs: number) {
  type Spend = (cost: number, unknown: boolean) => void;

  // A returned reply counts even if its content is rejected and retried.
  async function complete(ref: ModelRef, req: CompletionRequest, spend: Spend) {
    const res = await llm.complete(ref, req);
    spend(res.cost, res.costUnknown);
    return res;
  }

  async function retrying<T>(call: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await call();
      } catch (err) {
        if (attempt === 2 || err instanceof PlanError) throw err;
        await new Promise((r) => setTimeout(r, retryDelayMs * 2 ** attempt));
      }
    }
  }

  /**
   * A JSON answer validated with zod: tool call first, plain JSON as fallback, one retry (docs/v1.md §5).
   * Null when it is still invalid, or when the call still fails after its retries.
   */
  async function structured<T>(
    ref: ModelRef,
    req: { system: string; prompt: string; reasoning: Reasoning; maxTokens: number },
    tool: { name: string; description: string; schema: z.ZodType<T> },
    spend: Spend,
  ): Promise<T | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await retrying(() =>
        complete(ref, { ...req, tool: { name: tool.name, description: tool.description, schema: toolSchema(tool.schema) } }, spend),
      ).catch((err) => {
        console.error(`${tool.name} failed`, err);
        return null;
      });
      if (!res) return null;
      const parsed = tool.schema.safeParse(res.toolArgs ?? jsonFromText(res.text));
      if (parsed.success) return parsed.data;
    }
    return null;
  }

  return { complete, retrying, structured };
}

export function createSessions(db: Db, llm: Llm, retryDelayMs = 1_000) {
  const listeners = new Map<string, Set<(e: SessionEvent) => void>>();
  const lastSeq = new Map<string, number>();
  /** Sessions whose loop runs in this process. */
  const active = new Set<string>();
  /** "End and synthesize" was clicked: the Round in progress finishes, then the Synthesis. */
  const stopRequested = new Set<string>();
  /** Sessions whose Synthesis is being generated again. */
  const resynthesizing = new Set<string>();

  /** Stores the event first, then tells live listeners. */
  function emit(sessionId: string, type: EventType, data: Record<string, unknown>) {
    const prev =
      lastSeq.get(sessionId) ??
      (db.select({ seq: max(sessionEvent.seq) }).from(sessionEvent).where(eq(sessionEvent.sessionId, sessionId)).get()?.seq ?? 0);
    const seq = prev + 1;
    lastSeq.set(sessionId, seq);
    db.insert(sessionEvent).values({ sessionId, seq, type, data, createdAt: new Date() }).run();
    for (const fn of listeners.get(sessionId) ?? []) fn({ seq, type, data });
  }

  function events(sessionId: string): SessionEvent[] {
    return db
      .select({ seq: sessionEvent.seq, type: sessionEvent.type, data: sessionEvent.data })
      .from(sessionEvent)
      .where(eq(sessionEvent.sessionId, sessionId))
      .orderBy(asc(sessionEvent.seq))
      .all() as SessionEvent[];
  }

  function subscribe(sessionId: string, fn: (e: SessionEvent) => void) {
    const set = listeners.get(sessionId) ?? new Set();
    set.add(fn);
    listeners.set(sessionId, set);
    return () => set.delete(fn);
  }

  // Starting up: a Session still "running" lost its loop to a restart.
  for (const { id } of db.select({ id: sessionRun.id }).from(sessionRun).where(eq(sessionRun.status, "running")).all()) {
    emit(id, "session.interrupted", {});
    db.update(sessionRun).set({ status: "interrupted" }).where(eq(sessionRun.id, id)).run();
    lastSeq.delete(id);
  }

  const { complete, retrying, structured } = modelCalls(llm, retryDelayMs);

  /** A Session's running cost (priced models only): recorded on the Session and sent as a cost event. */
  function costMeter(id: string, start: { total: number; costUnknown: boolean }) {
    const meter = {
      ...start,
      /** Next Round (as much as the last one) plus the Synthesis; null until a Round ends. */
      estimate: null as number | null,
      spend(cost: number, unknown: boolean) {
        meter.total += cost;
        meter.costUnknown ||= unknown;
      },
      emit() {
        const { total, costUnknown, estimate } = meter;
        db.update(sessionRun).set({ cost: total, costUnknown }).where(eq(sessionRun.id, id)).run();
        emit(id, "cost", { total, costUnknown, estimate });
      },
    };
    return meter;
  }
  type CostMeter = ReturnType<typeof costMeter>;

  /** False when the Synthesis still fails: the transcript stays and the person can ask again. */
  async function synthesize(s: RunInfo, turns: TranscriptLine[], meter: CostMeter, reason: EndReason) {
    // Stored turns follow arrival order. Every Synthesis follows the original Table.
    const seats = new Map(s.snap.personas.map((p) => [p.id, p.seat]));
    const seat = (turn: TranscriptLine) => seats.get(turn.personaId) ?? Infinity;
    const transcript = turns.toSorted((a, b) => a.round - b.round || seat(a) - seat(b));
    const sections = await structured(
      s.snap.synthesisModel,
      synthesisRequest(topicWithAnswers(s.topic, s.snap.answers), transcript),
      { ...SYNTHESIS_TOOL, schema: synthesisSchema(transcript) },
      meter.spend,
    );
    if (sections) {
      const header: SynthesisHeader = {
        topic: s.topic,
        date: s.createdAt.toISOString(),
        personas: s.snap.personas.map((p) => ({ name: p.name, role: p.role, model: p.model })),
        rounds: Math.max(...transcript.map((t) => t.round)),
        reason,
        cost: meter.total,
        costUnknown: meter.costUnknown,
      };
      // A citation per seat is necessary. Whether each turn supports the point still needs review.
      const consensus = sections.consensus.filter(item =>
        header.personas.every(p => item.sources.some(source => source.persona === p.name)),
      );
      emit(s.id, "synthesis", { header, ...sections, consensus });
    }
    meter.emit();
    return !!sections;
  }

  async function run(info: RunInfo, prepaid: Prepaid) {
    const { id, snap } = info;
    const expected = language(info.topic);
    const moderatorSchema = ModeratorSchema.refine(notes => {
      if (!expected) return true;
      const fields = [...Object.values(notes.positions), ...notes.clashes, ...notes.new_arguments, notes.provocation];
      return fields.every(text => {
        const actual = proseLanguage(text, true);
        return !actual || actual === expected;
      });
    });
    const topic = topicWithAnswers(info.topic, snap.answers);
    const meter = costMeter(id, { total: prepaid.cost, costUnknown: prepaid.costUnknown });
    const transcript: TranscriptLine[] = [];
    const lastTurn = new Map<string, string>();
    let notes: ModeratorNotes | null = null;
    let reason: EndReason = "max_rounds";
    // Synthesis estimate (docs/v1.md §5): transcript size × input price + output cap × output price.
    const synthesisEstimate = () => {
      const req = synthesisRequest(topic, transcript);
      return llm.estimateCost(snap.synthesisModel, tokens(req.system + req.prompt), req.maxTokens);
    };

    try {
      for (let round = 1; round <= MAX_ROUNDS; round++) {
        const spentBefore = meter.total;
        emit(id, "round.started", { round });
        const turns = await Promise.all(
          snap.personas.map(async (p) => {
            const prompt = notes
              ? critiquePrompt(topic, summaryText(notes), lastTurn.get(p.id) ?? "", notes.provocation)
              : openingPrompt(topic);
            const res = await retrying(async () => {
              const r = await complete(p.model, {
                system: personaSystem(snap.tableName, p, expected),
                prompt,
                reasoning: "low",
                maxTokens: TURN_WORDS * 10, // ~3x the word cap in tokens, plus room for low reasoning
              }, meter.spend);
              if (wrongLanguage(expected, r.text)) throw new Error("wrong turn language");
              if (!r.text) throw new Error("empty turn");
              return r;
            }).catch((err) => {
              console.error(`session ${id}: ${p.name} failed`, err);
              emit(id, "turn.failed", { round, personaId: p.id, name: p.name });
              return null;
            });
            if (!res) return null;
            // Each turn goes out whole, in the order it arrives.
            emit(id, "turn", {
              round,
              personaId: p.id,
              name: p.name,
              text: res.text,
              model: p.model,
              cost: res.cost,
              costUnknown: res.costUnknown,
              truncated: res.truncated,
            });
            meter.emit();
            return { persona: p, text: res.text };
          }),
        );
        const spoken = turns.filter((t) => t !== null);
        if (spoken.length === 0) {
          reason = "failure"; // every Persona failed: nothing to go on
          meter.emit();
          break;
        }
        for (const t of spoken) {
          lastTurn.set(t.persona.id, t.text);
          transcript.push({ round, personaId: t.persona.id, name: t.persona.name, text: t.text });
        }

        const previousSummary: string | null = notes && summaryText(notes);
        notes = await structured(
          snap.moderatorModel,
          {
            system: moderatorSystem(expected),
            prompt: moderatorPrompt(topic, round, spoken.map((t) => ({ name: t.persona.name, text: t.text })), previousSummary),
            reasoning: "off",
            maxTokens: 2_000,
          },
          { ...SUMMARY_TOOL, schema: moderatorSchema },
          meter.spend,
        );
        const roundCost = meter.total - spentBefore;
        meter.estimate = roundCost + synthesisEstimate();
        if (!notes) {
          // Invalid twice, or still failing after the retries: the Rounds end and the Synthesis comes out.
          reason = "moderator";
          meter.emit();
          break;
        }
        emit(id, "moderator.summary", { round, ...notes });
        meter.emit();

        // The person asked to stop: that wins over any other way the Rounds end.
        if (stopRequested.has(id)) {
          reason = "stopped_by_user";
          break;
        }

        if (round === MAX_ROUNDS) break; // reason stays max_rounds
        // Rounds 3 and 4 only happen with something new: a hard lock in code, whatever the Moderator says.
        if (round >= 2 && notes.new_arguments.length === 0) {
          reason = "no_new_arguments";
          break;
        }
        if (round >= 2 && !notes.continue) {
          reason = "moderator";
          break;
        }
        // Round 1: Round 2 always runs, even if everyone agreed (the provocation forces disagreement).

        // The limit wins even over Round 2: spent + the last Round again + the Synthesis must fit.
        if (meter.total - prepaid.cost + meter.estimate > snap.spendingLimit) {
          reason = "spending_limit";
          break;
        }
      }

      // No turn at all means nothing to synthesize. A failed Synthesis keeps the reason: its absence says it failed.
      if (transcript.length > 0) {
        emit(id, "synthesis.started", {});
        await synthesize(info, transcript, meter, reason);
      }
    } catch (err) {
      // Model failures are handled above; this is a bug or the database.
      reason = "failure";
      console.error(`session ${id} failed:`, err);
    }
    emit(id, "session.ended", { reason });
    db.update(sessionRun).set({ status: "ended" }).where(eq(sessionRun.id, id)).run();
    active.delete(id);
    stopRequested.delete(id);
    lastSeq.delete(id);
  }

  return {
    events,
    subscribe,
    isActive: (id: string) => active.has(id),

    /**
     * "Generate the Synthesis again": only for an ended Session whose Synthesis failed, from its stored transcript.
     * Null when there is nothing to do; otherwise whether it worked this time.
     */
    async resynthesize(row: typeof sessionRun.$inferSelect) {
      const stored = events(row.id);
      const transcript = stored.flatMap((e) =>
        e.type === "turn"
          ? [{ round: e.data.round as number, personaId: e.data.personaId as string, name: e.data.name as string, text: e.data.text as string }]
          : [],
      );
      if (row.status !== "ended" || resynthesizing.has(row.id) || !transcript.length || stored.some((e) => e.type === "synthesis"))
        return null;
      resynthesizing.add(row.id);
      try {
        const reason = stored.find((e) => e.type === "session.ended")!.data.reason as EndReason;
        return await synthesize(
          { id: row.id, topic: row.topic, snap: row.snapshot as Snapshot, createdAt: row.createdAt },
          transcript,
          costMeter(row.id, { total: row.cost, costUnknown: row.costUnknown }),
          reason,
        );
      } finally {
        resynthesizing.delete(row.id);
        lastSeq.delete(row.id);
      }
    },

    /** False when the Session no longer runs. */
    stop(id: string) {
      if (!active.has(id)) return false;
      stopRequested.add(id);
      return true;
    },

    /** Validates the Table, freezes it and starts the loop in the background. */
    start(userId: string, input: { room?: unknown; tableId?: unknown; table?: unknown; topic?: unknown; suggestionIds?: unknown; useDefaultForUnavailable?: unknown; answers?: unknown }) {
      const topic = typeof input.topic === "string" ? input.topic.trim() : "";
      if (!topic) throw new InputError({ error: "required", field: "topic" });
      if (topic.length > 4000) throw new InputError({ error: "too_long", field: "topic" });
      const room = input.room === undefined ? "mirante" : input.room;
      if (!isRoom(room)) throw new InputError({ error: "invalid", field: "room" });
      const answers = AnswersSchema.safeParse(input.answers ?? []);
      if (!answers.success) throw new InputError({ error: "invalid", field: "answers" });
      // A suggested Table comes whole in the body; a saved or built-in one by id.
      const table =
        input.table && typeof input.table === "object"
          ? draftTableView(llm, input.table as Record<string, unknown>)
          : typeof input.tableId === "string"
            ? (builtInTableView(llm, input.tableId) ?? findTable(db, llm, userId, input.tableId))
            : undefined;
      if (!table) throw new InputError({ error: "unknown_table", field: "tableId" });
      if (table.incomplete) throw new InputError({ error: "table_incomplete", field: "tableId" });

      // Nothing is swapped silently: unavailable models need the person's explicit OK.
      const unavailable = {
        personas: table.personas.filter((p) => !p.modelAvailable).map((p) => p.name),
        moderator: !table.moderatorModelAvailable,
        synthesis: !table.synthesisModelAvailable,
      };
      const anyUnavailable = unavailable.personas.length > 0 || unavailable.moderator || unavailable.synthesis;
      const { defaults } = llm.enabledModels();
      if (anyUnavailable && input.useDefaultForUnavailable !== true) {
        return { conflict: { error: "models_unavailable", ...unavailable } };
      }
      if (anyUnavailable && (!defaults.strong || !defaults.intermediate)) throw new InputError({ error: "no_models" });

      const snapshot: Snapshot = {
        room,
        tableName: table.name,
        personas: table.personas.map((p, seat) => ({
          id: p.id,
          seat,
          name: p.name,
          role: p.role,
          stake: p.stake,
          values: p.values,
          distrusts: p.distrusts,
          tone: p.tone,
          model: p.modelAvailable ? p.model : defaults.strong!,
        })),
        moderatorModel: table.moderatorModelAvailable ? table.moderatorModel : defaults.intermediate!,
        synthesisModel: table.synthesisModelAvailable ? table.synthesisModel : defaults.strong!,
        spendingLimit: table.spendingLimit,
        ...(answers.data.length ? { answers: answers.data } : {}),
      };
      const id = crypto.randomUUID();
      const createdAt = new Date();
      const prepaid = db.transaction(() => {
        db.insert(sessionRun).values({ id, userId, topic, snapshot, status: "running", createdAt }).run();
        // The caller's own suggestions, each counted in one Session only.
        const ids = Array.isArray(input.suggestionIds) ? input.suggestionIds.filter((x): x is string => typeof x === "string") : [];
        if (ids.length)
          db.update(suggestion)
            .set({ sessionId: id })
            .where(and(inArray(suggestion.id, ids), eq(suggestion.userId, userId), isNull(suggestion.sessionId)))
            .run();
        const claimed = db
          .select({ cost: sum(suggestion.cost), unknown: max(suggestion.costUnknown) })
          .from(suggestion)
          .where(eq(suggestion.sessionId, id))
          .get();
        const p = { cost: Number(claimed?.cost ?? 0), costUnknown: !!claimed?.unknown };
        db.update(sessionRun).set(p).where(eq(sessionRun.id, id)).run();
        return p;
      });
      emit(id, "session.started", { topic, maxRounds: MAX_ROUNDS, ...snapshot, suggestionCost: prepaid.cost });
      active.add(id);
      run({ id, topic, snap: snapshot, createdAt }, prepaid).catch((err) => console.error(`session ${id}: could not record the end`, err));
      return { session: { id, topic, room, status: "running" as const, tableName: snapshot.tableName, ...prepaid, createdAt } };
    },
  };
}

export type Sessions = ReturnType<typeof createSessions>;

export function sessionRoutes(db: Db, sessions: Sessions) {
  const app = new Hono<AuthedEnv>();
  app.onError(libraryErrors);

  /** The caller's own Session, or a 404: Sessions are private, admins included. */
  function own(userId: string, id: string) {
    const row = db.select().from(sessionRun).where(and(eq(sessionRun.id, id), eq(sessionRun.userId, userId))).get();
    if (!row) throw new NotFound();
    return row;
  }

  const view = (r: typeof sessionRun.$inferSelect) => ({
    id: r.id,
    topic: r.topic,
    status: r.status,
    tableName: (r.snapshot as Snapshot).tableName,
    ...((r.snapshot as Snapshot).synthesisModel.provider === "chatgpt" ? { plan: true } : {}),
    room: (r.snapshot as Snapshot).room ?? "mirante",
    cost: r.cost,
    costUnknown: r.costUnknown,
    createdAt: r.createdAt,
  });

  app.get("/sessions", (c) => {
    const rows = db.select().from(sessionRun).where(eq(sessionRun.userId, c.get("userId"))).orderBy(desc(sessionRun.createdAt)).all();
    return c.json({ sessions: rows.map(view) });
  });

  app.post("/sessions", async (c) => {
    const result = sessions.start(c.get("userId"), await readBody(c));
    if ("conflict" in result) return c.json(result.conflict, 409);
    return c.json(result, 201);
  });

  app.get("/sessions/:id", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    return c.json({ session: view(row), events: sessions.events(row.id) });
  });

  /** Deletes the Session and its events (cascade). Its cost leaves the admin's spend totals with it. */
  app.delete("/sessions/:id", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    if (sessions.isActive(row.id)) return c.json({ error: "running" }, 409);
    db.delete(sessionRun).where(eq(sessionRun.id, row.id)).run();
    return c.json({ ok: true });
  });

  app.post("/sessions/:id/stop", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    return sessions.stop(row.id) ? c.json({ ok: true }, 202) : c.json({ error: "not_running" }, 409);
  });

  app.post("/sessions/:id/synthesis", async (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    const ok = await sessions.resynthesize(row);
    if (ok === null) return c.json({ error: "synthesis_not_needed" }, 409);
    if (!ok) return c.json({ error: "synthesis_failed" }, 502);
    const synthesis = sessions.events(row.id).findLast((e) => e.type === "synthesis")!.data;
    return c.json({ synthesis });
  });

  /** The Synthesis as Markdown, a download (docs/v1.md §6). `lang` is the interface language; `transcript=1` adds the turns. */
  app.get("/sessions/:id/export", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    const lang = c.req.query("lang");
    const md = synthesisMarkdown(sessions.events(row.id), isLocale(lang) ? lang : "en", c.req.query("transcript") === "1");
    if (md === null) return c.json({ error: "no_synthesis" }, 409);
    return c.body(md, 200, {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFileName(row.topic)}"`,
    });
  });

  /** Replay the full history, then follow live events if the Session is still running. */
  app.get("/sessions/:id/events", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    return streamSSE(c, async (stream) => {
      const queue: SessionEvent[] = [];
      let wake: (() => void) | null = null;
      const unsubscribe = sessions.subscribe(row.id, (e) => {
        queue.push(e);
        wake?.();
      });
      stream.onAbort(() => {
        unsubscribe();
        wake?.();
      });
      let lastSeq = 0;
      let done = false;
      const send = async (e: SessionEvent) => {
        if (e.seq <= lastSeq) return;
        lastSeq = e.seq;
        await stream.writeSSE({ id: String(e.seq), event: e.type, data: JSON.stringify(e.data) });
        if (e.type === "session.ended") done = true;
      };
      for (const e of sessions.events(row.id)) await send(e);
      if (!sessions.isActive(row.id)) done = true; // ended, or cut off by a restart: nothing more will come
      // Writes above can yield while the Session ends or a recovery is stored.
      while ((queue.length || !done) && !stream.aborted) {
        if (!queue.length) await new Promise<void>((r) => (wake = r));
        wake = null;
        while (queue.length) await send(queue.shift()!);
      }
      unsubscribe();
      // Recovery events can follow session.ended. Mark EOF separately from stored events.
      if (!stream.aborted) await stream.writeSSE({ event: "stream.complete", data: "{}" });
    });
  });

  return app;
}
