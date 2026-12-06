import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ChevronDown } from "lucide-react";
import { ErrorLine } from "../admin/ProviderForms";
import { builtInTables } from "../../server/built-in-tables.ts";
import { api, useErrorText, type ModelRef, type ModelsInfo, type Table } from "../api";
import { useCostText, useLocale, useMoney, useT, type Cost } from "../i18n";
import { ModelSelect } from "../library/ModelSelect";
import { TableReview, type ReviewedPersona } from "../library/TableReview";
import { Glyph, SeatDots } from "./SessionPage";

const SUGGEST = "suggest";
const MAX_PERSONAS = 6;

type DraftPersona = {
  name: string;
  role: string;
  stake: string;
  values: string | null;
  distrusts: string | null;
  tone: string | null;
  model: ModelRef;
  /** Cost of the call that brought this Persona, after "Swap" or "Add". */
  callCost?: Cost;
  /** Set once saved to the library. */
  savedId?: string;
};
/** The suggested Table: lives only in this page and the Session until "Save as Table" (docs/v1.md §2). */
type Draft = {
  personas: DraftPersona[];
  moderatorModel: ModelRef | null;
  synthesisModel: ModelRef | null;
  spendingLimit: number;
  /** Cost of the first suggestion. */
  callCost: Cost;
  savedTableId?: string;
};

/** The Table's questions before the Session; `id` is null when asking failed (the Session starts without them). */
type Questions = { id: string | null; list: { persona: string; text: string }[]; answers: string[]; cost: Cost | null };

/** "What is the Topic?", then a suggested Table assembled on the same screen, or a saved or built-in one (docs/v1.md §10). */
export function HomePage({ models, onStarted }: { models: ModelsInfo; onStarted: (id: string) => void }) {
  const t = useT();
  const costText = useCostText();
  const money = useMoney();
  const builtIn = builtInTables(useLocale());
  const errorText = useErrorText();
  const [tables, setTables] = useState<Table[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [choice, setChoice] = useState(SUGGEST);
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Suggestion calls behind the draft: their cost joins the Session's total. */
  const [suggestionIds, setSuggestionIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null); // what is running: "assemble", "start", a seat…
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[] | null>(null); // Persona names, or the Moderator / Synthesis
  /** Asked on the first "Start Session"; any change to the Topic or the Table asks again. */
  const [questions, setQuestions] = useState<Questions | null>(null);

  useEffect(() => {
    api<{ tables: Table[] }>("GET", "/api/tables")
      .then((r) => setTables(r.tables))
      .catch((err) => setLoadError(errorText(err)));
  }, []);

  const edit = (change: (d: Draft) => Draft) => {
    setDraft((d) => d && { ...change(d), savedTableId: undefined });
    setQuestions(null);
  };

  async function running<T>(what: string, job: () => Promise<T>) {
    setBusy(what);
    setError(null);
    try {
      return await job();
    } catch (err) {
      setError(errorText(err));
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  async function assemble() {
    const r = await api<Cost & { id: string; personas: DraftPersona[] }>("POST", "/api/suggestions", { topic });
    setQuestions(null);
    setSuggestionIds([r.id]); // a new draft: earlier calls (maybe for another Topic) don't join this Session
    const d: Draft = {
      personas: r.personas,
      moderatorModel: models.defaults.intermediate,
      synthesisModel: models.defaults.strong,
      spendingLimit: models.spendingLimit,
      callCost: r,
    };
    setDraft(d);
    return { draft: d, id: r.id };
  }

  /** "Swap" when `seat` is given, "Add" otherwise: one call that takes the other Personas into account. */
  const onePersona = (seat?: number) =>
    running(`seat-${seat ?? "new"}`, async () => {
      const r = await api<Cost & { id: string; persona: DraftPersona }>("POST", "/api/suggestions/persona", {
        topic,
        personas: draft!.personas,
        replace: seat,
      });
      setSuggestionIds((ids) => [...ids, r.id]);
      const persona = { ...r.persona, callCost: r };
      edit((d) => ({
        ...d,
        personas: seat === undefined ? [...d.personas, persona] : d.personas.map((p, i) => (i === seat ? persona : p)),
      }));
    });

  /** A Persona accepted from the Table review joins the draft, in place of a seat on a full Table. */
  const acceptReviewed = ({ replaces, ...p }: ReviewedPersona) => {
    if (replaces === null && draft!.personas.length >= MAX_PERSONAS) throw { error: "persona_count" };
    edit((d) => ({ ...d, personas: replaces === null ? [...d.personas, p] : d.personas.map((x, i) => (i === replaces ? p : x)) }));
  };

  async function savePersona(p: DraftPersona) {
    if (p.savedId) return p.savedId;
    const r = await api<{ persona: { id: string } }>("POST", "/api/personas", p);
    setDraft((d) => d && { ...d, personas: d.personas.map((x) => (x === p ? { ...x, savedId: r.persona.id } : x)) });
    return r.persona.id;
  }

  const saveTable = () =>
    running("save", async () => {
      const ids: string[] = [];
      for (const p of draft!.personas) ids.push(await savePersona(p));
      const r = await api<{ table: Table }>("POST", "/api/tables", {
        name: topic.trim().slice(0, 80),
        personaIds: ids,
        moderatorModel: draft!.moderatorModel,
        synthesisModel: draft!.synthesisModel,
        spendingLimit: draft!.spendingLimit,
      });
      setTables((list) => [...(list ?? []), r.table]);
      setDraft((d) => d && { ...d, savedTableId: r.table.id });
    });

  /** One call: what the Table needs from the person. A failure never blocks the Session. */
  async function ask(): Promise<Questions> {
    const tableRef = choice === SUGGEST && draft ? { personas: draft.personas } : { tableId: choice };
    try {
      const r = await api<Cost & { id: string; questions: Questions["list"] }>("POST", "/api/suggestions/questions", { topic, ...tableRef });
      return { id: r.id, list: r.questions, answers: r.questions.map(() => ""), cost: r };
    } catch {
      return { id: null, list: [], answers: [], cost: null };
    }
  }

  /** The first click asks the Table's questions; with any to answer, the next click (or "Skip") starts. */
  async function start(useDefaultForUnavailable = false, skip = false) {
    setError(null);
    let q = questions;
    if (!q) {
      setBusy("asking");
      q = await ask();
      setQuestions(q);
      if (q.list.length) return setBusy(null);
    }
    setBusy("start");
    try {
      const answers = skip ? [] : q.list.map((x, i) => ({ persona: x.persona, question: x.text, answer: q.answers[i] }));
      const asked = q.id ? [q.id] : [];
      // The Table is always on screen before this click: a draft from the Topic, or a saved or built-in one.
      const body =
        choice === SUGGEST && draft
          ? {
              topic,
              table: { name: t("home.suggestedTable"), personas: draft.personas, moderatorModel: draft.moderatorModel, synthesisModel: draft.synthesisModel, spendingLimit: draft.spendingLimit },
              suggestionIds: [...suggestionIds, ...asked],
              answers,
            }
          : { topic, tableId: choice, useDefaultForUnavailable, suggestionIds: asked, answers };
      const r = await api<{ session: { id: string } }>("POST", "/api/sessions", body);
      onStarted(r.session.id);
    } catch (err) {
      const e = err as { error?: string; personas?: string[]; moderator?: boolean; synthesis?: boolean };
      if (e.error === "models_unavailable")
        setUnavailable([
          ...(e.personas ?? []),
          ...(e.moderator ? [t("table.moderator")] : []),
          ...(e.synthesis ? [t("table.synthesis")] : []),
        ]);
      else setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  if (loadError)
    return (
      <div className="mx-auto max-w-xl py-16">
        <ErrorLine text={loadError} />
      </div>
    );
  if (!tables)
    return (
      <div className="mx-auto max-w-3xl space-y-4 py-12" aria-busy="true">
        <div className="h-12 w-72 animate-pulse rounded-2xl bg-card motion-reduce:animate-none" />
        <div className="h-44 animate-pulse rounded-panel border bg-card motion-reduce:animate-none" />
      </div>
    );
  const [before, after] = t("home.title", { topic: "\u0000" }).split("\u0000");
  const saved = tables.find((tb) => tb.id === choice);
  const ready = builtIn.find((r) => r.id === choice);
  const choiceName = choice === SUGGEST ? t("home.suggest") : (saved ?? ready)?.name;
  const pick = (id: string) => {
    setChoice(id);
    setUnavailable(null);
    setQuestions(null);
  };
  // Cost before the click that spends it (PRODUCT.md, "Custo sempre à vista"). Built-in Tables get the default limit.
  const limit = money(choice === SUGGEST ? (draft?.spendingLimit ?? models.spendingLimit) : (saved?.spendingLimit ?? models.spendingLimit));
  const estimate = models.estimate;
  const costLine = !estimate
    ? withMono(t("home.costLimit", { limit: "\u0000limit\u0000" }), { limit })
    : estimate.free
      ? withMono(t("home.costFree", { limit: "\u0000limit\u0000" }), { limit })
      : withMono(t("home.cost", { cost: "\u0000cost\u0000", limit: "\u0000limit\u0000" }), { cost: money(estimate.usd), limit });
  const modelName = (m: ModelRef) => models.models.find((x) => x.provider === m.provider && x.id === m.model)?.name ?? m.model;
  // One path: the Topic, then the Table and its cost on screen, then "Start Session" (no paid call before you see the Table).
  const tableShown = choice === SUGGEST ? !!draft : !!(saved ?? ready);
  const shownPersonas: { name: string; role: string; stake: string; model?: ModelRef }[] = saved?.personas ?? ready?.personas ?? [];

  const activePersonas = choice === SUGGEST && draft ? draft.personas : shownPersonas;
  const askingMode = !!(questions && questions.list.length > 0);

  return (
    <section className="mx-auto max-w-4xl pb-12">
      {!askingMode && (
        <div className={tableShown ? "py-2 sm:py-4" : "py-4 sm:py-8"}>
          <div className={tableShown ? "mx-auto w-full" : "mx-auto max-w-2xl"}>
            {!tableShown && (
              <h1 className="mb-4 text-center font-display text-4xl font-extrabold leading-none tracking-tighter sm:text-5xl">
                {before}
                <span className="text-gradient">{t("home.topicWord")}</span>
                {after}
              </h1>
            )}
            <div className="rounded-3xl p-0.5 outline-offset-2 outline-ring focus-within:p-[3px] has-[textarea:focus-visible]:outline-2" style={{ background: "var(--gradient)" }}>
              <div className="rounded-panel bg-card px-5 py-4">
                <textarea
                  aria-label={t("home.topicWord")}
                  rows={tableShown ? 2 : 3}
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    setUnavailable(null);
                    setQuestions(null);
                  }}
                  onKeyDown={(e) => {
                    // ⌘/Ctrl+Enter sets up the Table; starting stays a click with the Table and its cost on screen.
                    if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || busy || !topic.trim()) return;
                    e.preventDefault();
                    if (choice === SUGGEST && !draft) running("assemble", assemble);
                  }}
                  placeholder={t("home.placeholder")}
                  className="w-full resize-none bg-transparent text-xl leading-snug outline-none placeholder:text-muted-foreground"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    <span id="home-table-label" className="text-muted-foreground">{t("home.table")}</span>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-labelledby="home-table-label home-table-value"
                        className="hit flex h-8 max-w-56 items-center gap-1.5 rounded-full border border-input px-3 transition-colors hover:border-foreground/40 data-[state=open]:border-foreground/40"
                      >
                        <span id="home-table-value" className="truncate">{choiceName}</span>
                        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-60">
                        <DropdownMenuRadioGroup value={choice} onValueChange={pick}>
                          <DropdownMenuRadioItem value={SUGGEST}>
                            {t("home.suggest")}
                          </DropdownMenuRadioItem>
                          {tables.length > 0 && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel>{t("tables.title")}</DropdownMenuLabel>
                              {tables.map((tb) => (
                                <DropdownMenuRadioItem key={tb.id} value={tb.id} disabled={tb.incomplete}>
                                  {tb.name}
                                </DropdownMenuRadioItem>
                              ))}
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuLabel>{t("tables.builtIn")}</DropdownMenuLabel>
                          {builtIn.map((r) => (
                            <DropdownMenuRadioItem key={r.id} value={r.id}>
                              {r.name}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {choice === SUGGEST && !draft && (
                    <Button onClick={() => running("assemble", assemble)} disabled={!!busy || !topic.trim()}>
                      {busy === "assemble" ? t("home.assembling") : t("home.assemble")}
                    </Button>
                  )}
                  {choice === SUGGEST && draft && (
                    <Button variant="ghost" size="sm" onClick={() => running("assemble", assemble)} disabled={!!busy || !topic.trim()}>
                      {busy === "assemble" ? t("home.assembling") : t("home.assemble")}
                    </Button>
                  )}
                </div>
                {choice === SUGGEST && !draft && (
                  <p className="mt-2 text-xs text-muted-foreground sm:text-right">{t("home.costSuggest")}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="mt-2">
        <ErrorLine text={error} />
      </div>

      {!askingMode && choice === SUGGEST && draft && (
        <div className="mt-3 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {withMono(t("home.callCost", { cost: "\u0000cost\u0000" }), { cost: costText(draft.callCost) })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {draft.personas.length < MAX_PERSONAS && (
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => onePersona()}>
                  {busy === "seat-new" ? t("home.adding") : t("home.addPersona")}
                </Button>
              )}
              <Button variant="outline" size="sm" disabled={!!busy || !!draft.savedTableId} onClick={saveTable}>
                {draft.savedTableId ? t("home.saved") : t("home.saveTable")}
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {draft.personas.map((p, seat) => (
              <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate font-mono text-xs text-muted-foreground" title={modelName(p.model)}>
                    {modelName(p.model)}
                    {p.callCost && ` · ${costText(p.callCost)}`}
                  </p>
                  <div className="-mr-2 flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!!busy}
                      aria-label={`${busy === `seat-${seat}` ? t("home.swapping") : t("home.swap")}: ${p.name}`}
                      onClick={() => onePersona(seat)}
                    >
                      {busy === `seat-${seat}` ? t("home.swapping") : t("home.swap")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!!busy || !!p.savedId}
                      aria-label={`${p.savedId ? t("home.saved") : t("home.savePersona")}: ${p.name}`}
                      onClick={() => running(`save-${seat}`, () => savePersona(p))}
                    >
                      {p.savedId ? t("home.saved") : t("home.savePersona")}
                    </Button>
                  </div>
                </div>
              </SeatCard>
            ))}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <TableReview
              request={{ topic, personas: draft.personas }}
              seats={draft.personas.map((p) => p.name)}
              onReviewed={(id) => setSuggestionIds((ids) => [...ids, id])}
              onAccept={acceptReviewed}
            />
            <details className="pt-1">
              <summary className="hit w-fit cursor-pointer rounded-full text-sm text-muted-foreground hover:text-foreground">{t("home.advanced")}</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <ModelSelect id="h-moderator" label={t("table.moderator")} value={draft.moderatorModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, moderatorModel: m }))} />
                <ModelSelect id="h-synthesis" label={t("table.synthesis")} value={draft.synthesisModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, synthesisModel: m }))} />
              </div>
            </details>
          </div>
        </div>
      )}

      {!askingMode && choice !== SUGGEST && shownPersonas.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {shownPersonas.map((p, seat) => (
            <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
              {p.model && <p className="font-mono text-xs text-muted-foreground">{modelName(p.model)}</p>}
            </SeatCard>
          ))}
        </div>
      )}

      {tableShown && (
        <div className={askingMode ? "mt-2 grid gap-4" : "mt-5 grid gap-4"}>
          {askingMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border bg-card px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{choiceName}</p>
                <p className="truncate font-display text-base font-bold" title={topic}>
                  {topic}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="flex items-center gap-1.5">
                  {activePersonas.map((p, seat) => (
                    <span key={`${seat}-${p.name}`} title={p.name}>
                      <Glyph seat={seat} size={18} halo={false} />
                    </span>
                  ))}
                </div>
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => setQuestions(null)}>
                  {t("home.editTable")}
                </Button>
              </div>
            </div>
          )}
          <div aria-live="polite">
            {questions && questions.list.length > 0 && (
              <div className="grid gap-4 rounded-panel border bg-card px-5 py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold">{t("home.questions")}</h2>
                    <p className="text-sm text-muted-foreground">{t("home.questionsHint")}</p>
                  </div>
                  {questions.cost && (
                    <p className="text-xs text-muted-foreground">
                      {withMono(t("home.questionsCost", { cost: "\u0000cost\u0000" }), { cost: costText(questions.cost) })}
                    </p>
                  )}
                </div>
                <div className="grid gap-4">
                  {questions.list.map((q, i) => {
                    const qSeat = activePersonas.findIndex((p) => p.name === q.persona);
                    return (
                      <label key={i} className="grid gap-2 text-sm">
                        <span className="flex items-start gap-2 leading-relaxed">
                          {qSeat >= 0 && (
                            <span className="mt-0.5 shrink-0">
                              <Glyph seat={qSeat} size={18} halo={false} />
                            </span>
                          )}
                          <span>
                            <b
                              className="font-display font-bold"
                              style={qSeat >= 0 ? { color: `color-mix(in srgb, var(--seat-${qSeat % 6}) 55%, var(--foreground))` } : undefined}
                            >
                              {q.persona}:
                            </b>{" "}
                            {q.text}
                          </span>
                        </span>
                        <textarea
                          rows={2}
                          value={questions.answers[i]}
                          maxLength={1000}
                          placeholder={t("home.answer")}
                          onChange={(e) => {
                            const value = e.target.value;
                            setQuestions((s) => s && { ...s, answers: s.answers.map((a, j) => (j === i ? value : a)) });
                          }}
                          className="w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring md:text-sm dark:bg-secondary/30"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {unavailable && (
            <div role="alert" className="rounded-panel border p-4 text-sm">
              <p>{t("home.unavailable", { names: unavailable.join(", ") })}</p>
              <Button variant="secondary" size="sm" className="mt-3" disabled={!!busy} onClick={() => start(true)}>
                {t("home.useDefault")}
              </Button>
            </div>
          )}
          <div className="flex flex-col gap-3 rounded-panel border bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {choice === SUGGEST && draft && (
                <label className="flex items-center gap-2 text-sm">
                  {t("table.spendingLimit")}
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.spendingLimit}
                    onChange={(e) => edit((d) => ({ ...d, spendingLimit: Number(e.target.value) }))}
                    className="h-8 w-24 font-mono text-xs"
                  />
                </label>
              )}
              <span className="text-xs text-muted-foreground">{costLine}</span>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2">
              {questions && questions.list.length > 0 && (
                <Button variant="outline" onClick={() => start(false, true)} disabled={!!busy || !topic.trim()}>
                  {t("home.skip")}
                </Button>
              )}
              <Button onClick={() => start()} disabled={!!busy || !topic.trim()}>
                {busy === "asking" ? t("home.asking") : busy === "start" ? t("home.starting") : t("home.start")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {!tableShown && !topic.trim() && (
        <div className="mt-8 flex flex-col items-center gap-3">
          <h2 className="text-xs font-medium text-muted-foreground">{t("home.builtIn")}</h2>
          <div className="flex flex-wrap justify-center gap-2">
            {builtIn.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setTopic(r.topic);
                  pick(r.id);
                }}
                className="hit flex items-center gap-2 rounded-full border border-input bg-card px-4 py-2 text-sm transition-colors hover:border-foreground/40"
              >
                <span className="font-display font-semibold">{r.name}</span>
                <SeatDots count={r.personas.length} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function withMono(template: string, values: Record<string, string>) {
  return template.split(/(\u0000[^\u0000]+\u0000)/g).map((part, i) =>
    part.startsWith("\u0000") && part.endsWith("\u0000") ? (
      <span key={i} className="font-mono">
        {values[part.slice(1, -1)]}
      </span>
    ) : (
      part
    ),
  );
}

/** A seat at the Table: its Glyph, name, role, Stake and bottom-anchored footer. */
export function SeatCard({ seat, name, role, stake, children }: { seat: number; name: string; role: string; stake: string; children?: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={name}
      className="flex h-full flex-col gap-3 rounded-panel border bg-card p-4"
    >
      <div className="flex items-center gap-3">
        <Glyph seat={seat} size={30} />
        <div className="min-w-0">
          <b className="font-display">{name}</b>
          {role && role !== name && <p className="text-xs text-muted-foreground">{role}</p>}
        </div>
      </div>
      <p className="text-sm leading-relaxed">{stake}</p>
      {children && <div className="mt-auto border-t border-border/60 pt-3">{children}</div>}
    </div>
  );
}
