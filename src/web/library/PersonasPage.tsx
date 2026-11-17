import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorLine } from "../admin/ProviderForms";
import { api, useErrorText, type ModelRef, type ModelsInfo, type Persona } from "../api";
import { useCostText, useT, type Cost } from "../i18n";
import { ModelSelect } from "./ModelSelect";

const card = "rounded-panel border bg-card p-5";
const area = "min-h-16 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base md:text-sm placeholder:text-muted-foreground focus-visible:border-ring dark:bg-secondary/30";

/** A Persona card before it is saved: what the form shows. */
type Card = Omit<Persona, "id" | "modelAvailable">;
type Described = { card: Card; cost: Cost };
/** What a refine sends: the model is left out while none is picked. */
type Draft = Omit<Card, "model"> & { model?: ModelRef };

export function PersonasPage({ models }: { models: ModelsInfo }) {
  const t = useT();
  const [list, setList] = useState<Persona[] | null>(null);
  const [editing, setEditing] = useState<Persona | Described | "new" | null>(null);
  const [deleting, setDeleting] = useState<{ persona: Persona; tables: { name: string }[] } | null>(null);
  const load = useCallback(() => {
    api<{ personas: Persona[] }>("GET", "/api/personas").then((r) => setList(r.personas));
  }, []);
  useEffect(load, [load]);

  if (!list) return null;
  if (editing)
    return (
      <PersonaForm
        persona={editing === "new" || "card" in editing ? null : editing}
        described={typeof editing === "object" && "card" in editing ? editing : null}
        models={models}
        onDone={() => {
          setEditing(null);
          load();
        }}
      />
    );

  async function askDelete(persona: Persona) {
    const r = await api<{ tables: { name: string }[] }>("GET", `/api/personas/${persona.id}/tables`);
    setDeleting({ persona, tables: r.tables });
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{t("personas.title")}</h1>
        <Button onClick={() => setEditing("new")}>
          {t("personas.new")}
        </Button>
      </div>
      <div className={card}>
        <Describe refining={false} current={() => undefined} onCard={(d) => setEditing(d)} />
      </div>
      {list.length === 0 && <p className="text-muted-foreground">{t("personas.empty")}</p>}
      {list.map((p) => (
        <div key={p.id} className={card}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold">{p.name}</h2>
              <p className="text-sm text-muted-foreground">{p.role}</p>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" aria-label={t("action.editNamed", { name: p.name })} onClick={() => setEditing(p)}>
                {t("action.edit")}
              </Button>
              <Button variant="ghost" size="sm" aria-label={t("action.deleteNamed", { name: p.name })} onClick={() => askDelete(p)}>
                {t("action.delete")}
              </Button>
            </div>
          </div>
          <p className="mt-2 text-sm">{p.stake}</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {models.models.find((m) => m.provider === p.model.provider && m.id === p.model.model)?.name ?? p.model.model}
            {!p.modelAvailable && <span className="ml-2 text-destructive">{t("model.unavailable")}</span>}
          </p>
          {deleting?.persona.id === p.id && (
            <ConfirmDelete
              ask={t("persona.deleteAsk", { name: p.name })}
              detail={
                deleting.tables.length ? (
                  <>
                    <p className="mt-1 text-muted-foreground">{t("persona.deleteTables")}</p>
                    <ul className="mt-1 list-disc pl-5">
                      {deleting.tables.map((tb) => (
                        <li key={tb.name}>{tb.name}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="mt-1 text-muted-foreground">{t("persona.deleteNoTables")}</p>
                )
              }
              onCancel={() => setDeleting(null)}
              onConfirm={async () => {
                await api("DELETE", `/api/personas/${p.id}`);
                setDeleting(null);
                load();
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** Inline "Delete X?": focus lands on Cancel, Escape cancels. */
export function ConfirmDelete(props: { ask: string; detail?: ReactNode; onCancel: () => void; onConfirm: () => Promise<void> | void }) {
  const t = useT();
  const id = useId();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await props.onConfirm();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return (
    <div
      role="alertdialog"
      aria-labelledby={id}
      onKeyDown={(e) => e.key === "Escape" && props.onCancel()}
      className="mt-3 rounded-xl border border-destructive/50 p-3 text-sm"
    >
      <p id={id} className="font-medium">
        {props.ask}
      </p>
      {props.detail}
      <div className="mt-2">
        <ErrorLine text={error} />
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="destructive" size="sm" disabled={busy} onClick={confirm}>
          {t("action.delete")}
        </Button>
        <Button variant="ghost" size="sm" autoFocus onClick={props.onCancel}>
          {t("action.cancel")}
        </Button>
      </div>
    </div>
  );
}

/**
 * "Describe a Persona in a sentence" (docs/v1.md §7): one call on the strong default. With a current card,
 * the sentence refines it and the server keeps what the sentence doesn't touch.
 */
function Describe(props: { refining: boolean; current: () => Draft | undefined; onCard: (d: Described) => void; cost?: Cost }) {
  const { refining, current, onCard } = props;
  const t = useT();
  const errorText = useErrorText();
  const costText = useCostText();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cost, setCost] = useState<Cost | undefined>(props.cost);

  async function go() {
    const persona = current();
    if (refining && !persona) return; // a required field was cleared: the form says which
    setBusy(true);
    setError(null);
    try {
      const r = await api<Cost & { persona: Card }>("POST", "/api/suggestions/describe", { text, persona });
      setCost(r);
      setText("");
      onCard({ card: r.persona, cost: r });
    } catch (err) {
      const c = err as Partial<Cost>;
      if (typeof c.cost === "number") setCost(c as Cost);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // A <div>, not a <form>: it also sits inside the Persona form.
  return (
    <div className="grid gap-2">
      <Label htmlFor="describe">{refining ? t("describe.refineLabel") : t("describe.label")}</Label>
      <div className="flex gap-2">
        <Input
          id="describe"
          value={text}
          maxLength={2000}
          placeholder={refining ? "" : t("describe.placeholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // never submit the Persona form around it
            if (text.trim() && !busy) go();
          }}
        />
        <Button type="button" variant="secondary" disabled={busy || !text.trim()} onClick={go}>
          {busy ? t("describe.writing") : refining ? t("describe.refine") : t("describe.create")}
        </Button>
      </div>
      <ErrorLine text={error} />
      {cost ? (
        <p className="font-mono text-xs text-muted-foreground">{t("describe.cost", { cost: costText(cost) })}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{t("review.paid")}</p>
      )}
    </div>
  );
}

function PersonaForm({ persona, described, models, onDone }: { persona: Persona | null; described: Described | null; models: ModelsInfo; onDone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  // Every version of the card, for "Undo"; the fields remount on each (`rev`) so hand edits start from it.
  const [history, setHistory] = useState<Card[]>(described ? [described.card] : persona ? [persona] : []);
  const [rev, setRev] = useState(0);
  const shown = history.at(-1);
  const [model, setModel] = useState<ModelRef | null>(shown?.model ?? models.defaults.strong);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  /** The card as the form has it now, hand edits included; undefined while a required field is empty. */
  function current(): Draft | undefined {
    if (!form.current) return undefined;
    const f = Object.fromEntries(new FormData(form.current)) as Record<string, string>;
    if (!f.name?.trim() || !f.role?.trim() || !f.stake?.trim()) {
      if (history.length) form.current.reportValidity();
      return undefined;
    }
    return { name: f.name, role: f.role, stake: f.stake, values: f.values || null, distrusts: f.distrusts || null, tone: f.tone || null, ...(model ? { model } : {}) };
  }

  function show(next: Card[]) {
    setHistory(next);
    setModel(next.at(-1)?.model ?? models.defaults.strong);
    setRev((r) => r + 1);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), model };
    try {
      await api(persona ? "PUT" : "POST", persona ? `/api/personas/${persona.id}` : "/api/personas", body);
      onDone();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const text = (name: keyof Persona, label: string, multiline = false, required = false) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`p-${name}`}>{label}</Label>
      {multiline ? (
        <textarea id={`p-${name}`} name={name} required={required} defaultValue={(shown?.[name as keyof Card] as string) ?? ""} className={area} />
      ) : (
        <Input id={`p-${name}`} name={name} required={required} defaultValue={(shown?.[name as keyof Card] as string) ?? ""} />
      )}
    </div>
  );

  return (
    <form ref={form} onSubmit={submit} className="mx-auto grid max-w-2xl gap-4 py-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{persona ? t("personas.edit") : t("personas.new")}</h1>
      <div className="grid gap-2 rounded-2xl border p-4">
        <Describe
          refining={history.length > 0}
          current={current}
          cost={described?.cost}
          onCard={(d) => {
            const before = current();
            // The version being refined keeps its hand edits, so "Undo" returns to exactly that.
            show([...(before ? [...history.slice(0, -1), { ...before, model: before.model ?? d.card.model }] : history), d.card]);
          }}
        />
        {/* A saved Persona's first version is where it started: nothing before it to undo to. */}
        {history.length > (persona ? 1 : 0) && (
          <div>
            <Button type="button" variant="ghost" size="sm" onClick={() => show(history.slice(0, -1))}>
              {t("describe.undo")}
            </Button>
          </div>
        )}
      </div>
      <div key={rev} className="grid gap-4">
        {text("name", t("persona.name"), false, true)}
        {text("role", t("persona.role"), false, true)}
        {text("stake", t("persona.stake"), true, true)}
        <ModelSelect id="p-model" label={t("model.pick")} value={model} models={models.models} onChange={setModel} />
        <fieldset className="grid gap-4 rounded-2xl border p-4">
          <legend className="px-1 text-sm text-muted-foreground">{t("persona.optional")}</legend>
          {text("values", t("persona.values"), true)}
          {text("distrusts", t("persona.distrusts"), true)}
          {text("tone", t("persona.tone"))}
        </fieldset>
      </div>
      <ErrorLine text={error} />
      <div className="flex gap-2">
        <Button type="submit">
          {persona ? t("action.saveChanges") : t("action.create")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("action.cancel")}
        </Button>
      </div>
    </form>
  );
}
