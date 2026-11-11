import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorLine } from "../admin/ProviderForms";
import { builtInTables } from "../../server/built-in-tables.ts";
import { api, useErrorText, type Table } from "../api";
import { useLocale, useT } from "../i18n";

/** "What is the Topic?" with a saved or built-in Table, then start (docs/v1.md §10). Topic-first suggestion comes with #39. */
export function HomePage({ onStarted }: { onStarted: (id: string) => void }) {
  const t = useT();
  const builtIn = builtInTables(useLocale());
  const errorText = useErrorText();
  const [tables, setTables] = useState<Table[] | null>(null);
  const [tableId, setTableId] = useState("");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[] | null>(null); // Persona names, or the Moderator / Synthesis

  useEffect(() => {
    api<{ tables: Table[] }>("GET", "/api/tables").then((r) => {
      setTables(r.tables);
      setTableId(r.tables.find((x) => !x.incomplete)?.id ?? builtIn[0].id);
    });
  }, []);

  async function start(useDefaultForUnavailable = false) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ session: { id: string } }>("POST", "/api/sessions", { tableId, topic, useDefaultForUnavailable });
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
      setBusy(false);
    }
  }

  if (!tables) return null;
  const [before, after] = t("home.title", { topic: "\u0000" }).split("\u0000");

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
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("home.table")}</span>
              <select
                value={tableId}
                onChange={(e) => {
                  setTableId(e.target.value);
                  setUnavailable(null);
                }}
                className="h-8 max-w-56 rounded-full border bg-transparent px-3"
              >
                {tables.length > 0 && (
                  <optgroup label={t("tables.title")}>
                    {tables.map((tb) => (
                      <option key={tb.id} value={tb.id} disabled={tb.incomplete}>
                        {tb.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={t("tables.builtIn")}>
                  {builtIn.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <Button onClick={() => start()} disabled={busy || !topic.trim() || !tableId} className="rounded-full">
              {t("home.start")}
            </Button>
          </div>
        </div>
      </div>
      {unavailable && (
        <div role="alert" className="mt-4 rounded-2xl border p-4 text-sm">
          <p>{t("home.unavailable", { names: unavailable.join(", ") })}</p>
          <Button variant="secondary" size="sm" className="mt-3 rounded-full" disabled={busy} onClick={() => start(true)}>
            {t("home.useDefault")}
          </Button>
        </div>
      )}
      <div className="mt-3">
        <ErrorLine text={error} />
      </div>
      <h2 className="mt-8 mb-3 text-sm text-muted-foreground">{t("home.builtIn")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {builtIn.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              setTopic(r.topic);
              setTableId(r.id);
              setUnavailable(null);
            }}
            aria-pressed={tableId === r.id && topic === r.topic}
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
