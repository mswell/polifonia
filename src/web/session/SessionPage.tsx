import { PlanNotice } from "../Chatgpt";
import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { CloseModal, Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { EndReason, EventType, ModeratorNotes, Synthesis } from "../../server/session.ts";
import { api, type ModelRef, type Snapshot, type SnapshotPersona } from "../api";
import { useLocale, useMoney, useT } from "../i18n";
import { ConfirmDelete } from "../library/PersonasPage";
import { md } from "../lib/markdown";
import { Scene, RoomTabs, Portrait, Pixel, lastRoom } from "../rooms/Scene";
import type { Room } from "../../rooms";
import { Debate } from "../rooms/Debate";
import { Report } from "./Report";

const SHAPES = ["▲", "●", "◆", "■", "⬟", "★"];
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

const empty: SessionState = {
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
function apply(s: SessionState, e: { seq: number; type: EventType; data: any }): SessionState {
  if (e.seq <= s.seq) return s; // replayed after a reconnect
  const next = { ...s, seq: e.seq };
  const d = e.data;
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

/** Stored events, then live ones, over SSE. `reload` folds in events stored after the stream closed. */
export function useSessionEvents(id: string) {
  const [state, dispatch] = useReducer(apply, empty);
  const [connectionError, setConnectionError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const endedRef = useRef(false);
  endedRef.current = !!state.ended;
  const reload = async () => {
    setConnectionError(false);
    try {
      const { events } = await api<{ events: { seq: number; type: EventType; data: unknown }[] }>("GET", `/api/sessions/${id}`);
      for (const e of events) dispatch(e);
      const hasEnded = events.some((e) => e.type === "session.ended" || e.type === "session.interrupted");
      if (!hasEnded && !endedRef.current) setAttempt((n) => n + 1);
    } catch {
      setConnectionError(true);
    }
  };
  useEffect(() => {
    let closed = false;
    const source = new EventSource(`/api/sessions/${id}/events`);
    for (const type of EVENT_TYPES)
      source.addEventListener(type, (ev) => {
        setConnectionError(false);
        const msg = ev as MessageEvent<string>;
        dispatch({ seq: Number(msg.lastEventId), type, data: JSON.parse(msg.data) });
        if (type === "session.ended" || type === "session.interrupted") {
          closed = true;
          source.close(); // or EventSource reconnects and replays
        }
      });
    source.onerror = () => {
      if (!closed) {
        setConnectionError(true);
        source.close();
      }
    };
    return () => {
      closed = true;
      source.close();
    };
  }, [id, attempt]);
  return { state: { ...state, connectionError }, reload };
}

function withMono(template: string, values: Record<string, string>) {
  return template.split(/(\u0000[^\u0000]+\u0000)/g).map((part, i) =>
    part.startsWith("\u0000") && part.endsWith("\u0000") ? (
      <span key={i} className="font-mono text-xs text-muted-foreground">
        {values[part.slice(1, -1)]}
      </span>
    ) : (
      part
    ),
  );
}

export function Glyph({ seat, size = 36, halo = true }: { seat: number; size?: number; halo?: boolean }) {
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
        boxShadow: halo
          ? `0 0 0 4px color-mix(in srgb, ${c} 18%, transparent), 0 0 24px color-mix(in srgb, ${c} calc(var(--glow) * 100%), transparent)`
          : undefined,
      }}
    >
      {SHAPES[seat % SHAPES.length]}
    </span>
  );
}

/** The Table at a glance: one small Glyph per seat, without the halo (that belongs to whoever speaks). */
export function SeatDots({ count, seats }: { count?: number; seats?: number[] }) {
  const list = seats ?? Array.from({ length: count ?? 0 }, (_, i) => i);
  return (
    <span aria-hidden className="inline-flex gap-0.5 align-middle">
      {list.map((seat) => (
        <Glyph key={seat} seat={seat} size={16} halo={false} />
      ))}
    </span>
  );
}

function Typing({ seat }: { seat: number }) {
  return (
    <span className="inline-flex gap-1" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="typing-dot size-1.5 rounded-full"
          style={{ background: `var(--seat-${seat % 6})`, animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

/** The live Session as a group chat (docs/v1.md §10). */
export function SessionChat({
  id,
  state,
  reload,
  onDeleted,
}: {
  id: string;
  state: SessionState;
  reload: () => Promise<void>;
  onDeleted: () => void;
}) {
  const t = useT();
  const money = useMoney();
  const [choice, setChoice] = useState<Room>();
  const room = choice ?? lastRoom(id, state.room);
  const [replay, setReplay] = useState(false);
  const showResult = !!state.synthesis && !replay;
  const changeRoom = (next: Room) => {
    setChoice(next);
    try { localStorage.setItem("room:" + id, next); } catch { /* Per-visit preference only. */ }
  };
  useEffect(() => {
    if (!showResult) return;
    document.getElementById("content")?.focus();
    window.scrollTo(0, 0);
  }, [showResult]);
  const [deleting, setDeleting] = useState(false);
  const [synthesizing, setSynthesizing] = useState<"busy" | "failed" | null>(null);
  const [withTranscript, setWithTranscript] = useState(false);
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
  useEffect(() => {
    if (state.topic) document.title = `${state.topic} · Polifonia`;
  }, [state.topic]);
  const notice =
    state.synthesis?.header.reason === "spending_limit"
      ? t(state.synthesis.header.rounds === 1 ? "session.limitBeforeCritique" : "session.limitReached")
      : undefined;

  return (
    <>
    {/* With a Synthesis, paper gets the report instead of the screen (Ctrl+P too). */}
    {state.synthesis && <Report room={room} state={state} synthesis={state.synthesis} withTranscript={withTranscript} notice={notice} />}
    <div data-room={room} className={state.synthesis ? "pb-12 print:hidden" : "pb-6"}>
      {state.personas.length > 0 && !showResult && (
        <>
          <Debate state={state} room={room} onRoom={changeRoom} onFinish={() => setReplay(false)}
            renderBar={controls => <SessionBar id={id} state={state}>{controls}</SessionBar>} />
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <RoundTable state={state} /> {state.tableName}
          </div>
        </>
      )}
      {showResult && state.synthesis && (
        <RoundsContext.Provider value={state.rounds}>
          <SynthesisView id={id} room={room} onRoom={changeRoom} onReplay={() => setReplay(true)}
            withTranscript={withTranscript} onWithTranscript={setWithTranscript}
            synthesis={state.synthesis} personas={state.personas} notice={notice} />
        </RoundsContext.Provider>
      )}
      <p role="status" className="sr-only">{state.synthesis ? t("session.synthesis") : ""}</p>
      {state.seq === 0 && (
        state.connectionError ? (
          <div role="alert" className="mx-auto mt-10 grid max-w-sm justify-items-center gap-3 rounded-panel border bg-card p-6 text-center">
            <p className="text-sm text-destructive">{t("session.connectionLost")}</p>
            <Button variant="outline" size="sm" onClick={() => reload()}>
              {t("common.retry")}
            </Button>
          </div>
        ) : (
          <p role="status" className="mt-12 text-center text-sm text-muted-foreground">
            {t("session.loading")}
          </p>
        )
      )}
      {state.seq > 0 && state.connectionError && !state.ended && (
        <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-destructive/50 bg-card px-4 py-3 text-sm">
          <p className="text-destructive">{t("session.connectionLost")}</p>
          <Button variant="outline" size="sm" onClick={() => reload()}>
            {t("common.retry")}
          </Button>
        </div>
      )}
      {!!state.answers?.length && (
        <details className="mt-3 rounded-panel border bg-card px-5 py-3 text-sm print:hidden">
          <summary className="hit cursor-pointer text-muted-foreground hover:text-foreground">{t("session.answers", { count: String(state.answers.length) })}</summary>
          <dl className="mt-2 grid gap-2">
            {state.answers.map((a, i) => (
              <div key={i}>
                <dt className="text-muted-foreground">
                  {a.persona}: {a.question}
                </dt>
                <dd>{a.answer}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <Collapsed title={t("session.transcript")}>
        {/* Live: new turns are read out; once ended, the log is quiet. */}
        <div role="log" aria-live={state.ended ? "off" : "polite"}>
        {state.rounds.map((r, i) => (
          <section key={r.round}>
            <p className="mt-6 mb-1 text-center text-xs font-medium text-muted-foreground">
              {t("session.round", { round: String(r.round) })}
              {r.round === 1 && ` · ${t("session.opening")}`}
            </p>
            {r.turns.map((turn) => (
              <div key={turn.personaId} id={turnId(r.round, turn.personaId)} tabIndex={-1} className="turn-in my-3.5 flex scroll-mt-24 items-start gap-3 outline-none" style={{ ["--c" as string]: `var(--seat-${seatOf(turn.personaId) % 6})` }}>
                <Portrait seat={seatOf(turn.personaId)} />
                <div className="min-w-0 flex-1 rounded-panel border bg-card px-4 py-3">
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2">
                    <b className="font-display text-sm" style={{ color: "color-mix(in srgb, var(--c) 55%, var(--foreground))" }}>
                      {turn.name}
                    </b>
                    <span className="font-mono text-xs text-muted-foreground">
                      {turn.model.model} · {turn.model.provider === "chatgpt" ? t("chatgpt.plan") : turn.costUnknown ? t("model.costUnknown") : money(turn.cost)}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-reading">
                    {md(turn.text)}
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
                  <div key={p.id} aria-hidden className="my-3.5 flex items-center gap-3 text-sm text-muted-foreground">
                    <Glyph seat={p.seat} size={28} />
                    <span>{p.name}</span>
                    <Typing seat={p.seat} />
                  </div>
                ))}
            {r.notes && (
              // The last Round's provocation is never asked; on paper, the whole summary goes (docs/v1.md §6).
              <div
                className={`mx-auto my-5 max-w-[620px] rounded-bubble border border-dashed border-foreground/60 bg-foreground/5 px-4 py-3 text-sm ${i < state.rounds.length - 1 ? "" : "hidden print:block"}`}
              >
                <ul className="mb-2 hidden list-disc pl-5 print:block">
                  {Object.entries(r.notes.positions).map(([name, p]) => (
                    <li key={name}>
                      {name}: {md(p)}
                    </li>
                  ))}
                  {r.notes.clashes.map((c, k) => (
                    <li key={k}>{md(c)}</li>
                  ))}
                </ul>
                <b className="font-display">{t("session.moderatorAsks")}:</b> {md(r.notes.provocation)}
              </div>
            )}
          </section>
        ))}
        </div>
      </Collapsed>

      {state.ended && (
        <p role="status" className="mt-8 text-center text-sm text-muted-foreground">
          {state.ended === "interrupted"
            ? t("session.interrupted")
            : t("session.ended", { reason: t(`session.reason.${state.ended}`) })}
        </p>
      )}
      {canSynthesizeAgain && (
        <div className="mt-3 text-center">
          <p role="alert" className="text-sm">{t(synthesizing === "failed" ? "session.synthesisFailedAgain" : "session.synthesisFailed")}</p>
          <Button className="mt-2" disabled={synthesizing === "busy"} onClick={synthesizeAgain}>
            {synthesizing === "busy" ? t("room.generating") : t("session.synthesizeAgain")}
          </Button>
        </div>
      )}
      {state.ended && (
        <div className="mx-auto mt-6 max-w-sm text-center print:hidden">
          {deleting ? (
            <ConfirmDelete
              ask={t("session.deleteAsk")}
              confirmLabel={t("session.delete")}
              onCancel={() => setDeleting(false)}
              onConfirm={async () => {
                await api("DELETE", `/api/sessions/${id}`);
                onDeleted();
              }}
            />
          ) : (
            <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
              {t("session.delete")}
            </Button>
          )}
        </div>
      )}
    </div>
    </>
  );
}

/** The transcript folds away once the Synthesis is out; a source opens it. */
function Collapsed({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details id="transcript" className="mt-8">
      <summary className="hit cursor-pointer text-center text-sm font-semibold text-muted-foreground">{title}</summary>
      {children}
    </details>
  );
}

/** Risks, open questions and not verified: what to check before acting, under the debate. */
function MoreLists({ synthesis, personas }: { synthesis: Synthesis; personas: SnapshotPersona[] }) {
  const t = useT();
  const lists = [
    ["session.risks", synthesis.risks],
    ["session.openQuestions", synthesis.open_questions],
    ["session.unverified", synthesis.unverified],
  ] as const;
  return lists.map(
    ([title, items]) =>
      items.length > 0 && (
        <div key={title}>
          <h3 className={h3}>{t(title)}</h3>
          <ul className="mt-1 divide-y">
            {items.map((x, i) => (
              <li key={i} className="py-2 text-sm leading-relaxed">
                {md(x.text)}
                <Sources sources={x.sources} personas={personas} />
              </li>
            ))}
          </ul>
        </div>
      ),
  );
}

const turnId = (round: number, personaId: string) => `turn-${round}-${personaId}`;
type Source = { persona: string; round: number };

const RoundsContext = createContext<SessionState["rounds"]>([]);

function showTranscript(target?: string) {
  const transcript = document.getElementById("transcript");
  transcript?.setAttribute("open", "");
  const el = target ? document.getElementById(target) : transcript?.querySelector("summary");
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** The citation is a reading overlay. The full turn is still reachable in the transcript. */
function Sources({ sources, personas }: { sources: Source[]; personas: SnapshotPersona[] }) {
  const t = useT();
  const rounds = useContext(RoundsContext);
  const target = useRef<string | null>(null);
  if (!sources.length) return null;
  return (
    <span className="mt-3 flex min-w-0 flex-wrap gap-2">
      {sources.map((s) => {
        const p = personas.find(x => x.name === s.persona);
        const turn = rounds.find(r => r.round === s.round)?.turns.find(x => x.personaId === p?.id);
        if (!p || !turn) return null;
        const label = t("session.source", { name: s.persona, round: String(s.round) });
        return (
          <Modal key={turnId(s.round, p.id)} title={t("session.quote")}
            onCloseAutoFocus={event => {
              if (!target.current) return;
              event.preventDefault();
              showTranscript(target.current);
              target.current = null;
            }}
            trigger={
              <button type="button" aria-label={label} title={label}
                className="room-source">
                <Portrait seat={p.seat} />
                <span className="max-w-40 truncate">{p.name}</span>
                <span className="shrink-0">{t("session.roundShort", { round: String(s.round) })}</span>
              </button>
            }>
            <div className="flex items-center gap-3"><Portrait seat={p.seat} /><b>{label}</b> {p.role !== p.name && p.role}</div>
            <p className="my-5 whitespace-pre-wrap text-reading">{md(turn.text)}</p>
            <div className="flex flex-wrap gap-2">
              <CloseModal asChild><Button>{t("session.read")}</Button></CloseModal>
              <CloseModal asChild>
                <Button variant="outline" onClick={() => { target.current = turnId(s.round, p.id); }}>
                  {t("session.full")}
                </Button>
              </CloseModal>
            </div>
          </Modal>
        );
      })}
    </span>
  );
}

const h3 = "font-display text-xl font-bold";

/**
 * The Synthesis at the top of the Session, in the printed report's order: the first move, the rest of the plan,
 * where they agree and disagree, then what to check before acting. Export closes it.
 */
function SynthesisView({
  room, onRoom, onReplay,
  id,
  withTranscript,
  onWithTranscript,
  synthesis,
  personas,
  notice,
}: {
  room: Room;
  onRoom: (next: Room) => void;
  onReplay: () => void;
  id: string;
  withTranscript: boolean;
  onWithTranscript: (on: boolean) => void;
  synthesis: Synthesis;
  personas: SnapshotPersona[];
  notice?: string;
}) {
  const t = useT();
  const money = useMoney();
  const locale = useLocale();
  const { header, recommendation } = synthesis;
  const [first, ...rest] = recommendation.actions;
  const seatOf = (name: string) => personas.find((p) => p.name === name)?.seat;
  const partial = ["stopped_by_user", "failure", "spending_limit"].includes(header.reason);
  const cards = [
    ...synthesis.consensus.map(item => ({ ...item, title: t("session.consensus") })),
    ...recommendation.conditions.map(item => ({ ...item, title: t("session.conditions") })),
  ];
  return (
    <section className="synthesis-in">
      <div className="room-head">
        <h1>{t(partial ? "room.partial" : "session.summary")}</h1>
        <span className="room-meta">{t(`room.${room}`)} · {t("room.size", { count: String(personas.length) })} · {t("report.rounds")} {header.rounds} · {header.personas[0]?.model.provider === "chatgpt" ? t("chatgpt.plan") : money(header.cost) + (header.costUnknown ? " " + t("session.costUnknown") : "")}</span>
      </div>
      {notice && <p className="mt-3 text-sm font-semibold">{notice}</p>}
      <div className="closing">
        <Scene key={room} room={room} people={personas} result={partial ? "partial" : "complete"} />
        <div className="finalwords">
          <div className="room-kicker"><Pixel icon={partial ? "split" : "check"} />{t(partial ? "room.open" : "session.lead")}</div>
          <h2>{md(first?.text || header.topic)}</h2>
          {first && <p>{header.topic}</p>}
          {first && <Sources sources={first.sources} personas={personas} />}
          {partial && <Button variant="outline" className="mt-3" onClick={() => showTranscript()}>{t("session.viewTurns")}</Button>}
        </div>
      </div>
      <div className="room-insights">
        {cards.map((item,i) => {
          const seat = seatOf(item.sources[0]?.persona);
          return <article key={i}>
            {seat !== undefined ? <Portrait seat={seat} /> : <Pixel icon="file" />}
            <div className="min-w-0">
              <h3 className={h3}>{item.title}</h3>
              <p>{md(item.text)}</p>
              <Sources sources={item.sources} personas={personas} />
            </div>
          </article>;
        })}
      </div>
      {rest.length > 0 && <section className="room-road">
        <h2 className={h3}>{t("session.plan")}</h2>
        <ol>{rest.map((action,i) => (
          <li key={i}>
            <Pixel icon={i === 0 ? "coin" : i === 1 ? "undo" : "file"} />
            <div className="min-w-0">{md(action.text)}<Sources sources={action.sources} personas={personas} /></div>
          </li>
        ))}</ol>
      </section>}
      <ExportBar id={id} room={room} onRoom={onRoom} withTranscript={withTranscript} onWithTranscript={onWithTranscript} synthesis={synthesis} />
      <div className="room-head my-5">
        <RoomTabs room={room} onChange={onRoom} />
        <Button variant="outline" onClick={onReplay}>{t("room.replay")} ↻</Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {withMono(
          t("session.header", {
            date: new Date(header.date).toLocaleDateString(locale),
            rounds: String(header.rounds),
            reason: t(`session.reason.${header.reason}`),
            cost: "\u0000cost\u0000",
          }),
          { cost: header.personas[0]?.model.provider === "chatgpt" ? t("chatgpt.plan") : money(header.cost) + (header.costUnknown ? ` ${t("session.costUnknown")}` : "") },
        )}
      </p>
      <details className="mt-3 text-sm">
        <summary className="hit flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 [&::-webkit-details-marker]:hidden">
          <SeatDots seats={header.personas.map(p => seatOf(p.name) ?? 0)} />
          <span>{t("home.seats", { count: String(header.personas.length) })}</span>
          <span className="text-xs text-muted-foreground underline underline-offset-2">{t("model.details")}</span>
        </summary>
        <ul className="mt-2 grid gap-1 text-muted-foreground">
          {header.personas.map((p) => (
            <li key={p.name}>
              <b className="font-medium text-foreground">{p.name}</b> · {p.role} <span className="font-mono text-xs">· {p.model.model}</span>
            </li>
          ))}
        </ul>
      </details>
      <div className="choir-column mt-5">
          {synthesis.disagreements.length > 0 && (
            <section>
              <h3 className={h3}>{t("session.disagreements")}</h3>
              {synthesis.disagreements.map((d, i) => (
                <div key={i} className="mt-3">
                  <p className="text-sm font-semibold">{md(d.topic)}</p>
                  <div className="mt-2 grid gap-2">
                    {d.sides.map((side, i) => {
                      const seat = seatOf(side.sources[0]?.persona ?? "");
                      const c = seat === undefined ? "var(--border)" : `var(--seat-${seat % 6})`;
                      return (
                        <div key={i} className="min-w-0 border-t py-3 text-reading">
                          <b style={{ color: seat === undefined ? undefined : `color-mix(in srgb, ${c} 55%, var(--foreground))` }}>{md(side.position)}</b>
                          <p className="mt-1 leading-relaxed">{md(side.argument)}</p>
                          <div className="mt-1.5 -ml-1">
                            <Sources sources={side.sources} personas={personas} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}

          <MoreLists synthesis={synthesis} personas={personas} />
      </div>
      <p className="my-4 text-sm text-muted-foreground">{t("session.notice")}</p>
    </section>
  );
}

/** Markdown (download, copy) and the browser's print to PDF (docs/v1.md §6). No public link. */
function ExportBar({ id, room, onRoom, synthesis, withTranscript, onWithTranscript }: { room: Room; onRoom: (room: Room) => void; synthesis: Synthesis; id: string; withTranscript: boolean; onWithTranscript: (on: boolean) => void }) {
  const t = useT();
  const locale = useLocale();
  const [copy, setCopy] = useState<"copied" | "failed" | null>(null);
  const url = `/api/sessions/${id}/export?lang=${locale}${withTranscript ? "&transcript=1" : ""}`;
  useEffect(() => {
    if (copy !== "copied") return;
    const timer = setTimeout(() => setCopy(null), 2500);
    return () => clearTimeout(timer);
  }, [copy]);
  const copyMarkdown = async () => {
    // ponytail: fetch then write; Safari may refuse the clipboard after an await. A ClipboardItem with a promise if it does.
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      await navigator.clipboard.writeText(await res.text());
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };
  const print = () => window.print();
  return (
    <div className="room-actions">
      <Button variant="outline" onClick={() => showTranscript()}>{t("session.viewTurns")}</Button>
      <Button asChild variant="outline"><a href="#sessions">{t("sessions.title")}</a></Button>
      <Modal title={t("room.exportTitle")} trigger={<Button>{t("room.export")} →</Button>}>
        <RoomTabs room={room} onChange={onRoom} />
        <div className="my-4 flex gap-1">{synthesis.header.personas.map((p,i) => <Portrait key={p.name} seat={i} />)}</div>
        <h3 className={h3}>{t("room.summary")}</h3>
        <p className="my-3">{md(synthesis.recommendation.actions[0]?.text ?? synthesis.header.topic)}</p>
        <label htmlFor="export-transcript" className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <Checkbox id="export-transcript" checked={withTranscript} onCheckedChange={v => onWithTranscript(v === true)} />
          {t("export.transcript")}
        </label>
        <div className="my-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={copyMarkdown}>{copy === "copied" ? t("export.copied") : t("session.copy")}</Button>
          <Button asChild variant="outline"><a href={url} download>{t("export.download")}</a></Button>
          <Button onClick={print}>{t("export.print")}</Button>
        </div>
        <p role="status" className={copy === "failed" ? "text-sm text-destructive" : "sr-only"}>
          {copy === "copied" ? t("export.copied") : copy === "failed" ? t("export.copyFailed") : ""}
        </p>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-3">
          <CloseModal asChild><Button variant="outline">← {t("session.synthesis")}</Button></CloseModal>
          <Button asChild><a href="#">{t("sessions.new")}</a></Button>
        </div>
      </Modal>
    </div>
  );
}

function seatStatus(state: SessionState, id: string) {
  const current = state.rounds.at(-1);
  if (current?.turns.some(x => x.personaId === id)) return "session.spoke";
  if (current?.failed.some(x => x.personaId === id)) return "session.failed";
  return state.ended || !current || current.notes ? "session.waiting" : "session.typing";
}

/** Real turns can arrive in parallel. Show every pending voice, without inventing a single speaker. */
function RoundTable({ state }: { state: SessionState }) {
  const t = useT();
  const current = state.rounds.at(-1);
  return (
    <Modal title={state.tableName} trigger={<Button variant="outline">{t("session.radial")}</Button>}>
      <div className="choir-orbit">
        <b className="absolute max-w-[32%] text-center text-sm">
          {current ? t("session.round", { round: String(current.round) }) : t("session.now")}
        </b>
        {state.personas.map((p, i) => {
          const angle = i * 2 * Math.PI / state.personas.length;
          return (
            <div key={p.id} className="absolute grid w-[30%] -translate-1/2 justify-items-center gap-2 text-center"
              style={{ left: `${50 + 34 * Math.sin(angle)}%`, top: `${50 - 35 * Math.cos(angle)}%` }}>
              <Glyph seat={p.seat} halo={seatStatus(state, p.id) === "session.typing"} size={30} />
              <span className="line-clamp-2 text-xs font-semibold" title={p.name}>{p.name}</span>
            </div>
          );
        })}
      </div>
      <Roster state={state} />
      <Clashes state={state} />
      <div className="sticky -bottom-5 -mx-5 -mb-5 mt-4 border-t bg-card px-5 py-3">
        <CloseModal asChild><Button>{t("session.back")}</Button></CloseModal>
      </div>
    </Modal>
  );
}

function Roster({ state }: { state: SessionState }) {
  const t = useT();
  return state.personas.map(p => {
    const status = seatStatus(state, p.id);
    return (
      <div key={p.id} className="flex items-center gap-3 border-t py-4 text-sm">
        <Glyph seat={p.seat} size={30} halo={status === "session.typing"} />
        <span className="min-w-0 flex-1 font-display font-bold">{p.name}</span>
        {!state.ended && <span className="text-xs text-muted-foreground">{t(status)}</span>}
      </div>
    );
  });
}

function Clashes({ state }: { state: SessionState }) {
  const t = useT();
  const clashes = state.rounds.findLast(r => r.notes)?.notes?.clashes ?? [];
  if (!clashes.length) return null;
  return (
    <div className="mt-5 border-t pt-4">
      <h3 className="font-semibold">{t("session.clashes")}</h3>
      <ul className="mt-2 space-y-2 text-sm">{clashes.map(c => <li key={c}>{md(c)}</li>)}</ul>
    </div>
  );
}

function SessionBar({ id, state, children }: { id: string; state: SessionState; children: ReactNode }) {
  const t = useT();
  const money = useMoney();
  const [stopping, setStopping] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!state.personas.length) return null;
  const spent = Math.max(0, state.cost.total - state.suggestionCost);
  const used = state.spendingLimit > 0 ? Math.min(1, spent / state.spendingLimit) : 0;
  async function stop() {
    setConfirm(false);
    setStopping(true);
    setFailed(false);
    try {
      await api("POST", `/api/sessions/${id}/stop`);
    } catch {
      setFailed(true);
      setStopping(false);
    }
  }
  return (
    <footer className="session-cost mt-3 sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t bg-background py-3 print:hidden">
      {state.personas[0].model.provider === "chatgpt" ? <PlanNotice checkIssue={!!state.ended && !state.synthesis} /> :
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap justify-between gap-1 text-sm">
          <span>{t("session.spent")}</span>
          <span className="font-mono text-xs">
            {money(spent)} / {money(state.spendingLimit)} {state.cost.costUnknown && t("session.costUnknown")}
          </span>
        </div>
        <div role="meter" aria-label={t("session.spent")} aria-valuemin={0} aria-valuemax={state.spendingLimit}
          aria-valuenow={Math.min(spent, state.spendingLimit)}
          aria-valuetext={t("session.spentOf", { spent: money(spent), limit: money(state.spendingLimit) })}
          className="my-2 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="choir-meter h-full origin-left rounded-full" style={{ transform: `scaleX(${used})`, background: "var(--gradient)" }} />
        </div>
        {state.suggestionCost > 0 && <p className="text-xs text-muted-foreground">{t("session.total")} <span className="font-mono">{money(state.cost.total)}</span></p>}
        {!state.ended && !state.generating && state.cost.estimate !== null && (
          <p className="text-xs text-muted-foreground">
            {withMono(t("session.estimate", { cost: "\u0000cost\u0000" }), { cost: money(state.cost.estimate) })}
          </p>
        )}
      </div>}
      {!state.ended && !state.synthesis && !state.generating && (
        <Modal open={confirm} onOpenChange={setConfirm} title={t("session.confirm")}
          trigger={<Button variant="outline" aria-label={t(stopping ? "session.stopping" : "session.stop")} disabled={stopping}>{t(stopping ? "session.stopping" : "room.stop")}</Button>}>
          <p>{t("session.confirmHint")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <CloseModal asChild><Button variant="outline">{t("session.back")}</Button></CloseModal>
            <Button onClick={stop}>{t("session.stop")}</Button>
          </div>
        </Modal>
      )}
      {children}
      {failed && !state.ended && !state.generating && <p role="alert" className="text-sm text-destructive">{t("session.stopError")}</p>}
    </footer>
  );
}
