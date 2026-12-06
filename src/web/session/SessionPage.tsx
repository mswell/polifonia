import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { EndReason, EventType, ModeratorNotes, Synthesis } from "../../server/session.ts";
import { api, type ModelRef, type Snapshot, type SnapshotPersona } from "../api";
import { useLocale, useMoney, useT } from "../i18n";
import { ConfirmDelete } from "../library/PersonasPage";
import { md } from "../lib/markdown";
import { Report } from "./Report";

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
  /** Spent on the suggestion from the Topic: in the total, outside the Spending limit. */
  suggestionCost: number;
  personas: SnapshotPersona[];
  /** The person's answers to the Table's questions before the Session. */
  answers?: Snapshot["answers"];
  /** failed: Personas that still failed after the retries in that Round. */
  rounds: { round: number; turns: Turn[]; failed: { personaId: string; name: string }[]; notes?: Notes }[];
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
      return { ...next, topic: d.topic, tableName: d.tableName, maxRounds: d.maxRounds, spendingLimit: d.spendingLimit, suggestionCost: d.suggestionCost ?? 0, personas: d.personas, answers: d.answers };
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
    {state.synthesis && <Report state={state} synthesis={state.synthesis} withTranscript={withTranscript} notice={notice} />}
    <div className={`mx-auto max-w-3xl pb-24 ${state.synthesis ? "print:hidden" : ""}`}>
      <header className="sticky top-2 z-10 flex items-center justify-between gap-3 rounded-panel border bg-card px-4 py-2.5 print:static">
        <h1 className="min-w-0 line-clamp-2 sm:line-clamp-1 font-display text-base font-bold leading-snug" title={state.topic}>
          {state.topic || t("session.now")}
        </h1>
        {state.tableName && (
          <p className="max-w-[40%] shrink-0 truncate text-xs text-muted-foreground" title={state.tableName}>
            {state.tableName}
          </p>
        )}
      </header>
      <p role="status" className="sr-only">
        {state.synthesis ? t("session.synthesis") : ""}
      </p>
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

      {state.synthesis && (
        <SynthesisView
          id={id}
          withTranscript={withTranscript}
          onWithTranscript={setWithTranscript}
          synthesis={state.synthesis}
          personas={state.personas}
          notice={notice}
        />
      )}

      <Collapsed when={!!state.synthesis} title={t("session.transcript")}>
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
                <Glyph seat={seatOf(turn.personaId)} />
                <div className="max-w-[620px] rounded-bubble rounded-bl-md border bg-card px-4 py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <b className="font-display text-sm" style={{ color: "color-mix(in srgb, var(--c) 55%, var(--foreground))" }}>
                      {turn.name}
                    </b>
                    <span className="font-mono text-xs text-muted-foreground">
                      {turn.model.model} · {turn.costUnknown ? t("model.costUnknown") : money(turn.cost)}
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
            {synthesizing === "busy" ? t("common.loading") : t("session.synthesizeAgain")}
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
function Collapsed({ when, title, children }: { when: boolean; title: string; children: ReactNode }) {
  if (!when) return <>{children}</>;
  return (
    <details className="mt-8">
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

/**
 * Each source leads to its turn: the speaker's shape and the Round, the name for screen readers and on hover.
 * A button, not a link: the hash is the app's route.
 */
function Sources({ sources, personas }: { sources: Source[]; personas: SnapshotPersona[] }) {
  const t = useT();
  const go = (id: string) => {
    const el = document.getElementById(id);
    el?.closest("details")?.setAttribute("open", "");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {sources.map((s) => {
        const p = personas.find((x) => x.name === s.persona);
        if (!p) return null;
        const label = t("session.source", { name: s.persona, round: String(s.round) });
        return (
          <button
            key={`${s.persona}-${s.round}`}
            type="button"
            onClick={() => go(turnId(s.round, p.id))}
            title={label}
            aria-label={label}
            className="hit inline-flex items-center gap-1 rounded-full border border-input py-px pr-1.5 pl-px font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
          >
            <Glyph seat={p.seat} size={16} halo={false} />
            {t("session.roundShort", { round: String(s.round) })}
          </button>
        );
      })}
    </span>
  );
}

const h3 = "mt-8 font-display text-lg font-bold";

/**
 * The Synthesis at the top of the Session, in the printed report's order: the first move, the rest of the plan,
 * where they agree and disagree, then what to check before acting. Export closes it.
 */
function SynthesisView({
  id,
  withTranscript,
  onWithTranscript,
  synthesis,
  personas,
  notice,
}: {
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
  return (
    <section className="synthesis-in mt-4 rounded-panel border bg-card p-5 sm:p-6">
      <h2 className="font-display text-2xl font-extrabold">{t("session.synthesis")}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {withMono(
          t("session.header", {
            date: new Date(header.date).toLocaleDateString(locale),
            rounds: String(header.rounds),
            reason: t(`session.reason.${header.reason}`),
            cost: "\u0000cost\u0000",
          }),
          { cost: money(header.cost) + (header.costUnknown ? ` ${t("session.costUnknown")}` : "") },
        )}
      </p>
      <details className="mt-3 text-sm">
        <summary className="hit flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 [&::-webkit-details-marker]:hidden">
          {header.personas.map((p) => (
            <span key={p.name} className="inline-flex items-center gap-1.5">
              <Glyph seat={seatOf(p.name) ?? 0} size={18} halo={false} />
              {p.name}
            </span>
          ))}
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
      {notice && <p className="mt-3 text-sm font-semibold">{notice}</p>}

      {first && (
        <div className="mt-6 rounded-2xl bg-secondary p-5">
          <p className="text-xs font-medium text-muted-foreground">{t("report.firstMove")}</p>
          <p className="mt-1.5 font-display text-xl font-bold leading-snug text-balance">{md(first.text)}</p>
          <div className="mt-2 -ml-1">
            <Sources sources={first.sources} personas={personas} />
          </div>
        </div>
      )}
      {rest.length > 0 && (
        <>
          <h3 className={h3}>{t("session.recommendation")}</h3>
          <ol className="mt-1 divide-y">
            {rest.map((a, i) => (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] py-2.5">
                <span className="font-display text-lg font-extrabold leading-snug">{i + 1}</span>
                <span className="text-reading font-medium">
                  {md(a.text)}
                  <Sources sources={a.sources} personas={personas} />
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      {recommendation.conditions.length > 0 && (
        <>
          <h3 className={h3}>{t("session.conditions")}</h3>
          <ul className="mt-1 divide-y">
            {recommendation.conditions.map((c, i) => (
              <li key={i} className="py-2 text-sm leading-relaxed">
                {md(c.text)}
                <Sources sources={c.sources} personas={personas} />
              </li>
            ))}
          </ul>
        </>
      )}

      {synthesis.consensus.length > 0 && (
        <>
          <h3 className={h3}>{t("session.consensus")}</h3>
          <ul className="mt-1 divide-y">
            {synthesis.consensus.map((c, i) => (
              <li key={i} className="py-2 text-reading">
                {md(c.text)}
                <Sources sources={c.sources} personas={personas} />
              </li>
            ))}
          </ul>
        </>
      )}

      {synthesis.disagreements.length > 0 && (
        <>
          <h3 className={h3}>{t("session.disagreements")}</h3>
          {synthesis.disagreements.map((d, i) => (
            <div key={i} className="mt-3">
              <p className="text-sm font-semibold">{md(d.topic)}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
                {d.sides.map((side, i) => {
                  const seat = seatOf(side.sources[0]?.persona ?? "");
                  const c = seat === undefined ? "var(--border)" : `var(--seat-${seat % 6})`;
                  return (
                    <div key={i} className="min-w-0 rounded-2xl border border-t-4 p-3 text-sm" style={{ borderTopColor: c }}>
                      <b>{md(side.position)}</b>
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
        </>
      )}

      <MoreLists synthesis={synthesis} personas={personas} />
      <ExportBar id={id} withTranscript={withTranscript} onWithTranscript={onWithTranscript} />
    </section>
  );
}

/** Markdown (download, copy) and the browser's print to PDF (docs/v1.md §6). No public link. */
function ExportBar({ id, withTranscript, onWithTranscript }: { id: string; withTranscript: boolean; onWithTranscript: (on: boolean) => void }) {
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
    <div className="mt-8 flex flex-wrap items-center gap-2 border-t pt-4 print:hidden">
      <label htmlFor="export-transcript" className="hit mr-1 flex cursor-pointer items-center gap-1.5 text-sm">
        <Checkbox id="export-transcript" checked={withTranscript} onCheckedChange={(v) => onWithTranscript(v === true)} />
        {t("export.transcript")}
      </label>
      <Button asChild variant="outline" size="sm">
        <a href={url} download>
          {t("export.download")}
        </a>
      </Button>
      <Button variant="outline" size="sm" onClick={copyMarkdown}>
        {copy === "copied" ? t("export.copied") : t("export.copy")}
      </Button>
      <Button variant="outline" size="sm" onClick={print}>
        {t("export.print")}
      </Button>
      <p role="status" className={copy === "failed" ? "basis-full text-sm text-destructive" : "sr-only"}>
        {copy === "copied" ? t("export.copied") : copy === "failed" ? t("export.copyFailed") : ""}
      </p>
    </div>
  );
}

/**
 * Below lg the right column is gone: while the Session runs, a bar at the bottom keeps the Round, the spend
 * against the limit and, one tap away, the whole panel with "End and synthesize".
 */
export function SessionBar({ id, state }: { id: string; state: SessionState }) {
  const t = useT();
  const money = useMoney();
  if (state.personas.length === 0) return null;
  const current = state.rounds.at(-1);
  const roundsCost = state.cost.total - state.suggestionCost;
  return (
    <details className="group fixed inset-x-3 bottom-3 z-20 rounded-panel border bg-card lg:hidden print:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="font-semibold">
          {state.ended
            ? t("session.done")
            : current
              ? t("session.roundOf", { round: String(current.round), max: String(state.maxRounds) })
              : t("session.now")}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            {withMono(t("session.spentOf", { spent: "\u0000spent\u0000", limit: "\u0000limit\u0000" }), {
              spent: money(roundsCost),
              limit: money(state.spendingLimit),
            })}
          </span>
          <ChevronUp aria-hidden className="size-4 transition-transform motion-reduce:transition-none group-open:rotate-180" />
        </span>
      </summary>
      <div className="max-h-[65vh] overflow-y-auto border-t px-4 pt-3 pb-4">
        <SessionPanel id={id} state={state} />
      </div>
    </details>
  );
}

/** Right column: Round, who spoke, spend against the limit, clashes, "End and synthesize". */
export function SessionPanel({ id, state }: { id: string; state: SessionState }) {
  const t = useT();
  const money = useMoney();
  const [stopping, setStopping] = useState(false);
  const roundsCost = state.cost.total - state.suggestionCost;
  const limitUsed = state.spendingLimit > 0 ? Math.min(1, roundsCost / state.spendingLimit) : 0;
  const stop = () => {
    setStopping(true);
    api("POST", `/api/sessions/${id}/stop`).catch(() => {}); // a 409 means it already ended: the stream says so
  };
  const current = state.rounds.at(-1);
  const clashes = state.rounds.findLast((r) => r.notes)?.notes?.clashes ?? [];
  const head = "mt-4 mb-1 font-display text-xs font-semibold text-muted-foreground";
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className={`${head} mt-0`}>{t(state.ended ? "session.done" : "session.now")}</p>
        {current && !state.ended && (
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">
            {t("session.roundOf", { round: String(current.round), max: String(state.maxRounds) })}
          </span>
        )}
      </div>
      {/* Compact live Table roster */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {state.personas.map((p) => {
          const spoke = current?.turns.some((x) => x.personaId === p.id);
          const failed = current?.failed.some((x) => x.personaId === p.id);
          const speaking = !state.ended && !spoke && !failed && !current?.notes;
          return (
            <div
              key={p.id}
              className={`flex items-center gap-2 rounded-xl border bg-background px-2.5 py-2 text-xs ${speaking ? "border-foreground/40" : ""}`}
            >
              <Glyph seat={p.seat} size={22} halo={speaking} />
              <div className="min-w-0 flex-1">
                <span className="block truncate font-semibold" title={p.name}>{p.name}</span>
                {!state.ended && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {spoke ? t("session.spoke") : failed ? t("session.failed") : current?.notes ? t("session.waiting") : t("session.typing")}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className={head}>{t("session.spent")}</p>
      <p className="font-mono text-lg font-bold">
        {money(state.cost.total)}{" "}
        {state.cost.costUnknown && <span className="font-sans text-xs font-normal text-muted-foreground">{t("session.costUnknown")}</span>}
      </p>
      <div
        role="meter"
        aria-label={t("session.spent")}
        aria-valuemin={0}
        aria-valuemax={state.spendingLimit}
        aria-valuenow={roundsCost}
        aria-valuetext={t("session.spentOf", { spent: money(roundsCost), limit: money(state.spendingLimit) })}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full" style={{ width: `${limitUsed * 100}%`, background: "var(--gradient)" }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {withMono(t("session.limit", { limit: "\u0000limit\u0000" }), { limit: money(state.spendingLimit) })}
      </p>
      {!state.ended && state.cost.estimate !== null && (
        <p className="mt-1 text-xs text-muted-foreground">
          {withMono(t("session.estimate", { cost: "\u0000cost\u0000" }), { cost: money(state.cost.estimate) })}
        </p>
      )}
      {!state.synthesis && clashes.length > 0 && (
        <>
          <p className={head}>{t("session.clashes")}</p>
          <ul className="space-y-1 text-sm">
            {clashes.map((c) => (
              <li key={c}>{md(c)}</li>
            ))}
          </ul>
        </>
      )}
      {!state.ended && state.personas.length > 0 && (
        <Button variant="outline" className="mt-5 w-full" disabled={stopping} onClick={stop}>
          {stopping ? t("session.stopping") : t("session.stop")}
        </Button>
      )}
    </div>
  );
}
