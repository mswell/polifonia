import { useCallback, useEffect, useState, type FormEvent } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorLine } from "../admin/ProviderForms";
import { api, useErrorText, type ModelRef, type ModelsInfo, type Persona, type Table } from "../api";
import { builtInTables } from "../../server/built-in-tables.ts";
import { useLocale, useMoney, useT } from "../i18n";
import { ModelSelect } from "./ModelSelect";
import { ConfirmDelete } from "./PersonasPage";
import { Portrait } from "../rooms/Scene";
import { TableReview, type ReviewedPersona } from "./TableReview";

const card = "flex min-w-0 flex-col gap-3 rounded-panel border bg-card p-5";

export function TablesPage({ models }: { models: ModelsInfo }) {
  const t = useT();
  const money = useMoney();
  const locale = useLocale();
  const [list, setList] = useState<Table[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState<Table | "new" | null>(null);
  const errorText = useErrorText();
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const load = useCallback(() => {
    setLoadError(false);
    api<{ tables: Table[] }>("GET", "/api/tables")
      .then((r) => setList(r.tables))
      .catch(() => setLoadError(true));
  }, []);
  useEffect(load, [load]);
  /** Accepting a Persona from the Table review; on a built-in Table this makes a copy. */
  const accept = (id: string) => async (p: ReviewedPersona) => {
    await api("POST", `/api/tables/${encodeURIComponent(id)}/personas`, { persona: p, replace: p.replaces });
    load();
  };

  if (loadError && !list) {
    return (
      <div className="mx-auto grid max-w-4xl gap-3 py-8">
        <p role="alert" className="text-sm text-destructive">
          {t("common.loadFailed")}
        </p>
        <div>
          <Button variant="secondary" size="sm" onClick={load}>
            {t("common.retry")}
          </Button>
        </div>
      </div>
    );
  }
  if (!list) {
    return (
      <div className="mx-auto max-w-4xl py-8">
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      </div>
    );
  }
  if (editing)
    return (
      <TableForm
        table={editing === "new" ? null : editing}
        models={models}
        onDone={() => {
          setEditing(null);
          load();
        }}
      />
    );

  return (
    <div className="mx-auto grid max-w-4xl gap-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="room-kicker">{t("room.library")}</p><h1 className="font-display text-3xl font-bold tracking-tight">{t("tables.title")}</h1></div>
        <Button onClick={() => setEditing("new")}>
          {t("tables.new")}
        </Button>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {t("review.read")}: {t("review.paid")}
      </p>
      {list.length === 0 && <p className="text-muted-foreground">{t("tables.empty")}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((tb) => (
          <div key={tb.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold">{tb.name}</h2>
                {tb.description && <p className="text-sm text-muted-foreground">{tb.description}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="sm" aria-label={t("action.editNamed", { name: tb.name })} onClick={() => setEditing(tb)}>
                  {t("action.edit")}
                </Button>
                <Button variant="ghost" size="sm" className="text-destructive" aria-label={t("action.deleteNamed", { name: tb.name })} onClick={() => setDeleting(tb.id)}>
                  {t("action.delete")}
                </Button>
              </div>
            </div>
            <Seats names={tb.personas.map((p) => p.name)} />
            <p className="mt-2 text-xs text-muted-foreground">
              {t("table.personaCount", { count: String(tb.personas.length) })} ·{" "}
              <span className="font-mono text-xs text-muted-foreground">{money(tb.spendingLimit)}</span>
            </p>
            <Warnings table={tb} />
            {!tb.incomplete && <Button asChild variant="outline"><a href={`#table/${tb.id}`}>{t("home.use")}</a></Button>}
            {deleting === tb.id && (
              <ConfirmDelete
                ask={t("tables.deleteAsk", { name: tb.name })}
                confirmLabel={t("tables.deleteConfirm")}
                onCancel={() => setDeleting(null)}
                onConfirm={async () => {
                  await api("DELETE", `/api/tables/${tb.id}`);
                  setDeleting(null);
                  load();
                }}
              />
            )}
            <TableReview request={{ tableId: tb.id }} seats={tb.personas.map((p) => p.name)} onAccept={accept(tb.id)} paidHint={false} />
          </div>
        ))}
      </div>
      <h2 className="mt-6 font-display text-2xl font-bold tracking-tight">{t("tables.builtIn")}</h2>
      <p className="-mt-2 text-sm text-muted-foreground">{t("tables.builtInHint")}</p>
      <ErrorLine text={copyError} />
      <div className="grid gap-3 sm:grid-cols-2">
        {builtInTables(locale).map((r) => (
          <div key={r.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold">{r.name}</h3>
              <Button
                variant="ghost"
                size="sm"
                disabled={copyingId !== null}
                aria-label={t("tables.copyEditNamed", { name: r.name })}
                onClick={async () => {
                  if (copyingId) return;
                  setCopyingId(r.id);
                  setCopyError(null);
                  try {
                    const copy = await api<{ table: Table }>("POST", `/api/built-in-tables/${encodeURIComponent(r.id)}/copy`);
                    load();
                    setEditing(copy.table);
                  } catch (err) {
                    setCopyError(errorText(err));
                  } finally {
                    setCopyingId(null);
                  }
                }}
              >
                {copyingId === r.id ? t("common.loading") : t("tables.copyEdit")}
              </Button>
            </div>
            <Seats names={r.personas.map((p) => p.name)} />
            <p className="mt-2 text-sm text-muted-foreground">{r.topic}</p>
            <Button asChild variant="outline"><a href={`#table/${r.id}`}>{t("home.use")}</a></Button>
            <TableReview
              request={{ tableId: r.id, topic: r.topic }}
              seats={r.personas.map((p) => p.name)}
              onAccept={accept(r.id)}
              hint={t("review.builtInCopy")}
              closeOnAccept
              paidHint={false}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Who sits where: each seat's Glyph and name, in seat order (DESIGN.md, The Cadeira Rule). */
function Seats({ names }: { names: string[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
      {names.map((name, seat) => (
        <li key={seat} className="inline-flex items-center gap-1.5">
          <Portrait seat={seat} />
          {name}
        </li>
      ))}
    </ul>
  );
}

function Warnings({ table }: { table: Pick<Table, "incomplete" | "sameModelWarning"> }) {
  const t = useT();
  return (
    <>
      {table.incomplete && <p className="mt-2 text-sm text-destructive">{t("table.incomplete")}</p>}
      {table.sameModelWarning && (
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {t("table.sameModel")}
        </p>
      )}
    </>
  );
}

function TableForm({ table, models, onDone }: { table: Table | null; models: ModelsInfo; onDone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [library, setLibrary] = useState<Persona[]>([]);
  const [picked, setPicked] = useState<string[]>(table?.personas.map((p) => p.id) ?? []);
  const [moderator, setModerator] = useState<ModelRef | null>(table?.moderatorModel ?? models.defaults.intermediate);
  const [synthesis, setSynthesis] = useState<ModelRef | null>(table?.synthesisModel ?? models.defaults.strong);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ personas: Persona[] }>("GET", "/api/personas")
      .then((r) => setLibrary(r.personas))
      .catch(() => setError(t("common.loadFailed")));
  }, []);

  const seated = picked.map((id) => library.find((p) => p.id === id)).filter((p): p is Persona => !!p);
  const sameModelWarning = seated.length >= 2 && new Set(seated.map((p) => `${p.model.provider}/${p.model.model}`)).size === 1;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const body = {
      name: form.get("name"),
      description: form.get("description"),
      spendingLimit: Number(form.get("spendingLimit")),
      personaIds: picked,
      moderatorModel: moderator,
      synthesisModel: synthesis,
    };
    try {
      await api(table ? "PUT" : "POST", table ? `/api/tables/${table.id}` : "/api/tables", body);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const toggle = (id: string, on: boolean) => setPicked((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-2xl gap-4 py-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">{table ? t("tables.edit") : t("tables.new")}</h1>
      <div className="grid gap-1.5">
        <Label htmlFor="t-name">{t("table.name")}</Label>
        <Input id="t-name" name="name" required defaultValue={table?.name ?? ""} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-description">{t("table.description")}</Label>
        <Input id="t-description" name="description" defaultValue={table?.description ?? ""} />
      </div>
      <fieldset className="grid gap-2 rounded-panel border p-4">
        <legend className="px-1 text-sm font-medium">{t("table.personas")}</legend>
        {library.length < 2 && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {t("table.needPersonas")}
            <Button type="button" variant="secondary" size="sm" onClick={() => (location.hash = "#personas")}>
              {t("table.goPersonas")}
            </Button>
          </div>
        )}
        {library.map((p) => (
          <label key={p.id} htmlFor={`table-persona-${p.id}`} className="flex min-h-8 items-center gap-2 text-sm pointer-coarse:min-h-11">
            <Checkbox
              id={`table-persona-${p.id}`}
              checked={picked.includes(p.id)}
              disabled={!picked.includes(p.id) && picked.length >= 6}
              onCheckedChange={(v) => toggle(p.id, v === true)}
            />
            <span className="font-medium">{p.name}</span>
            <span className="text-muted-foreground">{p.role}</span>
            {!p.modelAvailable && <span className="text-destructive">{t("model.unavailable")}</span>}
          </label>
        ))}
        <Warnings table={{ incomplete: false, sameModelWarning }} />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <ModelSelect id="t-moderator" label={t("table.moderator")} value={moderator} models={models.models} onChange={setModerator} />
        <ModelSelect id="t-synthesis" label={t("table.synthesis")} value={synthesis} models={models.models} onChange={setSynthesis} />
      </div>
      <div className="grid max-w-48 gap-1.5">
        <Label htmlFor="t-limit">{t("table.spendingLimit")}</Label>
        <Input id="t-limit" name="spendingLimit" type="number" min="0.01" step="0.01" required defaultValue={table?.spendingLimit ?? models.spendingLimit} />
      </div>
      <ErrorLine text={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? t("common.loading") : table ? t("action.saveChanges") : t("action.create")}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onDone}>
          {t("action.cancel")}
        </Button>
      </div>
    </form>
  );
}
