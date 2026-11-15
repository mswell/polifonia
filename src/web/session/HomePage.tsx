import { useEffect, useState } from "react";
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
import { useCostText, useLocale, useT, type Cost } from "../i18n";
import { ModelSelect } from "../library/ModelSelect";
import { TableReview, type ReviewedPersona } from "../library/TableReview";
import { Glyph } from "./SessionPage";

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

/** "What is the Topic?", then a suggested Table assembled on the same screen, or a saved or built-in one (docs/v1.md §10). */
export function HomePage({ models, onStarted }: { models: ModelsInfo; onStarted: (id: string) => void }) {
  const t = useT();
  const costText = useCostText();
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

  useEffect(() => {
    api<{ tables: Table[] }>("GET", "/api/tables").then((r) => setTables(r.tables));
  }, []);

  const edit = (change: (d: Draft) => Draft) => setDraft((d) => d && { ...change(d), savedTableId: undefined });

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
    setSuggestionIds([r.id]); // a new draft: earlier calls (maybe for another Topic) don't join this Session
    const d: Draft = {
      personas: r.personas,
      moderatorModel: models.defaults.intermediate,
      synthesisModel: models.defaults.strong,
      spendingLimit: 1,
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

  async function start(useDefaultForUnavailable = false) {
    setBusy("start");
    setError(null);
    try {
      let d = choice === SUGGEST ? draft : null;
      let ids = suggestionIds;
      if (choice === SUGGEST && !d) {
        // Starting from the Topic alone: the suggestion runs first (docs/v1.md §7, "Quando roda").
        const made = await assemble();
        d = made.draft;
        ids = [made.id];
      }
      const body = d
        ? {
            topic,
            table: { name: t("home.suggestedTable"), personas: d.personas, moderatorModel: d.moderatorModel, synthesisModel: d.synthesisModel, spendingLimit: d.spendingLimit },
            suggestionIds: ids,
          }
        : { topic, tableId: choice, useDefaultForUnavailable };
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
  const choiceName =
    choice === SUGGEST ? t("home.suggest") : (tables.find((tb) => tb.id === choice) ?? builtIn.find((r) => r.id === choice))?.name;
  const pick = (id: string) => {
    setChoice(id);
    setUnavailable(null);
  };

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="mt-8 mb-5 font-display text-5xl font-extrabold leading-none tracking-tighter">
        {before}
        <span className="text-gradient">{t("home.topicWord")}</span>
        {after}
      </h1>
      <div className="rounded-3xl p-0.5" style={{ background: "var(--gradient)" }}>
        <div className="rounded-[22px] bg-card px-5 py-4">
          <textarea
            aria-label={t("home.topicWord")}
            rows={3}
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setUnavailable(null);
            }}
            placeholder={t("home.placeholder")}
            className="w-full resize-none bg-transparent text-xl leading-snug outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("home.table")}</span>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex h-8 max-w-56 items-center gap-1.5 rounded-full border px-3 outline-none transition-colors hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-foreground/40">
                  <span className="truncate">{choiceName}</span>
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-60 rounded-2xl p-1.5">
                  <DropdownMenuRadioGroup value={choice} onValueChange={pick}>
                    <DropdownMenuRadioItem value={SUGGEST} className="rounded-xl">
                      {t("home.suggest")}
                    </DropdownMenuRadioItem>
                    {tables.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground">{t("tables.title")}</DropdownMenuLabel>
                        {tables.map((tb) => (
                          <DropdownMenuRadioItem key={tb.id} value={tb.id} disabled={tb.incomplete} className="rounded-xl">
                            {tb.name}
                          </DropdownMenuRadioItem>
                        ))}
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">{t("tables.builtIn")}</DropdownMenuLabel>
                    {builtIn.map((r) => (
                      <DropdownMenuRadioItem key={r.id} value={r.id} className="rounded-xl">
                        {r.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex gap-2">
              {choice === SUGGEST && (
                <Button variant="secondary" onClick={() => running("assemble", assemble)} disabled={!!busy || !topic.trim()} className="rounded-full">
                  {busy === "assemble" ? t("home.assembling") : t("home.assemble")}
                </Button>
              )}
              <Button onClick={() => start()} disabled={!!busy || !topic.trim()} className="rounded-full">
                {t("home.start")}
              </Button>
            </div>
          </div>
        </div>
      </div>
      {unavailable && (
        <div role="alert" className="mt-4 rounded-2xl border p-4 text-sm">
          <p>{t("home.unavailable", { names: unavailable.join(", ") })}</p>
          <Button variant="secondary" size="sm" className="mt-3 rounded-full" disabled={!!busy} onClick={() => start(true)}>
            {t("home.useDefault")}
          </Button>
        </div>
      )}
      <div className="mt-3">
        <ErrorLine text={error} />
      </div>

      {choice === SUGGEST && draft && (
        <div className="mt-2 grid gap-4">
          <p className="font-mono text-xs text-muted-foreground">{t("home.callCost", { cost: costText(draft.callCost) })}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {draft.personas.map((p, seat) => (
              <div key={`${seat}-${p.name}`} className="overflow-hidden rounded-[22px] border bg-card">
                <div className="h-1" style={{ background: `var(--seat-${seat % 6})` }} />
                <div className="grid gap-2 p-4">
                  <div className="flex items-center gap-3">
                    <Glyph seat={seat} size={30} />
                    <div className="min-w-0">
                      <b className="font-display">{p.name}</b>
                      <p className="text-xs text-muted-foreground">{p.role}</p>
                    </div>
                  </div>
                  <p className="text-sm">{p.stake}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {models.models.find((m) => m.provider === p.model.provider && m.id === p.model.model)?.name ?? p.model.model}
                    {p.callCost && ` · ${costText(p.callCost)}`}
                  </p>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => onePersona(seat)}>
                      {busy === `seat-${seat}` ? "…" : t("home.swap")}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={!!busy || !!p.savedId} onClick={() => running(`save-${seat}`, () => savePersona(p))}>
                      {p.savedId ? t("home.saved") : t("home.savePersona")}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {draft.personas.length < MAX_PERSONAS && (
              <Button variant="secondary" className="rounded-full" disabled={!!busy} onClick={() => onePersona()}>
                {busy === "seat-new" ? "…" : t("home.addPersona")}
              </Button>
            )}
            <Button variant="secondary" className="rounded-full" disabled={!!busy || !!draft.savedTableId} onClick={saveTable}>
              {draft.savedTableId ? t("home.saved") : t("home.saveTable")}
            </Button>
          </div>
          <TableReview
            request={{ topic, personas: draft.personas }}
            seats={draft.personas.map((p) => p.name)}
            onReviewed={(id) => setSuggestionIds((ids) => [...ids, id])}
            onAccept={acceptReviewed}
          />
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_10rem]">
            <ModelSelect id="h-moderator" label={t("table.moderator")} value={draft.moderatorModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, moderatorModel: m }))} />
            <ModelSelect id="h-synthesis" label={t("table.synthesis")} value={draft.synthesisModel} models={models.models} onChange={(m) => edit((d) => ({ ...d, synthesisModel: m }))} />
            <div className="grid content-start gap-1.5">
              <label htmlFor="h-limit" className="text-sm font-medium">
                {t("table.spendingLimit")}
              </label>
              <Input
                id="h-limit"
                type="number"
                min="0.01"
                step="0.01"
                value={draft.spendingLimit}
                onChange={(e) => edit((d) => ({ ...d, spendingLimit: Number(e.target.value) }))}
              />
            </div>
          </div>
        </div>
      )}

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
            aria-pressed={choice === r.id && topic === r.topic}
            className="rounded-[22px] border bg-card p-4 text-left transition-colors hover:border-foreground/40 aria-pressed:border-foreground"
          >
            <span className="font-display font-bold">{r.name}</span>
            <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{r.topic}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
