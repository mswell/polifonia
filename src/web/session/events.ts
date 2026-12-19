import type { EndReason, EventType, ModeratorNotes, SessionEvent, Synthesis } from "../../server/session.ts";
import type { ModelRef, Snapshot, SnapshotPersona } from "../api";
import type { Room } from "../../rooms";

const EVENT_TYPES: EventType[] = [
  "session.started",
  "round.started",
  "turn",
  "turn.failed",
  "moderator.summary",
  "cost",
  "synthesis.started",
  "synthesis",
  "session.ended",
  "session.interrupted",
];

type Turn = {
  round: number;
  personaId: string;
  name: string;
  text: string;
  model: ModelRef;
  cost: number;
  costUnknown: boolean;
  truncated?: boolean;
};
type Notes = ModeratorNotes & { round: number };

export type SessionState = {
  seq: number;
  room?: Room;
  topic: string;
  tableName: string;
  maxRounds: number;
  spendingLimit: number;
  /** Spent on the suggestion from the Topic: in the total, outside the Spending limit. */
  suggestionCost: number;
  personas: SnapshotPersona[];
  /** The person's answers to the Table's questions before the Session. */
  answers?: Snapshot["answers"];
  /** failed: Personas that still failed after the retries in that Round. */
  rounds: { round: number; turns: Turn[]; failed: { personaId: string; name: string }[]; notes?: Notes }[];
  generating: boolean;
  synthesis?: Synthesis;
  /** estimate: the next Round plus the Synthesis, once a Round has ended. */
  cost: { total: number; costUnknown: boolean; estimate: number | null };
  ended?: EndReason | "interrupted";
  connectionError?: boolean;
};

export const empty: SessionState = {
  seq: 0,
  topic: "",
  tableName: "",
  maxRounds: 0,
  spendingLimit: 0,
  suggestionCost: 0,
  personas: [],
  rounds: [],
  generating: false,
  cost: { total: 0, costUnknown: false, estimate: null },
};

/** Folds stored and live events into what the page shows. Replaying them all rebuilds the Session. */
export function apply(s: SessionState, e: SessionEvent): SessionState {
  if (e.seq <= s.seq) return s; // replayed after a reconnect
  const next = { ...s, seq: e.seq };
  const d: any = e.data;
  const updateRound = (round: number, fn: (r: SessionState["rounds"][number]) => SessionState["rounds"][number]) =>
    next.rounds.map((r) => (r.round === round ? fn(r) : r));
  switch (e.type) {
    case "session.started":
      return { ...next, room: d.room, topic: d.topic, tableName: d.tableName, maxRounds: d.maxRounds, spendingLimit: d.spendingLimit, suggestionCost: d.suggestionCost ?? 0, personas: d.personas, answers: d.answers };
    case "round.started":
      return { ...next, rounds: [...next.rounds, { round: d.round, turns: [], failed: [] }] };
    case "turn":
      return { ...next, rounds: updateRound(d.round, (r) => ({ ...r, turns: [...r.turns, d] })) };
    case "turn.failed":
      return { ...next, rounds: updateRound(d.round, (r) => ({ ...r, failed: [...r.failed, d] })) };
    case "moderator.summary":
      return { ...next, rounds: updateRound(d.round, (r) => ({ ...r, notes: d })) };
    case "cost":
      return { ...next, cost: d };
    case "synthesis.started":
      return { ...next, generating: true };
    case "synthesis":
      return { ...next, generating: false, synthesis: d };
    case "session.ended":
      return { ...next, generating: false, ended: d.reason };
    case "session.interrupted":
      return { ...next, generating: false, ended: "interrupted" };
    default:
      return next;
  }
}

export function isEnd(e: SessionEvent) {
  return e.type === "session.ended" || e.type === "session.interrupted";
}

export function subscribe(id: string, dispatch: (event: SessionEvent) => void, setConnectionError: (error: boolean) => void) {
  const source = new EventSource(`/api/sessions/${id}/events`);
  // Keep the retry button hidden until we know whether a recovery follows the end of the Rounds.
  const tail: SessionEvent[] = [];
  for (const type of EVENT_TYPES)
    source.addEventListener(type, (ev) => {
      setConnectionError(false);
      const msg = ev as MessageEvent<string>;
      const event = { seq: Number(msg.lastEventId), type, data: JSON.parse(msg.data) };
      if (tail.length || isEnd(event)) tail.push(event);
      else dispatch(event);
    });
  source.addEventListener("stream.complete", () => {
    source.close();
    for (const event of tail) dispatch(event);
  });
  source.onerror = () => {
    source.close();
    setConnectionError(true);
  };
  return () => source.close();
}
