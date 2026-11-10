import { useEffect, useReducer, useState } from "react";
import { Button } from "@/components/ui/button";
import type { EndReason, EventType, ModeratorNotes, Synthesis } from "../../server/session.ts";
import { api, type ModelRef, type SnapshotPersona } from "../api";
import { useMoney, useT } from "../i18n";

const SHAPES = ["▲", "●", "◆", "■", "⬟", "★"];
const EVENT_TYPES: EventType[] = [
  "session.started",
  "round.started",
  "turn",
  "turn.failed",
  "moderator.summary",
  "cost",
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
  topic: string;
  tableName: string;
  maxRounds: number;
  spendingLimit: number;
  personas: SnapshotPersona[];
  /** failed: Personas that still failed after the retries in that Round. */
  rounds: { round: number; turns: Turn[]; failed: { personaId: string; name: string }[]; notes?: Notes }[];
  synthesis?: Synthesis;
  /** estimate: the next Round plus the Synthesis, once a Round has ended. */
  cost: { total: number; costUnknown: boolean; estimate: number | null };
  ended?: EndReason | "interrupted";
};

const empty: SessionState = {
  seq: 0,
  topic: "",
  tableName: "",
  maxRounds: 0,
  spendingLimit: 0,
  personas: [],
  rounds: [],
  cost: { total: 0, costUnknown: false, estimate: null },
};

/** Folds stored and live events into what the page shows. Replaying them all rebuilds the Session. */
function apply(s: SessionState, e: { seq: number; type: EventType; data: any }): SessionState {
  if (e.seq <= s.seq) return s; // replayed after a reconnect
  const next = { ...s, seq: e.seq };
  const d = e.data;
  const updateRound = (round: number, fn: (r: SessionState["rounds"][number]) => SessionState["rounds"][number]) =>
    next.rounds.map((r) => (r.round === round ? fn(r) : r));
  switch (e.type) {
    case "session.started":
      return { ...next, topic: d.topic, tableName: d.tableName, maxRounds: d.maxRounds, spendingLimit: d.spendingLimit, personas: d.personas };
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
    case "synthesis":
      return { ...next, synthesis: d };
    case "session.ended":
      return { ...next, ended: d.reason };
    case "session.interrupted":
      return { ...next, ended: "interrupted" };
    default:
      return next;
  }
}

/** Stored events, then live ones, over SSE. `reload` folds in events stored after the stream closed. */
export function useSessionEvents(id: string) {
  const [state, dispatch] = useReducer(apply, empty);
  const reload = async () => {
    const { events } = await api<{ events: { seq: number; type: EventType; data: unknown }[] }>("GET", `/api/sessions/${id}`);
    for (const e of events) dispatch(e);
  };
  useEffect(() => {
    const source = new EventSource(`/api/sessions/${id}/events`);
    for (const type of EVENT_TYPES)
      source.addEventListener(type, (ev) => {
        const msg = ev as MessageEvent<string>;
        dispatch({ seq: Number(msg.lastEventId), type, data: JSON.parse(msg.data) });
        if (type === "session.ended" || type === "session.interrupted") source.close(); // or EventSource reconnects and replays
      });
    return () => source.close();
  }, [id]);
  return { state, reload };
}

export function Glyph({ seat, size = 36 }: { seat: number; size?: number }) {
  const c = `var(--seat-${seat % 6})`;
  return (
    <span
      aria-hidden
      className="inline-grid flex-none place-items-center rounded-full text-[#111]"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: c,
        boxShadow: `0 0 0 4px color-mix(in srgb, ${c} 18%, transparent), 0 0 24px color-mix(in srgb, ${c} calc(var(--glow) * 100%), transparent)`,
      }}
    >
      {SHAPES[seat % SHAPES.length]}
    </span>
  );
}

function Typing({ seat }: { seat: number }) {
  return (
    <span className="inline-flex gap-1" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 rounded-full"
          style={{ background: `var(--seat-${seat % 6})`, animation: `typing-hop 1s ${i * 0.15}s infinite` }}
        />
      ))}
    </span>
  );
}

/** The live Session as a group chat (docs/v1.md §10). */
export function SessionChat({ id, state, reload }: { id: string; state: SessionState; reload: () => Promise<void> }) {
  const t = useT();
  const money = useMoney();
  const [synthesizing, setSynthesizing] = useState<"busy" | "failed" | null>(null);
  const synthesizeAgain = async () => {
    setSynthesizing("busy");
    const ok = await api("POST", `/api/sessions/${id}/synthesis`).then(() => true, () => false);
    await reload().catch(() => {});
    setSynthesizing(ok ? null : "failed");
  };
  // Only when the Synthesis failed: an ended Session with turns and no Synthesis.
  const canSynthesizeAgain =
    state.ended && state.ended !== "interrupted" && !state.synthesis && state.rounds.some((r) => r.turns.length > 0);
  const seatOf = (personaId: string) => state.personas.find((p) => p.id === personaId)?.seat ?? 0;
  const current = state.rounds.at(-1);

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <header className="sticky top-0 z-10 rounded-[20px] border bg-card px-5 py-3.5">
        <h1 className="font-display text-lg font-bold leading-snug">{state.topic}</h1>
        <p className="text-sm text-muted-foreground">{state.tableName}</p>
      </header>

      {state.synthesis && (
        <SynthesisView
          synthesis={state.synthesis}
          notice={
            state.ended === "spending_limit"
              ? t(state.rounds.length === 1 ? "session.limitBeforeCritique" : "session.limitReached")
              : undefined
          }
        />
      )}

      {state.rounds.map((r, i) => (
        <section key={r.round}>
          <p className="mt-6 mb-1 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {t("session.round", { round: String(r.round) })}
            {r.round === 1 && ` · ${t("session.opening")}`}
          </p>
          {r.turns.map((turn) => (
            <div key={turn.personaId} className="my-3.5 flex items-end gap-3" style={{ ["--c" as string]: `var(--seat-${seatOf(turn.personaId) % 6})` }}>
              <Glyph seat={seatOf(turn.personaId)} />
              <div className="max-w-[620px] rounded-[20px] rounded-bl-md border bg-card px-4 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <b className="font-display text-sm" style={{ color: "var(--c)" }}>
                    {turn.name}
                  </b>
                  <span className="font-mono text-[11.5px] text-muted-foreground">
                    {turn.model.model} · {turn.costUnknown ? t("model.costUnknown") : money(turn.cost)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                  {turn.text}
                  {turn.truncated && <span className="text-muted-foreground"> {t("session.truncated")}</span>}
                </p>
              </div>
            </div>
          ))}
          {r.failed.map((f) => (
            <p key={f.personaId} className="my-2 flex items-center gap-3 text-sm text-muted-foreground">
              <Glyph seat={seatOf(f.personaId)} size={28} />
              {t("session.turnFailed", { name: f.name })}
            </p>
          ))}
          {r === current && !r.notes && !state.ended &&
            state.personas
              .filter((p) => !r.turns.some((x) => x.personaId === p.id) && !r.failed.some((x) => x.personaId === p.id))
              .map((p) => (
                <div key={p.id} className="my-3.5 flex items-center gap-3 text-sm text-muted-foreground">
                  <Glyph seat={p.seat} size={28} />
                  <span>{p.name}</span>
                  <Typing seat={p.seat} />
                </div>
              ))}
          {r.notes && i < state.rounds.length - 1 && (
            <div className="mx-auto my-5 max-w-[620px] rounded-[18px] border border-dashed border-foreground/60 bg-foreground/5 px-4 py-3 text-sm">
              <b className="font-display">{t("session.moderatorAsks")}:</b> {r.notes.provocation}
            </div>
          )}
        </section>
      ))}

      {state.ended && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          {state.ended === "interrupted"
            ? t("session.interrupted")
            : t("session.ended", { reason: t(`session.reason.${state.ended}`) })}
        </p>
      )}
      {canSynthesizeAgain && (
        <div className="mt-3 text-center">
          <p className="text-sm">{t(synthesizing === "failed" ? "session.synthesisFailedAgain" : "session.synthesisFailed")}</p>
          <Button className="mt-2 rounded-full" disabled={synthesizing === "busy"} onClick={synthesizeAgain}>
            {t("session.synthesizeAgain")}
          </Button>
        </div>
      )}
    </div>
  );
}

function SynthesisView({ synthesis, notice }: { synthesis: Synthesis; notice?: string }) {
  const t = useT();
  const block = (title: string, items: string[]) =>
    items.length > 0 && (
      <div className="mt-4">
        <h3 className="font-display text-base font-bold">{title}</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-[15px]">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <section className="mt-4 rounded-[22px] border bg-card p-5">
      <h2 className="font-display text-2xl font-extrabold">{t("session.synthesis")}</h2>
      {notice && <p className="mt-1 text-sm font-semibold text-muted-foreground">{notice}</p>}
      <div className="mt-3 rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--seat-4) 14%, var(--card))" }}>
        <h3 className="font-display text-base font-bold">{t("session.recommendation")}</h3>
        <p className="mt-1 font-display text-lg font-semibold leading-snug">{synthesis.recommendation}</p>
      </div>
      {block(t("session.consensus"), synthesis.consensus)}
      {block(t("session.disagreements"), synthesis.disagreements)}
    </section>
  );
}

/** Right column: Round, who spoke, spend against the limit, clashes, "End and synthesize". */
export function SessionPanel({ id, state }: { id: string; state: SessionState }) {
  const t = useT();
  const money = useMoney();
  const [stopping, setStopping] = useState(false);
  const limitUsed = state.spendingLimit > 0 ? Math.min(1, state.cost.total / state.spendingLimit) : 0;
  const stop = () => {
    setStopping(true);
    api("POST", `/api/sessions/${id}/stop`).catch(() => {}); // a 409 means it already ended: the stream says so
  };
  const current = state.rounds.at(-1);
  const clashes = state.rounds.findLast((r) => r.notes)?.notes?.clashes ?? [];
  const head = "mt-4 mb-1 font-display text-xs font-bold uppercase tracking-wider text-muted-foreground";
  return (
    <div>
      <p className={`${head} mt-0`}>{t("session.now")}</p>
      {current && (
        <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
          ● {t("session.roundOf", { round: String(current.round), max: String(state.maxRounds) })}
        </span>
      )}
      {state.personas.map((p) => {
        const spoke = current?.turns.some((x) => x.personaId === p.id);
        const failed = current?.failed.some((x) => x.personaId === p.id);
        return (
          <div key={p.id} className="flex items-center justify-between gap-2 border-b py-1.5 text-sm">
            <span className="flex items-center gap-2">
              <Glyph seat={p.seat} size={22} />
              {p.name}
            </span>
            <span className="text-xs text-muted-foreground">
              {spoke ? t("session.spoke") : failed ? t("session.failed") : state.ended || current?.notes ? t("session.waiting") : t("session.typing")}
            </span>
          </div>
        );
      })}
      <p className={head}>{t("session.spent")}</p>
      <p className="font-display text-2xl font-extrabold">
        {money(state.cost.total)}{" "}
        {state.cost.costUnknown && <span className="text-sm font-normal text-muted-foreground">{t("session.costUnknown")}</span>}
      </p>
      <div
        role="meter"
        aria-label={t("session.spent")}
        aria-valuemin={0}
        aria-valuemax={state.spendingLimit}
        aria-valuenow={state.cost.total}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full" style={{ width: `${limitUsed * 100}%`, background: "var(--gradient)" }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t("session.limit", { limit: money(state.spendingLimit) })}</p>
      {!state.ended && state.cost.estimate !== null && (
        <p className="mt-1 text-xs text-muted-foreground">{t("session.estimate", { cost: money(state.cost.estimate) })}</p>
      )}
      {clashes.length > 0 && (
        <>
          <p className={head}>{t("session.clashes")}</p>
          <ul className="space-y-1 text-sm">
            {clashes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}
      {!state.ended && state.personas.length > 0 && (
        <Button variant="outline" className="mt-5 w-full rounded-full" disabled={stopping} onClick={stop}>
          {stopping ? t("session.stopping") : t("session.stop")}
        </Button>
      )}
    </div>
  );
}
