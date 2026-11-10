// The Session loop: Rounds → Personas → Moderator → Synthesis (docs/v1.md §5). Runs in-process, no queue.
import { and, asc, desc, eq, max } from "drizzle-orm";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import type { Db } from "./db.ts";
import { findTable, InputError, libraryErrors, NotFound, readBody, type AuthedEnv } from "./library.ts";
import type { Llm, ModelRef, Reasoning } from "./llm.ts";
import {
  critiquePrompt,
  MODERATOR_SYSTEM,
  moderatorPrompt,
  openingPrompt,
  personaSystem,
  summaryText,
  SYNTHESIS_SYSTEM,
  synthesisPrompt,
  TURN_WORDS,
  SUMMARY_TOOL,
  SYNTHESIS_TOOL,
  type ModeratorNotes,
  type PromptPersona,
} from "./prompts.ts";
import { sessionEvent, sessionRun } from "./schema.ts";

export const MAX_ROUNDS = 4;

const ModeratorSchema = z.object({
  positions: z.record(z.string(), z.string()),
  clashes: z.array(z.string()),
  new_arguments: z.array(z.string()),
  continue: z.boolean(),
  provocation: z.string(),
});

// ponytail: the simple Synthesis; the six sections with sources come with the Synthesis ticket (#36).
const SynthesisSchema = z.object({
  consensus: z.array(z.string()),
  disagreements: z.array(z.string()),
  recommendation: z.string(),
});
export type Synthesis = z.infer<typeof SynthesisSchema>;
export type { ModeratorNotes };

export type SnapshotPersona = PromptPersona & { id: string; seat: number; model: ModelRef };

/** What a Session runs with: a frozen copy of the Table at start. */
export type Snapshot = {
  tableName: string;
  personas: SnapshotPersona[];
  moderatorModel: ModelRef;
  synthesisModel: ModelRef;
  spendingLimit: number;
};

export type EndReason = "no_new_arguments" | "moderator" | "max_rounds" | "spending_limit" | "stopped_by_user" | "failure";

const SYNTHESIS_MAX_TOKENS = 6_000;
/** ponytail: ~4 characters per token, close enough for an estimate; a tokenizer per provider if it ever matters. */
const tokens = (text: string) => Math.ceil(text.length / 4);

export type EventType =
  | "session.started"
  | "round.started"
  | "turn"
  | "moderator.summary"
  | "cost"
  | "synthesis"
  | "session.ended";

// ponytail: event data is the app's own JSON from its own database; no runtime check on the way out.
export type SessionEvent = { seq: number; type: EventType; data: Record<string, unknown> };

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
  const { $schema: _, ...json } = z.toJSONSchema(schema) as Record<string, unknown>;
  return json;
}

export function createSessions(db: Db, llm: Llm) {
  const listeners = new Map<string, Set<(e: SessionEvent) => void>>();
  const lastSeq = new Map<string, number>();
  /** Sessions whose loop runs in this process. A "running" row not in here was cut off by a restart (#35). */
  const active = new Set<string>();
  /** "End and synthesize" was clicked: the Round in progress finishes, then the Synthesis. */
  const stopRequested = new Set<string>();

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

  /** A JSON answer validated with zod: tool call first, plain JSON as fallback, one retry (docs/v1.md §5). */
  async function structured<T>(
    ref: ModelRef,
    req: { system: string; prompt: string; reasoning: Reasoning; maxTokens: number },
    tool: { name: string; description: string; schema: z.ZodType<T> },
    spend: (cost: number, unknown: boolean) => void,
  ): Promise<T | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await llm.complete(ref, {
        ...req,
        tool: { name: tool.name, description: tool.description, schema: toolSchema(tool.schema) },
      });
      spend(res.cost, res.costUnknown);
      const parsed = tool.schema.safeParse(res.toolArgs ?? jsonFromText(res.text));
      if (parsed.success) return parsed.data;
    }
    return null;
  }

  async function run(id: string, topic: string, snap: Snapshot) {
    let total = 0;
    let costUnknown = false;
    const spend = (cost: number, unknown: boolean) => {
      total += cost;
      costUnknown ||= unknown;
    };
    /** Next Round (as much as the last one) plus the Synthesis; null until a Round ends. */
    let estimate: number | null = null;
    const emitCost = () => {
      db.update(sessionRun).set({ cost: total, costUnknown }).where(eq(sessionRun.id, id)).run();
      emit(id, "cost", { total, costUnknown, estimate });
    };
    const transcript: { round: number; name: string; text: string }[] = [];
    const lastTurn = new Map<string, string>();
    let notes: ModeratorNotes | null = null;
    let reason: EndReason = "max_rounds";
    // Synthesis estimate (docs/v1.md §5): transcript size × input price + output cap × output price.
    const synthesisRequest = () => ({
      system: SYNTHESIS_SYSTEM,
      prompt: synthesisPrompt(topic, transcript),
      reasoning: "low" as const,
      maxTokens: SYNTHESIS_MAX_TOKENS,
    });
    const synthesisEstimate = () => {
      const req = synthesisRequest();
      return llm.estimateCost(snap.synthesisModel, tokens(req.system + req.prompt), req.maxTokens);
    };

    try {
      for (let round = 1; round <= MAX_ROUNDS; round++) {
        const spentBefore = total;
        emit(id, "round.started", { round });
        const turns = await Promise.all(
          snap.personas.map(async (p) => {
            const prompt = notes
              ? critiquePrompt(topic, summaryText(notes), lastTurn.get(p.id) ?? "", notes.provocation)
              : openingPrompt(topic);
            const res = await llm.complete(p.model, {
              system: personaSystem(snap.tableName, p),
              prompt,
              reasoning: "low",
              maxTokens: TURN_WORDS * 10, // ~3x the word cap in tokens, plus room for low reasoning
            });
            spend(res.cost, res.costUnknown);
            // Each turn goes out whole, in the order it arrives.
            emit(id, "turn", {
              round,
              personaId: p.id,
              name: p.name,
              text: res.text,
              model: p.model,
              cost: res.cost,
              costUnknown: res.costUnknown,
            });
            emitCost();
            return { persona: p, text: res.text };
          }),
        );
        for (const t of turns) {
          lastTurn.set(t.persona.id, t.text);
          transcript.push({ round, name: t.persona.name, text: t.text });
        }

        const previousSummary: string | null = notes && summaryText(notes);
        notes = await structured(
          snap.moderatorModel,
          {
            system: MODERATOR_SYSTEM,
            prompt: moderatorPrompt(topic, round, turns.map((t) => ({ name: t.persona.name, text: t.text })), previousSummary),
            reasoning: "off",
            maxTokens: 2_000,
          },
          { ...SUMMARY_TOOL, schema: ModeratorSchema },
          spend,
        );
        const roundCost = total - spentBefore;
        estimate = roundCost + synthesisEstimate();
        if (!notes) {
          // Invalid twice: the Rounds end and the Synthesis comes out.
          reason = "moderator";
          emitCost();
          break;
        }
        emit(id, "moderator.summary", { round, ...notes });
        emitCost();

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
        if (total + estimate > snap.spendingLimit) {
          reason = "spending_limit";
          break;
        }
      }

      const synthesis = await structured(
        snap.synthesisModel,
        synthesisRequest(),
        { ...SYNTHESIS_TOOL, schema: SynthesisSchema },
        spend,
      );
      if (!synthesis) throw new Error("synthesis was not valid JSON twice");
      emit(id, "synthesis", synthesis);
      emitCost();
    } catch (err) {
      // ponytail: any failure ends the Session; retries and turn.failed come with the failures ticket (#35).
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

    /** False when the Session no longer runs. */
    stop(id: string) {
      if (!active.has(id)) return false;
      stopRequested.add(id);
      return true;
    },

    /** Validates the Table, freezes it and starts the loop in the background. */
    start(userId: string, input: { tableId?: unknown; topic?: unknown; useDefaultForUnavailable?: unknown }) {
      const topic = typeof input.topic === "string" ? input.topic.trim() : "";
      if (!topic) throw new InputError({ error: "required", field: "topic" });
      if (topic.length > 4000) throw new InputError({ error: "too_long", field: "topic" });
      const table = typeof input.tableId === "string" ? findTable(db, llm, userId, input.tableId) : undefined;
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
      };
      const id = crypto.randomUUID();
      const createdAt = new Date();
      db.insert(sessionRun).values({ id, userId, topic, snapshot, status: "running", createdAt }).run();
      emit(id, "session.started", { topic, maxRounds: MAX_ROUNDS, ...snapshot });
      active.add(id);
      run(id, topic, snapshot).catch((err) => console.error(`session ${id}: could not record the end`, err));
      return { session: { id, topic, status: "running" as const, tableName: snapshot.tableName, cost: 0, costUnknown: false, createdAt } };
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

  app.post("/sessions/:id/stop", (c) => {
    const row = own(c.get("userId"), c.req.param("id"));
    return sessions.stop(row.id) ? c.json({ ok: true }, 202) : c.json({ error: "not_running" }, 409);
  });

  /** Stored events first, then live ones, until session.ended. Reloading the page replays everything. */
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
      while (!done && !stream.aborted) {
        if (!queue.length) await new Promise<void>((r) => (wake = r));
        wake = null;
        while (queue.length) await send(queue.shift()!);
      }
      unsubscribe();
    });
  });

  return app;
}
