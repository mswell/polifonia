import { useEffect, useReducer, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { EndReason, EventType, ModeratorNotes, Synthesis } from "../../server/session.ts";
import { api, type ModelRef, type SnapshotPersona } from "../api";
import { useLocale, useMoney, useT } from "../i18n";
import { md } from "../lib/markdown";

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
      return { ...next, topic: d.topic, tableName: d.tableName, maxRounds: d.maxRounds, spendingLimit: d.spendingLimit, suggestionCost: d.suggestionCost ?? 0, personas: d.personas };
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
  const [withTranscript, setWithTranscript] = useState(false);
  // Ctrl+P too: with the transcript asked for, it prints unfolded.
  useEffect(() => {
    const open = () => withTranscript && document.querySelectorAll("details").forEach((d) => (d.open = true));
    addEventListener("beforeprint", open);
    return () => removeEventListener("beforeprint", open);
  }, [withTranscript]);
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
      <header className="sticky top-0 z-10 rounded-[20px] print:static border bg-card px-5 py-3.5">
        <h1 className="font-display text-lg font-bold leading-snug">{state.topic}</h1>
        <p className="text-sm text-muted-foreground">{state.tableName}</p>
      </header>

      {state.synthesis && (
        <SynthesisView
          id={id}
          withTranscript={withTranscript}
          onWithTranscript={setWithTranscript}
          synthesis={state.synthesis}
          personas={state.personas}
          notice={
            state.synthesis.header.reason === "spending_limit"
              ? t(state.synthesis.header.rounds === 1 ? "session.limitBeforeCritique" : "session.limitReached")
              : undefined
          }
        />
      )}

      <Collapsed when={!!state.synthesis} title={t("session.transcript")} print={withTranscript}>
        {state.rounds.map((r, i) => (
          <section key={r.round}>
            <p className="mt-6 mb-1 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("session.round", { round: String(r.round) })}
              {r.round === 1 && ` · ${t("session.opening")}`}
            </p>
            {r.turns.map((turn) => (
              <div key={turn.personaId} id={turnId(r.round, turn.personaId)} className="my-3.5 flex scroll-mt-24 items-end gap-3" style={{ ["--c" as string]: `var(--seat-${seatOf(turn.personaId) % 6})` }}>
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
                  <div key={p.id} className="my-3.5 flex items-center gap-3 text-sm text-muted-foreground">
                    <Glyph seat={p.seat} size={28} />
                    <span>{p.name}</span>
                    <Typing seat={p.seat} />
                  </div>
                ))}
            {r.notes && (
              // The last Round's provocation is never asked; on paper, the whole summary goes (docs/v1.md §6).
              <div
                className={`mx-auto my-5 max-w-[620px] rounded-[18px] border border-dashed border-foreground/60 bg-foreground/5 px-4 py-3 text-sm ${i < state.rounds.length - 1 ? "" : "hidden print:block"}`}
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
      </Collapsed>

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

/** The transcript folds away once the Synthesis is out; a source opens it. */
function Collapsed({ when, title, print, children }: { when: boolean; title: string; print: boolean; children: ReactNode }) {
  if (!when) return <>{children}</>;
  return (
    <details className={`mt-8 ${print ? "" : "print:hidden"}`}>
      <summary className="cursor-pointer text-center text-sm font-semibold text-muted-foreground">{title}</summary>
      {children}
    </details>
  );
}

/** Risks, open questions and not verified: in the right panel, or in the Synthesis on small screens and on paper. */
function MoreLists({ synthesis, personas, head }: { synthesis: Synthesis; personas: SnapshotPersona[]; head: string }) {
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
          <p className={head}>{t(title)}</p>
          <ul className="space-y-1.5 text-sm">
            {items.map((x, i) => (
              <li key={i}>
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

/** Each source leads to its turn. A button, not a link: the hash is the app's route. */
function Sources({ sources, personas }: { sources: Source[]; personas: SnapshotPersona[] }) {
  const t = useT();
  const go = (id: string) => {
    const el = document.getElementById(id);
    el?.closest("details")?.setAttribute("open", "");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  return sources.map((s) => {
    const p = personas.find((x) => x.name === s.persona);
    if (!p) return null;
    return (
      <button
        key={`${s.persona}-${s.round}`}
        type="button"
        onClick={() => go(turnId(s.round, p.id))}
        title={s.persona}
        // Capped to the column: a long Persona name truncates, the Round always shows.
        className="ml-1.5 inline-flex max-w-[calc(100%-0.375rem)] whitespace-nowrap rounded-full border border-current px-1.5 align-baseline font-mono text-[11px] hover:bg-secondary"
        style={{ color: `var(--seat-${p.seat % 6})` }}
      >
        <span className="truncate">{s.persona}</span>
        <span>&nbsp;· {t("session.round", { round: String(s.round) })}</span>
      </button>
    );
  });
}

/** Who backs an item, as their shapes. */
function Backers({ sources, personas }: { sources: Source[]; personas: SnapshotPersona[] }) {
  const seats = [...new Set(sources.map((s) => personas.find((p) => p.name === s.persona)?.seat).filter((x) => x !== undefined))];
  return (
    <span className="mr-2 inline-flex gap-1 align-middle">
      {seats.map((seat) => (
        <Glyph key={seat} seat={seat} size={18} />
      ))}
    </span>
  );
}

const h3 = "mt-5 font-display text-base font-bold";

/** The Synthesis at the top of the Session: what to do, where they agree, where they disagree (docs/v1.md §10). */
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
  return (
    <section className="mt-4 rounded-[22px] border bg-card p-5">
      <h2 className="font-display text-2xl font-extrabold">{t("session.synthesis")}</h2>
      <p className="mt-1 font-mono text-[11.5px] text-muted-foreground">
        {t("session.header", {
          date: new Date(header.date).toLocaleDateString(locale),
          rounds: String(header.rounds),
          reason: t(`session.reason.${header.reason}`),
          cost: money(header.cost) + (header.costUnknown ? ` ${t("session.costUnknown")}` : ""),
        })}
      </p>
      <ul className="mt-1 font-mono text-[11.5px] text-muted-foreground">
        {header.personas.map((p) => (
          <li key={p.name}>
            {p.name} — {p.role} · {p.model.model}
          </li>
        ))}
      </ul>
      {notice && <p className="mt-2 text-sm font-semibold">{notice}</p>}
      <ExportBar id={id} withTranscript={withTranscript} onWithTranscript={onWithTranscript} />

      <div className="mt-4 rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--seat-4) 14%, var(--card))" }}>
        <h3 className="font-display text-base font-bold">{t("session.recommendation")}</h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-[15px] font-semibold leading-snug">
          {recommendation.actions.map((a, i) => (
            <li key={i}>
              {md(a.text)}
              <Sources sources={a.sources} personas={personas} />
            </li>
          ))}
        </ol>
        {recommendation.conditions.length > 0 && (
          <>
            <h4 className="mt-3 text-sm font-bold">{t("session.conditions")}</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
              {recommendation.conditions.map((c, i) => (
                <li key={i}>
                  {md(c.text)}
                  <Sources sources={c.sources} personas={personas} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {synthesis.consensus.length > 0 && (
        <>
          <h3 className={h3}>{t("session.consensus")}</h3>
          <ul className="mt-1 space-y-1.5 text-[15px]">
            {synthesis.consensus.map((c, i) => (
              <li key={i}>
                <Backers sources={c.sources} personas={personas} />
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
            <div key={i} className="mt-2">
              <p className="text-sm font-semibold">{md(d.topic)}</p>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
                {d.sides.map((side, i) => {
                  const seat = personas.find((p) => p.name === side.sources[0]?.persona)?.seat;
                  const c = seat === undefined ? "var(--border)" : `var(--seat-${seat % 6})`;
                  return (
                    <div key={i} className="rounded-2xl border-2 p-3 text-sm" style={{ borderColor: c }}>
                      <Backers sources={side.sources} personas={personas} />
                      <b>{md(side.position)}</b>
                      <p className="mt-1">{md(side.argument)}</p>
                      <p className="-ml-1.5 mt-1">
                        <Sources sources={side.sources} personas={personas} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}

      <div className="lg:hidden print:block">
        <MoreLists synthesis={synthesis} personas={personas} head={h3} />
      </div>
    </section>
  );
}

/** Markdown (download, copy) and the browser's print to PDF (docs/v1.md §6). No public link. */
function ExportBar({ id, withTranscript, onWithTranscript }: { id: string; withTranscript: boolean; onWithTranscript: (on: boolean) => void }) {
  const t = useT();
  const locale = useLocale();
  const [copied, setCopied] = useState(false);
  const url = `/api/sessions/${id}/export?lang=${locale}${withTranscript ? "&transcript=1" : ""}`;
  const copy = async () => {
    // ponytail: fetch then write; Safari may refuse the clipboard after an await. A ClipboardItem with a promise if it does.
    const res = await fetch(url);
    if (!res.ok) return;
    await navigator.clipboard.writeText(await res.text());
    setCopied(true);
  };
  const print = () => window.print();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 print:hidden">
      <label className="mr-1 flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={withTranscript} onChange={(e) => onWithTranscript(e.target.checked)} />
        {t("export.transcript")}
      </label>
      <Button asChild variant="outline" size="sm" className="rounded-full">
        <a href={url} download>
          {t("export.download")}
        </a>
      </Button>
      <Button variant="outline" size="sm" className="rounded-full" onClick={copy}>
        {copied ? t("export.copied") : t("export.copy")}
      </Button>
      <Button variant="outline" size="sm" className="rounded-full" onClick={print}>
        {t("export.print")}
      </Button>
    </div>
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
        aria-valuenow={roundsCost}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full" style={{ width: `${limitUsed * 100}%`, background: "var(--gradient)" }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t("session.limit", { limit: money(state.spendingLimit) })}</p>
      {!state.ended && state.cost.estimate !== null && (
        <p className="mt-1 text-xs text-muted-foreground">{t("session.estimate", { cost: money(state.cost.estimate) })}</p>
      )}
      {state.synthesis && <MoreLists synthesis={state.synthesis} personas={state.personas} head={head} />}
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
        <Button variant="outline" className="mt-5 w-full rounded-full" disabled={stopping} onClick={stop}>
          {stopping ? t("session.stopping") : t("session.stop")}
        </Button>
      )}
    </div>
  );
}
