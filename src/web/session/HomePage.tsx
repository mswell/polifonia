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
import { ArrowRight, ChevronDown, History, LoaderCircle } from "lucide-react";
import { ErrorLine } from "../admin/ProviderForms";
import { builtInTables, spreadModels } from "../../server/built-in-tables.ts";
import { api, useErrorText, type ModelRef, type ModelsInfo, type Table } from "../api";
import { useCostText, useLocale, useMoney, useT, type Cost } from "../i18n";
import { ModelSelect } from "../library/ModelSelect";
import { TableReview, type ReviewedPersona } from "../library/TableReview";
import { rooms, type Room } from "../../rooms";
import { Scene, Portrait } from "../rooms/Scene";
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
  callCost?: Cost;
  name?: string;
  savedTableId?: string;
};

/** The Table's questions before the Session; `id` is null when asking failed (the person can still start). */
type Questions = { id: string | null; list: { persona: string; text: string }[]; answers: string[]; cost: Cost | null };

/** "What is the Topic?", then a suggested Table assembled on the same screen, or a saved or built-in one (docs/v1.md §10). */
export function HomePage({ models, initialTable, onStarted }: { initialTable?: string; models: ModelsInfo; onStarted: (id: string) => void }) {
  const t = useT();
  const costText = useCostText();
  const money = useMoney();
  const builtIn = builtInTables(useLocale());
  const errorText = useErrorText();
  const [tables, setTables] = useState<Table[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [choice, setChoice] = useState(initialTable ?? SUGGEST);
  const [step, setStep] = useState<"topic" | "review" | "questions" | "rooms">("topic");
  const [skipAnswers, setSkipAnswers] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room>("mirante");
  const [topic, setTopic] = useState(builtIn.find((r) => r.id === initialTable)?.topic ?? "");
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Suggestion calls behind the draft: their cost joins the Session's total. */
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [suggestionIds, setSuggestionIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null); // what is running: "assemble", "start", a seat…
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[] | null>(null); // Persona names, or the Moderator / Synthesis
  /** Asked on the first "Start Session"; any change to the Topic or the Table asks again. */
  const [questions, setQuestions] = useState<Questions | null>(null);

  useEffect(() => {
    api<{ tables: Table[] }>("GET", "/api/tables")
      .then((r) => {
        setTables(r.tables);
        if (initialTable && !builtIn.some(b => b.id === initialTable) && !r.tables.some(tb => tb.id === initialTable && !tb.incomplete)) setChoice(SUGGEST);
      })
      .catch((err) => setLoadError(errorText(err)));
  }, []);

  useEffect(() => {
    document.getElementById("choir-step")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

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

  async function assemble(localOnly = false) {
    const r = await api<Cost & { id: string; personas: DraftPersona[] }>("POST", "/api/suggestions", { topic, localOnly });
    setQuestions(null);
    setSuggestionIds([r.id]); // a new draft: earlier calls (maybe for another Topic) don't join this Session
    const localModel = localOnly ? r.personas[0].model : undefined;
    const d: Draft = {
      personas: r.personas,
      moderatorModel: localModel ?? models.defaults.intermediate,
      synthesisModel: localModel ?? models.defaults.strong,
      spendingLimit: models.spendingLimit,
      callCost: r,
    };
    setDraft(d);
    setStep("review");
  }

  /** "Swap" when `seat` is given, "Add" otherwise: one call that takes the other Personas into account. */
  const onePersona = (seat?: number) =>
    running(`seat-${seat ?? "new"}`, async () => {
      const r = await api<Cost & { id: string; persona: DraftPersona }>("POST", "/api/suggestions/persona", {
        topic,
        personas: activePersonas,
        localOnly: allLocal,
        replace: seat,
      });
      recordReview(r.id);
      const persona = { ...r.persona, callCost: r };
      seatPersona(persona, seat);
    });

  function recordReview(id: string) {
    setSuggestionIds(ids => [...ids, id]);
  }

  // Editing a ready or saved Table forks a session draft. The library stays intact.
  function seatPersona(persona: DraftPersona, seat?: number) {
    if (seat === undefined && activePersonas.length >= MAX_PERSONAS) throw { error: "persona_count" };
    const personas = seat === undefined ? [...activePersonas, persona] : activePersonas.map((p, i) => i === seat ? persona : p);
    if (choice === SUGGEST) {
      edit(d => ({ ...d, personas }));
    } else {
      setDraft({
        name: choiceName, personas, spendingLimit: saved?.spendingLimit ?? models.spendingLimit,
        moderatorModel: saved?.moderatorModel ?? models.defaults.intermediate,
        synthesisModel: saved?.synthesisModel ?? models.defaults.strong,
      });
      setChoice(SUGGEST);
      setQuestions(null);
      setUnavailable(null);
    }
    setStep("review");
  }

  const acceptReviewed = ({ replaces, ...p }: ReviewedPersona) => seatPersona(p, replaces ?? undefined);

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
      const r = await api<Cost & { id: string; questions: Questions["list"] }>("POST", "/api/suggestions/questions", { topic, ...tableRef, localOnly: allLocal });
      return { id: r.id, list: r.questions, answers: r.questions.map(() => ""), cost: r };
    } catch {
      return { id: null, list: [], answers: [], cost: null };
    }
  }

  // Consultation is a separate call. Returning to an unchanged Table reuses its answers.
  async function consult() {
    if (!questions) {
      setBusy("asking");
      setQuestions(await ask());
      setBusy(null);
    }
    setStep("questions");
  }

  function chooseRoom(skip: boolean) {
    setSkipAnswers(skip);
    setUnavailable(null);
    setStep("rooms");
  }

  async function start(room: Room, useDefaultForUnavailable = false) {
    setSelectedRoom(room);
    setError(null);
    const q = questions;
    if (!q) return;
    setBusy("start");
    try {
      const answers = skipAnswers ? [] : q.list.map((x, i) => ({ persona: x.persona, question: x.text, answer: q.answers[i] }));
      const asked = q.id ? [q.id] : [];
      // The Table is always on screen before this click: a draft from the Topic, or a saved or built-in one.
      const body =
        choice === SUGGEST && draft
          ? {
              topic,
              table: { name: draft.name ?? t("home.suggestedTable"), personas: draft.personas, moderatorModel: draft.moderatorModel, synthesisModel: draft.synthesisModel, spendingLimit: draft.spendingLimit },
              suggestionIds: [...suggestionIds, ...asked],
              answers,
            }
          : { topic, tableId: choice, useDefaultForUnavailable, suggestionIds: [...suggestionIds, ...asked], answers };
      const r = await api<{ session: { id: string } }>("POST", "/api/sessions", { ...body, room });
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
  const choiceName = choice === SUGGEST ? (draft?.name ?? t(draft ? "home.suggestedTable" : "home.suggest")) : (saved ?? ready)?.name;
  const pick = (id: string) => {
    if (choice === id) return;
    if (choice === SUGGEST) setDraftIds(suggestionIds);
    setSuggestionIds(id === SUGGEST ? draftIds : []);
    setChoice(id);
    setStep("topic");
    setUnavailable(null);
    setQuestions(null);
  };
  // Cost before the click that spends it (PRODUCT.md, "Custo sempre à vista"). Built-in Tables get the default limit.
  const limit = money(choice === SUGGEST ? (draft?.spendingLimit ?? models.spendingLimit) : (saved?.spendingLimit ?? models.spendingLimit));
  const picks = spreadModels(models.models, ready?.personas.length ?? 0);
  const shownPersonas: DraftPersona[] = saved?.personas.map(p => ({ ...p, savedId: p.id })) ?? ready?.personas.map((p, i) => ({
    ...p, values: p.values ?? null, distrusts: p.distrusts ?? null, tone: p.tone ?? null,
    model: { provider: picks[i].provider, model: picks[i].id },
  })) ?? [];
  const activePersonas = choice === SUGGEST && draft ? draft.personas : shownPersonas;
  const tableShown = activePersonas.length > 0;
  const askingMode = step === "questions";
  const picking = step === "rooms";
  const reviewing = step === "review";
  const selected = choice === SUGGEST ? draft : saved;
  const lookup = (m: ModelRef) => models.models.find((x) => x.provider === m.provider && x.id === m.model);
  const modelName = (m: ModelRef) => lookup(m)?.name ?? m.model;
  const local = models.models.find((m) => m.local);
  const allLocal = tableShown && [...activePersonas.map(p => p.model), selected?.moderatorModel ?? models.defaults.intermediate,
    selected?.synthesisModel ?? models.defaults.strong].every(m => m && lookup(m)?.local);
  const estimate = models.estimate;
  const onPlan = models.defaults.strong?.provider === "chatgpt";
  const costLine = onPlan ? t("chatgpt.cost") : allLocal
    ? withMono(t("home.costFree", { limit: "\u0000limit\u0000" }), { limit })
    : !estimate || estimate.free || estimate.costUnknown
      ? withMono(t("home.costLimit", { limit: "\u0000limit\u0000" }), { limit })
      : withMono(t("home.cost", { cost: "\u0000cost\u0000", limit: "\u0000limit\u0000" }), { cost: money(estimate.usd), limit });
  function useLocalModels() {
    if (!local || !tableShown) return;
    const model = { provider: local.provider, model: local.id };
    setChoice(SUGGEST);
    setQuestions(null);
    setUnavailable(null);
    setDraft({
      name: choiceName, personas: activePersonas.map(p => ({ ...p, model, savedId: undefined })),
      spendingLimit: selected?.spendingLimit ?? models.spendingLimit, moderatorModel: model, synthesisModel: model,
    });
    setStep("review");
  }

  return (
    <section id="choir-step" tabIndex={-1} className={`mx-auto pb-12 outline-none ${askingMode ? "max-w-[880px]" : ""}`}>
      {reviewing && (
        <div className="choir-step mt-6">
          <p className="room-kicker">{t("room.prepare")}</p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{choiceName}</h1>
          <p className="my-4 whitespace-pre-wrap">{topic}</p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border bg-card p-5">
            <h2 className="font-display text-lg font-bold">{t("home.seats", { count: String(activePersonas.length) })}</h2>
            <Button variant="outline" onClick={() => setStep("topic")} disabled={!!busy}>{t("home.editTopic")}</Button>
          </div>
        </div>
      )}
      {step === "topic" && (
        <div className="choir-step room-home">
          <div className="min-w-0">
            <h1 className="mb-6 font-display text-4xl font-bold leading-none tracking-tight sm:text-[54px]">
              {before}
              <span className="text-gradient">{t("home.topicWord")}{after}</span>
            </h1>
            <div className="rounded-3xl p-0.5 outline-offset-2 outline-ring focus-within:p-[3px] has-[textarea:focus-visible]:outline-2" style={{ background: "var(--gradient)" }}>
              <div className="rounded-panel bg-card px-5 py-4">
                <textarea
                  aria-label={t("home.topicWord")}
                  rows={3} disabled={!!busy} maxLength={4000}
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
                    else if (tableShown) setStep("review");
                  }}
                  placeholder={t("home.placeholder")}
                  className="w-full min-h-24 max-h-72 [field-sizing:content] resize-none bg-transparent text-[17px] leading-snug sm:text-[22px] outline-none placeholder:text-muted-foreground"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    <span id="home-table-label" className="text-muted-foreground">{t("home.table")}</span>
                    <DropdownMenu>
                      <DropdownMenuTrigger disabled={!!busy}
                        aria-labelledby="home-table-label home-table-value"
                        className="hit flex min-h-11 max-w-56 items-center gap-1.5 rounded-full border border-input px-3 transition-colors hover:border-foreground/40 data-[state=open]:border-foreground/40"
                      >
                        <span id="home-table-value" className="truncate">{choiceName}</span>
                        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-60">
                        <DropdownMenuRadioGroup value={choice} onValueChange={pick}>
                          <DropdownMenuRadioItem value={SUGGEST}>
                            {draft?.name ?? t(draft ? "home.suggestedTable" : "home.suggest")}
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
                  <a className="text-sm font-semibold underline underline-offset-4" href="#tables">{t("tables.title")} →</a>
                </div>
              </div>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              {tableShown && <>{t("room.size", { count: String(activePersonas.length) })} · </>}{t("room.available")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{tableShown || onPlan ? costLine : t("home.costSuggest")}</p>
            <div className="home-actions">
              {tableShown ? (
                <Button disabled={!topic.trim() || !!busy} onClick={() => setStep("review")}>{t("home.review")} <ArrowRight /></Button>
              ) : (
                <Button onClick={() => running("assemble", assemble)} aria-busy={busy === "assemble"} disabled={!!busy || !topic.trim()}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" shapeRendering="crispEdges">
                    <path d="M1 11h4V9h4V7h6v2h4v2h4v4h-4v2h-4v2H9v-2H5v-2H1z" fill="#8e4746" />
                    <path d="M1 10h4V8h4V6h6v2h4v2h4v2h-4v2h-4v2H9v-2H5v-2H1z" fill="#ffcb89" />
                    <path fill="#281d35" d="M4 2h6v6H4zM14 2h6v6h-6zM9 15h6v6H9z" />
                    <path fill="#ff806c" d="M5 3h4v4H5z" />
                    <path fill="#59d4ff" d="M15 3h4v4h-4z" />
                    <path fill="#55edbd" d="M10 16h4v4h-4z" />
                  </svg>
                  {busy === "assemble" ? t("home.assembling") : t("home.assemble")}
                  {busy === "assemble" ? <LoaderCircle className="motion-safe:animate-spin" /> : <ArrowRight />}
                </Button>
              )}
              <Button asChild variant="outline"><a href="#sessions"><History /> {t("sessions.title")}</a></Button>
            </div>
          </div>
          <Scene room="mirante" people={tableShown ? activePersonas : undefined} />
        </div>
      )}
      {step === "topic" && !tableShown && local && (
        <div className="text-center">
          <Button variant="outline" disabled={!!busy || !topic.trim()} onClick={() => running("assemble", () => assemble(true))}>
            {t("home.local")}
          </Button>
        </div>
      )}
      {step === "topic" && tableShown && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="ghost" disabled={!!busy} onClick={() => { setTopic(""); setQuestions(null); }}>{t("home.clear")}</Button>
          <Button variant="outline" disabled={!!busy || !topic.trim()} onClick={() => { pick(SUGGEST); setDraft(null); setSuggestionIds([]); }}>{t("home.suggest")}</Button>
          {local && !allLocal && <Button variant="ghost" disabled={!!busy || !topic.trim()} onClick={useLocalModels}>{t("home.local")}</Button>}
        </div>
      )}
      <div className="mt-2">
        <ErrorLine text={error} />
      </div>

      <div role="status" className="sr-only">{busy === "assemble" ? t("home.assembling") : ""}</div>
      {tableShown && topic.trim() && (
        <div hidden={!reviewing} className="[&[hidden]]:hidden mt-4 flex flex-wrap items-start justify-between gap-3 rounded-panel border bg-card p-5">
          <TableReview
            key={JSON.stringify([topic, choice, activePersonas.map(p => p.name)])}
            request={{ topic, localOnly: allLocal, ...(choice === SUGGEST ? { personas: activePersonas } : { tableId: choice }) }}
            paidHint={!allLocal && !onPlan}
            seats={activePersonas.map(p => p.name)}
            onReviewed={recordReview}
            onAccept={acceptReviewed}
            disabled={!!busy}
            onBusyChange={loading => setBusy(loading ? "review" : null)}
          />
          {activePersonas.length < MAX_PERSONAS && (
            <Button variant="outline" disabled={!!busy} onClick={() => onePersona()}>
              {busy === "seat-new" ? t("home.adding") : t("home.addPersona")}
            </Button>
          )}
        </div>
      )}
      {reviewing && choice === SUGGEST && draft && (
        <div className="mt-3 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {draft.callCost && withMono(t("home.callCost", { cost: "\u0000cost\u0000" }), { cost: costText(draft.callCost) })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" disabled={!!busy || !!draft.savedTableId} onClick={saveTable}>
                {draft.savedTableId ? t("home.saved") : t("home.saveTable")}
              </Button>
            </div>
          </div>
          <div className="choir-deck">
            {draft.personas.map((p, seat) => (
              <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate font-mono text-xs text-muted-foreground" title={modelName(p.model)}>
                    {modelName(p.model)}
                    {p.callCost && ` · ${costText(p.callCost)}`}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {draft.personas.length > 2 && (
                      <Button variant="ghost" size="sm" disabled={!!busy} aria-label={t("home.remove", {name: p.name})}
                        onClick={() => edit(d => ({ ...d, personas: d.personas.filter((_, i) => i !== seat) }))}>−</Button>
                    )}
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
            <details className="pt-1" inert={!!busy}>
              <summary className="hit w-fit cursor-pointer rounded-full text-sm text-muted-foreground hover:text-foreground">{t("home.advanced")}</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <ModelSelect id="h-moderator" label={t("table.moderator")} value={draft.moderatorModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, moderatorModel: m }))} />
                <ModelSelect id="h-synthesis" label={t("table.synthesis")} value={draft.synthesisModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, synthesisModel: m }))} />
              </div>
            </details>
          </div>
        </div>
      )}

      {reviewing && tableShown && choice !== SUGGEST && (
        <div className="choir-deck mt-4">
          {activePersonas.map((p, seat) => (
            <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
              {p.model && <p className="font-mono text-xs text-muted-foreground">{modelName(p.model)}</p>}
            </SeatCard>
          ))}
        </div>
      )}

      {picking && questions && (
        <div className="choir-step room-picker">
          <p className="room-kicker">{t("room.stage")}</p>
          <h1>{t("room.title")}</h1>
          <p className="text-muted-foreground">{t("room.intro")}</p>
          <div className="room-options">
            {rooms.map(room => (
              <button key={room} disabled={!!busy} onClick={() => start(room)}>
                <Scene room={room} people={activePersonas} />
                <span>
                  <strong>{t(`room.${room}`)} →</strong>
                  {busy === "start" && selectedRoom === room ? t("home.starting") : t(`room.${room}.hint`)}
                </span>
              </button>
            ))}
          </div>
          <section className="my-5 grid grid-cols-1 gap-3 rounded-panel border bg-card p-5">
            <div className="flex flex-wrap items-center gap-3">
              {activePersonas.map((p, i) => <span className="inline-flex items-center gap-2" key={i}><Glyph seat={i} size={14} halo={false} />{p.name}</span>)}
            </div>
            <p>{topic}</p>
            <p className="text-sm text-muted-foreground">{skipAnswers || !questions.answers.some(a => a.trim())
              ? t("room.noAnswers") : questions.answers.filter(a => a.trim()).join(" · ")}</p>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <Button variant="outline" disabled={!!busy} onClick={() => { setStep("questions"); setUnavailable(null); setError(null); }}>← {t("room.back")}</Button>
            <span className="text-sm text-muted-foreground">{costLine}</span>
          </div>
        </div>
      )}
      {tableShown && step !== "topic" && (
        <div key={step} className={`choir-step grid grid-cols-1 gap-4 ${askingMode ? "mt-2" : "mt-5"}`}>
          {askingMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border bg-card px-5 py-3.5">
              <div className="min-w-0 flex-1 basis-48">
                <p className="text-xs text-muted-foreground">{choiceName}</p>
                <p className="truncate font-display text-base font-bold" title={topic}>
                  {topic}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  {activePersonas.map((p, seat) => (
                    <span key={`${seat}-${p.name}`} title={p.name}>
                      <Glyph seat={seat} size={18} halo={false} />
                    </span>
                  ))}
                </div>
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => setStep("review")}>
                  {t("home.editTable")}
                </Button>
              </div>
            </div>
          )}
          <div aria-live="polite">
            {askingMode && questions && (
              <div className="grid grid-cols-1 gap-4 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="room-kicker">{t("room.context")}</p>
                    <h1 className="font-display text-2xl font-bold">{t("home.questions")}</h1>
                    <p className="text-sm text-muted-foreground">{t(questions.list.length ? "home.questionsHint" : questions.id ? "home.ready" : "home.askFailed")}</p>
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
                      <label key={i} className="grid grid-cols-1 gap-2 rounded-panel border bg-card p-4 text-base">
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
                          disabled={!!busy}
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
              <Button variant="secondary" size="sm" className="mt-3" disabled={!!busy} onClick={() => start(selectedRoom, true)}>
                {t("home.useDefault")}
              </Button>
            </div>
          )}
          {reviewing && <div className="space-y-2">
            <h2 className="font-display text-xl font-bold">{t("home.before")}</h2>
            {!questions && !allLocal && <p className="text-sm">{t("home.askCost")}</p>}
            {allLocal && <p className="text-sm text-muted-foreground">{t("home.localHint")}</p>}
          </div>}
          {!picking && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {reviewing && choice === SUGGEST && draft && (
                <label className="flex flex-wrap items-center gap-2 text-sm">
                  {t("table.spendingLimit")}
                  <Input
                    type="number"
                    disabled={!!busy}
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
            <div className="flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
              {askingMode && questions && questions.list.length > 0 && (
                <Button variant="outline" onClick={() => chooseRoom(true)} disabled={!!busy || !topic.trim()}>
                  {t("room.skip")}
                </Button>
              )}
              <Button onClick={() => reviewing ? consult() : chooseRoom(false)} disabled={!!busy || !topic.trim()}>
                {busy === "asking" ? t("home.asking") : busy === "start" ? t("home.starting") : reviewing ? t(questions ? "home.resume" : "home.consult") : t("room.choose")}
              </Button>
            </div>
          </div>}
        </div>
      )}

      {!tableShown && step === "topic" && (
        <div className="mt-8 flex flex-col items-center gap-3">
          <h2 className="text-xs font-medium text-muted-foreground">{t("home.builtIn")}</h2>
          <div className="flex flex-wrap justify-center gap-2">
            {builtIn.map((r) => (
              <button
                key={r.id}
                disabled={!!busy}
                type="button"
                onClick={() => {
                  if (!topic.trim()) setTopic(r.topic);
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
      className="room-seat flex h-full min-w-0 flex-col gap-3 rounded-panel border bg-card p-4"
    >
      <div className="flex items-center gap-3">
        <Portrait seat={seat} />
        <div className="min-w-0">
          <b className="font-display text-xl" style={{color: `color-mix(in srgb, var(--seat-${seat}) 67%, var(--foreground))`}}>{name}</b>
          {role && role !== name && <p className="text-xs text-muted-foreground">{role}</p>}
        </div>
      </div>
      <p className="text-sm leading-relaxed">{stake}</p>
      {children && <div className="mt-auto border-t border-border/60 pt-3">{children}</div>}
    </div>
  );
}
