import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorLine } from "../admin/ProviderForms";
import { api, useErrorText, type ModelRef, type ModelsInfo, type Persona } from "../api";
import { useT } from "../i18n";
import { ModelSelect } from "./ModelSelect";

const card = "rounded-[22px] border bg-card p-5";
const area = "min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-sm";

export function PersonasPage({ models }: { models: ModelsInfo }) {
  const t = useT();
  const [list, setList] = useState<Persona[] | null>(null);
  const [editing, setEditing] = useState<Persona | "new" | null>(null);
  const [deleting, setDeleting] = useState<{ persona: Persona; tables: { name: string }[] } | null>(null);
  const load = useCallback(() => {
    api<{ personas: Persona[] }>("GET", "/api/personas").then((r) => setList(r.personas));
  }, []);
  useEffect(load, [load]);

  if (!list) return null;
  if (editing)
    return (
      <PersonaForm
        persona={editing === "new" ? null : editing}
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
        <Button onClick={() => setEditing("new")} className="rounded-full">
          {t("personas.new")}
        </Button>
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
              <Button variant="ghost" size="sm" onClick={() => setEditing(p)}>
                {t("action.edit")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => askDelete(p)}>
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
              name={p.name}
              tables={deleting.tables}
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

function ConfirmDelete(props: { name: string; tables: { name: string }[]; onCancel: () => void; onConfirm: () => void }) {
  const t = useT();
  return (
    <div role="alertdialog" className="mt-3 rounded-xl border border-destructive/50 p-3 text-sm">
      <p className="font-medium">{t("persona.deleteAsk", { name: props.name })}</p>
      {props.tables.length ? (
        <>
          <p className="mt-1 text-muted-foreground">{t("persona.deleteTables")}</p>
          <ul className="mt-1 list-disc pl-5">
            {props.tables.map((tb) => (
              <li key={tb.name}>{tb.name}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">{t("persona.deleteNoTables")}</p>
      )}
      <div className="mt-3 flex gap-2">
        <Button variant="destructive" size="sm" onClick={props.onConfirm}>
          {t("action.delete")}
        </Button>
        <Button variant="ghost" size="sm" onClick={props.onCancel}>
          {t("action.cancel")}
        </Button>
      </div>
    </div>
  );
}

function PersonaForm({ persona, models, onDone }: { persona: Persona | null; models: ModelsInfo; onDone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [model, setModel] = useState<ModelRef | null>(persona?.model ?? models.defaults.strong);
  const [error, setError] = useState<string | null>(null);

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
        <textarea id={`p-${name}`} name={name} required={required} defaultValue={(persona?.[name] as string) ?? ""} className={area} />
      ) : (
        <Input id={`p-${name}`} name={name} required={required} defaultValue={(persona?.[name] as string) ?? ""} />
      )}
    </div>
  );

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-2xl gap-4 py-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{persona ? t("personas.edit") : t("personas.new")}</h1>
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
      <ErrorLine text={error} />
      <div className="flex gap-2">
        <Button type="submit" className="rounded-full">
          {persona ? t("action.saveChanges") : t("action.create")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("action.cancel")}
        </Button>
      </div>
    </form>
  );
}
