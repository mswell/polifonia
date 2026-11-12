import { X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, COMPATIBLE, useErrorText, type CatalogModel, type EnabledModel, type ModelsInfo, type ProvidersInfo } from "../api";
import { useMoney, useT } from "../i18n";
import type { MessageKey } from "../translations";
import { Accounts } from "./Accounts";
import { EstimateText } from "./FirstConnect";
import { CompatibleForm, ErrorLine, KEY_LINKS, KeyForm, KeyLink } from "./ProviderForms";

const card = "rounded-[22px] border bg-card p-5";
const refKey = (r: { provider: string; model?: string; id?: string }) => `${r.provider}\u0000${r.model ?? r.id}`;

/** Providers, models and defaults (docs/v1.md §4). Keys are write-only: the page never sees them. */
function useProviderName() {
  const t = useT();
  return (p: { id: string; name: string }) => (p.id === COMPATIBLE ? t("admin.compatible.name") : p.name);
}

export function AdminPage({ onChange, me }: { onChange: () => void; me: string }) {
  const t = useT();
  const providerName = useProviderName();
  const [providers, setProviders] = useState<ProvidersInfo | null>(null);
  const [models, setModels] = useState<ModelsInfo | null>(null);

  const reload = useCallback(() => {
    api<ProvidersInfo>("GET", "/api/admin/providers").then(setProviders);
    api<ModelsInfo>("GET", "/api/models").then(setModels);
    onChange();
  }, [onChange]);
  useEffect(reload, [reload]);

  if (!providers || !models) return null;
  const connected = providers.providers.filter((p) => p.status === "saved" || p.status === "env");

  return (
    <div className="mx-auto grid max-w-3xl gap-6 py-6">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">{t("admin.title")}</h1>
      <Accounts me={me} />
      {providers.keysUnreadable && (
        <p role="alert" className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm">
          {t("admin.keysUnreadable")}
        </p>
      )}

      <section className="grid gap-3">
        <h2 className="font-display text-2xl font-bold">{t("admin.providers")}</h2>
        {providers.providers.map((p) => (
          <div key={p.id} className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-lg font-bold">{providerName(p)}</h3>
              <span className="text-sm text-muted-foreground">{t(`admin.status.${p.status}` as MessageKey)}</span>
            </div>
            {p.envOnly ? (
              p.status !== "env" && <p className="mt-1 text-sm text-muted-foreground">{t("admin.envOnly")}</p>
            ) : p.status === "env" ? null : p.id === COMPATIBLE ? (
              <div className="mt-3">
                <CompatibleForm initialUrl={providers.compatibleBaseUrl ?? ""} onSaved={reload} />
              </div>
            ) : (
              <div className="mt-3 grid gap-2">
                <KeyForm providerId={p.id} onSaved={reload} label={p.status === "none" ? undefined : t("admin.replaceKey")} />
                {KEY_LINKS[p.id] && <KeyLink href={KEY_LINKS[p.id]} label={t("connect.whereKey")} />}
              </div>
            )}
          </div>
        ))}
      </section>

      {models.models.length > 0 && <Defaults info={models} onSaved={reload} />}
      <EnabledModels info={models} providers={connected} onChange={reload} />
    </div>
  );
}

function ModelLine({ m }: { m: EnabledModel | CatalogModel }) {
  const t = useT();
  const money = useMoney();
  return (
    <span className="min-w-0">
      <span className="block truncate">{m.name}</span>
      <span className="block truncate font-mono text-xs text-muted-foreground">
        {m.provider} · {m.local ? t("model.local") : m.costUnknown ? t("model.costUnknown") : `${money(m.inputPrice)} / ${money(m.outputPrice)}`}
      </span>
    </span>
  );
}

function EnabledModels({ info, providers, onChange }: { info: ModelsInfo; providers: ProvidersInfo["providers"]; onChange: () => void }) {
  const t = useT();
  const providerName = useProviderName();
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState(providers[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<CatalogModel[]>([]);

  useEffect(() => {
    if (!provider) return;
    const timer = setTimeout(() => {
      api<{ models: CatalogModel[] }>("GET", `/api/admin/catalog/${provider}?q=${encodeURIComponent(q)}`).then((r) => setFound(r.models));
    }, 200);
    return () => clearTimeout(timer);
  }, [provider, q, info]);

  async function toggle(ref: { provider: string; id: string }, enabled: boolean) {
    setError(null);
    try {
      await api("POST", "/api/admin/models", { provider: ref.provider, model: ref.id, enabled });
      onChange();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl font-bold">{t("admin.models")}</h2>
      <ErrorLine text={error} />
      <div className={`${card} grid gap-1`}>
        {info.models.map((m) => (
          <div key={refKey(m)} className="flex items-center justify-between gap-3 py-1">
            <ModelLine m={m} />
            <Button variant="ghost" size="icon-sm" aria-label={t("action.remove")} onClick={() => toggle(m, false)}>
              <X />
            </Button>
          </div>
        ))}
      </div>
      {providers.length > 0 && (
        <div className={`${card} grid gap-3`}>
          <div className="flex gap-2">
            <select value={provider} onChange={(e) => setProvider(e.target.value)} className="rounded-md border bg-transparent px-2 text-sm">
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {providerName(p)}
                </option>
              ))}
            </select>
            <Input placeholder={t("admin.models.search")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {found
            .filter((m) => !m.enabled)
            .map((m) => (
              <div key={refKey(m)} className="flex items-center justify-between gap-3">
                <ModelLine m={m} />
                <Button variant="secondary" size="sm" className="rounded-full" onClick={() => toggle(m, true)}>
                  {t("action.add")}
                </Button>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}

function Defaults({ info, onSaved }: { info: ModelsInfo; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const toRef = (key: string) => {
    const [provider, model] = key.split("\u0000");
    return { provider, model };
  };

  async function change(tier: "strong" | "intermediate", key: string) {
    setError(null);
    try {
      await api("PUT", "/api/admin/defaults", { ...info.defaults, [tier]: toRef(key) });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl font-bold">{t("admin.defaults")}</h2>
      <div className={`${card} grid gap-3`}>
        {(["strong", "intermediate"] as const).map((tier) => (
          <label key={tier} className="grid gap-1 text-sm">
            <span className="text-muted-foreground">{t(`admin.defaults.${tier}`)}</span>
            <select
              value={info.defaults[tier] ? refKey(info.defaults[tier]) : ""}
              onChange={(e) => change(tier, e.target.value)}
              className="h-9 rounded-md border bg-transparent px-2"
            >
              {info.models.map((m) => (
                <option key={refKey(m)} value={refKey(m)}>
                  {m.name} · {m.provider}
                </option>
              ))}
            </select>
          </label>
        ))}
        {info.estimate && (
          <p className="text-sm text-muted-foreground">
            <EstimateText estimate={info.estimate} />
          </p>
        )}
        <ErrorLine text={error} />
      </div>
    </section>
  );
}
