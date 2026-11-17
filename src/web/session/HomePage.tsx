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
    api<{ tables: Table[] }>("GET", "/api/tables").then((r) => setTables(r.tables));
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

  if (!tables) return null;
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
    ? t("home.costLimit", { limit })
    : estimate.free
      ? t("home.costFree", { limit })
      : t("home.cost", { cost: money(estimate.usd), limit });
  const modelName = (m: ModelRef) => models.models.find((x) => x.provider === m.provider && x.id === m.model)?.name ?? m.model;
  // One path: the Topic, then the Table and its cost on screen, then "Start Session" (no paid call before you see the Table).
  const tableShown = choice === SUGGEST ? !!draft : !!(saved ?? ready);
  const shownPersonas: { name: string; role: string; stake: string; model?: ModelRef }[] = saved?.personas ?? ready?.personas ?? [];

  return (
    <section className="mx-auto max-w-3xl pb-10">
      <h1 className="mt-8 mb-5 font-display text-5xl font-extrabold leading-none tracking-tighter">
        {before}
        <span className="text-gradient">{t("home.topicWord")}</span>
        {after}
      </h1>
      <div className="rounded-3xl p-0.5 outline-offset-2 outline-ring focus-within:p-[3px] has-[textarea:focus-visible]:outline-2" style={{ background: "var(--gradient)" }}>
        <div className="rounded-panel bg-card px-5 py-4">
          <textarea
            aria-label={t("home.topicWord")}
            rows={3}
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
              <span className="text-muted-foreground">{t("home.table")}</span>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex h-8 max-w-56 items-center gap-1.5 rounded-full border px-3 transition-colors hover:border-foreground/40 data-[state=open]:border-foreground/40">
                  <span className="truncate">{choiceName}</span>
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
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
          </div>
          {choice === SUGGEST && !draft && (
            <p className="mt-2 text-xs text-muted-foreground sm:text-right">{t("home.costSuggest")}</p>
          )}
        </div>
      </div>
      <div className="mt-3">
        <ErrorLine text={error} />
      </div>

      {choice === SUGGEST && draft && (
        <div className="mt-2 grid gap-4">
          <p className="font-mono text-xs text-muted-foreground">{t("home.callCost", { cost: costText(draft.callCost) })}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {draft.personas.map((p, seat) => (
              <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
                <p className="font-mono text-xs text-muted-foreground">
                  {modelName(p.model)}
                  {p.callCost && ` · ${costText(p.callCost)}`}
                </p>
                <div className="-ml-3 flex gap-1">
                  <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => onePersona(seat)}>
                    {busy === `seat-${seat}` ? t("home.swapping") : t("home.swap")}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={!!busy || !!p.savedId} onClick={() => running(`save-${seat}`, () => savePersona(p))}>
                    {p.savedId ? t("home.saved") : t("home.savePersona")}
                  </Button>
                </div>
              </SeatCard>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {draft.personas.length < MAX_PERSONAS && (
              <Button variant="secondary" disabled={!!busy} onClick={() => onePersona()}>
                {busy === "seat-new" ? t("home.adding") : t("home.addPersona")}
              </Button>
            )}
            <Button variant="secondary" disabled={!!busy || !!draft.savedTableId} onClick={saveTable}>
              {draft.savedTableId ? t("home.saved") : t("home.saveTable")}
            </Button>
          </div>
          <TableReview
            request={{ topic, personas: draft.personas }}
            seats={draft.personas.map((p) => p.name)}
            onReviewed={(id) => setSuggestionIds((ids) => [...ids, id])}
            onAccept={acceptReviewed}
          />
          <details>
            <summary className="hit w-fit cursor-pointer rounded-full text-sm text-muted-foreground hover:text-foreground">{t("home.advanced")}</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <ModelSelect id="h-moderator" label={t("table.moderator")} value={draft.moderatorModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, moderatorModel: m }))} />
              <ModelSelect id="h-synthesis" label={t("table.synthesis")} value={draft.synthesisModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, synthesisModel: m }))} />
            </div>
          </details>
        </div>
      )}

      {choice !== SUGGEST && shownPersonas.length > 0 && (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {shownPersonas.map((p, seat) => (
            <SeatCard key={`${seat}-${p.name}`} seat={seat} name={p.name} role={p.role} stake={p.stake}>
              {p.model && <p className="font-mono text-xs text-muted-foreground">{modelName(p.model)}</p>}
            </SeatCard>
          ))}
        </div>
      )}

      {tableShown && (
        <div className="mt-5 grid gap-3">
          {questions && questions.list.length > 0 && (
            <div className="grid gap-3 rounded-panel border bg-card px-5 py-4">
              <div>
                <h2 className="font-display font-bold">{t("home.questions")}</h2>
                <p className="text-sm text-muted-foreground">{t("home.questionsHint")}</p>
              </div>
              {questions.list.map((q, i) => (
                <label key={i} className="grid gap-1.5 text-sm">
                  <span>
                    <b>{q.persona}:</b> {q.text}
                  </span>
                  <Input
                    value={questions.answers[i]}
                    maxLength={1000}
                    placeholder={t("home.answer")}
                    onChange={(e) => {
                      const value = e.target.value;
                      setQuestions((s) => s && { ...s, answers: s.answers.map((a, j) => (j === i ? value : a)) });
                    }}
                  />
                </label>
              ))}
              {questions.cost && <p className="font-mono text-xs text-muted-foreground">{t("home.questionsCost", { cost: costText(questions.cost) })}</p>}
            </div>
          )}
          {unavailable && (
            <div role="alert" className="rounded-2xl border p-4 text-sm">
              <p>{t("home.unavailable", { names: unavailable.join(", ") })}</p>
              <Button variant="secondary" size="sm" className="mt-3" disabled={!!busy} onClick={() => start(true)}>
                {t("home.useDefault")}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 rounded-panel border bg-card px-5 py-3">
            {choice === SUGGEST && draft && (
              <label className="mr-auto flex items-center gap-2 text-sm">
                {t("table.spendingLimit")}
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.spendingLimit}
                  onChange={(e) => edit((d) => ({ ...d, spendingLimit: Number(e.target.value) }))}
                  className="h-8 w-24"
                />
              </label>
            )}
            <span className="font-mono text-xs text-muted-foreground">{costLine}</span>
            {questions && questions.list.length > 0 && (
              <Button variant="ghost" onClick={() => start(false, true)} disabled={!!busy || !topic.trim()}>
                {t("home.skip")}
              </Button>
            )}
            <Button onClick={() => start()} disabled={!!busy || !topic.trim()}>
              {busy === "asking" ? t("home.asking") : busy === "start" ? t("home.starting") : t("home.start")}
            </Button>
          </div>
        </div>
      )}

      {!tableShown && !topic.trim() && (
        <>
          <h2 className="mt-8 mb-3 text-sm text-muted-foreground">{t("home.builtIn")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {builtIn.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setTopic(r.topic);
                  pick(r.id);
                }}
                className="rounded-panel border bg-card p-4 text-left transition-colors hover:border-foreground/40"
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display font-bold">{r.name}</span>
                  <SeatDots count={r.personas.length} />
                </span>
                <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{r.topic}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** A seat at the Table: its color band, Glyph, name, role and Stake. */
export function SeatCard({ seat, name, role, stake, children }: { seat: number; name: string; role: string; stake: string; children?: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="overflow-hidden rounded-panel border bg-card">
      <div className="h-1" style={{ background: `var(--seat-${seat % 6})` }} />
      <div className="grid gap-2 p-4">
        <div className="flex items-center gap-3">
          <Glyph seat={seat} size={30} />
          <div className="min-w-0">
            <b className="font-display">{name}</b>
            <p className="text-xs text-muted-foreground">{role}</p>
          </div>
        </div>
        <p className="text-sm">{stake}</p>
        {children}
      </div>
    </div>
  );
}
