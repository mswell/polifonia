import { ChevronDown, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { api, COMPATIBLE, useErrorText, type CatalogModel, type EnabledModel, type ModelRef, type ModelsInfo, type ProvidersInfo } from "../api";
import { useMoney, useT } from "../i18n";
import { ModelSelect } from "../library/ModelSelect";
import type { MessageKey } from "../translations";
import { Accounts } from "./Accounts";
import { EstimateText } from "./FirstConnect";
import { CompatibleForm, ErrorLine, KEY_LINKS, KeyForm, KeyLink } from "./ProviderForms";

const card = "rounded-panel border bg-card p-5";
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
          <div key={p.id} role="group" aria-label={providerName(p)} className={card}>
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
    <span className="min-w-0 flex-1 contain-inline-size">{/* long names truncate instead of widening the page on phones */}
      <span className="block truncate">{m.name}</span>
      <span className="block truncate font-mono text-xs text-muted-foreground">
        {m.provider} · {m.local ? t("model.local") : m.costUnknown ? t("model.costUnknown") : t("admin.pricePerM", { input: money(m.inputPrice), output: money(m.outputPrice) })}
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
            <Button variant="ghost" size="icon-sm" aria-label={t("action.removeNamed", { name: m.name })} onClick={() => toggle(m, false)}>
              <X />
            </Button>
          </div>
        ))}
      </div>
      {providers.length > 0 && (
        <div className={`${card} grid gap-3`}>
          <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-sm focus-visible:border-ring data-[state=open]:border-ring dark:bg-secondary/30">
                {providerName(providers.find((p) => p.id === provider) ?? providers[0])}
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup value={provider} onValueChange={setProvider}>
                  {providers.map((p) => (
                    <DropdownMenuRadioItem key={p.id} value={p.id}>
                      {providerName(p)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Input type="search" aria-label={t("admin.models.search")} placeholder={t("admin.models.search")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {found
            .filter((m) => !m.enabled)
            .map((m) => (
              <div key={refKey(m)} className="flex items-center justify-between gap-3">
                <ModelLine m={m} />
                <Button variant="secondary" size="sm" onClick={() => toggle(m, true)}>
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
  async function saveLimit(value: string) {
    const usd = Number(value);
    if (usd === info.spendingLimit) return;
    setError(null);
    try {
      await api("PUT", "/api/admin/spending-limit", { spendingLimit: usd });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  }
  async function change(tier: "strong" | "intermediate", ref: ModelRef) {
    setError(null);
    try {
      await api("PUT", "/api/admin/defaults", { ...info.defaults, [tier]: ref });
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
          <ModelSelect
            key={tier}
            id={`default-${tier}`}
            label={t(`admin.defaults.${tier}`)}
            value={info.defaults[tier]}
            models={info.models}
            onChange={(r) => change(tier, r)}
          />
        ))}
        {info.estimate && (
          <p className="text-sm text-muted-foreground">
            <EstimateText estimate={info.estimate} />
          </p>
        )}
        <div className="grid gap-1.5 border-t pt-3">
          <label htmlFor="default-limit" className="text-sm font-medium">
            {t("admin.defaults.spendingLimit")}
          </label>
          <Input
            id="default-limit"
            type="number"
            min="0.01"
            step="0.01"
            className="max-w-32"
            key={info.spendingLimit}
            defaultValue={info.spendingLimit}
            onBlur={(e) => saveLimit(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-describedby="default-limit-hint"
          />
          <p id="default-limit-hint" className="text-xs text-muted-foreground">
            {t("admin.defaults.spendingLimitHint")}
          </p>
        </div>
        <ErrorLine text={error} />
      </div>
    </section>
  );
}
