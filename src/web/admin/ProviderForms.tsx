import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, useErrorText } from "../api";
import { useT } from "../i18n";

export const KEY_LINKS: Record<string, string> = {
  openrouter: "https://openrouter.ai/keys",
  anthropic: "https://console.anthropic.com/settings/keys",
  openai: "https://platform.openai.com/api-keys",
  google: "https://aistudio.google.com/apikey",
};

export function ErrorLine({ text }: { text: string | null }) {
  return text ? <p role="alert" className="text-sm text-destructive">{text}</p> : null;
}

export function KeyLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="hit inline-flex items-center text-sm text-muted-foreground underline underline-offset-4">
      {label}
    </a>
  );
}

/** Key field for OpenRouter, Anthropic, OpenAI and Google. Saving runs a test call on the server. */
export function KeyForm({ providerId, onSaved, label }: { providerId: string; onSaved: () => void; label?: string }) {
  const t = useT();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(null);
    try {
      await api("PUT", `/api/admin/providers/${providerId}`, { apiKey: new FormData(form).get("apiKey") });
      form.reset();
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <Label htmlFor={`key-${providerId}`}>{label ?? t("field.apiKey")}</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id={`key-${providerId}`} name="apiKey" type="password" autoComplete="off" required className="font-mono" />
        <Button type="submit" disabled={busy}>
          {busy ? t("action.testing") : t("action.save")}
        </Button>
      </div>
      <ErrorLine text={error} />
    </form>
  );
}

type Marked = { id: string; on: boolean; local: boolean; inputPrice: string; outputPrice: string; contextWindow: string; maxTokens: string };
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

/** URL + optional key → read /v1/models → mark models → save (with a test call on the first one). */
export function CompatibleForm({ initialUrl, onSaved }: { initialUrl: string; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [baseUrl, setBaseUrl] = useState(initialUrl);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<Marked[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const read = () =>
    run(async () => {
      const res = await api<{ models: string[] }>("POST", "/api/admin/providers/compatible/probe", { baseUrl, apiKey });
      setModels(res.models.map((id) => ({ id, on: true, local: true, inputPrice: "", outputPrice: "", contextWindow: "", maxTokens: "" })));
    });

  const save = () =>
    run(async () => {
      const marked = (models ?? []).filter((m) => m.on);
      await api("PUT", "/api/admin/providers/compatible", {
        baseUrl,
        apiKey,
        models: marked.map((m) => ({
          id: m.id,
          local: m.local,
          inputPrice: num(m.inputPrice),
          outputPrice: num(m.outputPrice),
          contextWindow: num(m.contextWindow),
          maxTokens: num(m.maxTokens),
        })),
      });
      onSaved();
    });

  const update = (id: string, patch: Partial<Marked>) =>
    setModels((ms) => ms && ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="compat-url">{t("field.baseUrl")}</Label>
          <Input id="compat-url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="font-mono" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="compat-key">{t("field.apiKeyOptional")}</Label>
          <Input id="compat-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        </div>
      </div>
      <div>
        <Button type="button" variant="secondary" disabled={busy || !baseUrl} onClick={read}>
          {busy ? t("common.loading") : t("admin.compatible.readModels")}
        </Button>
      </div>

      {models && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">{t("admin.compatible.pick")}</p>
          {models.map((m) => (
            <div key={m.id} className="rounded-xl border p-3">
              <label htmlFor={`compat-model-${m.id}`} className="flex items-center gap-2 font-mono text-xs text-muted-foreground pointer-coarse:min-h-11">
                <Checkbox
                  id={`compat-model-${m.id}`}
                  checked={m.on}
                  onCheckedChange={(v) => update(m.id, { on: v === true })}
                />
                {m.id}
              </label>
              {m.on && (
                <div className="mt-2 grid gap-2 pl-6 text-sm">
                  <label htmlFor={`compat-local-${m.id}`} className="flex items-center gap-2 pointer-coarse:min-h-11">
                    <Checkbox
                      id={`compat-local-${m.id}`}
                      checked={m.local}
                      onCheckedChange={(v) => update(m.id, { local: v === true })}
                    />
                    {t("admin.compatible.local")}
                  </label>
                  {!m.local && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <NumberField label={t("admin.compatible.inputPrice")} value={m.inputPrice} onChange={(v) => update(m.id, { inputPrice: v })} />
                      <NumberField label={t("admin.compatible.outputPrice")} value={m.outputPrice} onChange={(v) => update(m.id, { outputPrice: v })} />
                    </div>
                  )}
                  <details>
                    <summary className="hit w-fit cursor-pointer text-muted-foreground">{t("admin.compatible.advanced")}</summary>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <NumberField label={t("admin.compatible.contextWindow")} value={m.contextWindow} placeholder="32768" onChange={(v) => update(m.id, { contextWindow: v })} />
                      <NumberField label={t("admin.compatible.maxTokens")} value={m.maxTokens} placeholder="4096" onChange={(v) => update(m.id, { maxTokens: v })} />
                    </div>
                  </details>
                </div>
              )}
            </div>
          ))}
          <div>
            <Button type="button" disabled={busy || !models.some((m) => m.on)} onClick={save}>
              {busy ? t("action.testing") : t("action.save")}
            </Button>
          </div>
        </div>
      )}
      <ErrorLine text={error} />
    </div>
  );
}

function NumberField(props: { label: string; value: string; placeholder?: string; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {props.label}
      <Input type="number" min="0" step="any" value={props.value} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}
