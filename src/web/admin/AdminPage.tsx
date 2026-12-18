import { ChevronDown, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ChatgptProvider, localInstall } from "../Chatgpt";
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

const TABS = ["providers", "models", "accounts"] as const;
type TabId = (typeof TABS)[number];

export function AdminPage({ onChange, me }: { onChange: () => void; me: string }) {
  const t = useT();
  const providerName = useProviderName();
  const [providers, setProviders] = useState<ProvidersInfo | null>(null);
  const [models, setModels] = useState<ModelsInfo | null>(null);
  const [planConnected, setPlanConnected] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [tab, setTab] = useState<TabId>("providers");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const reload = useCallback(() => {
    setLoadError(false);
    Promise.all([
      api<ProvidersInfo>("GET", "/api/admin/providers"),
      api<ModelsInfo>("GET", "/api/admin/models"),
    ])
      .then(([p, m]) => {
        setProviders(p);
        setModels(m);
      })
      .catch(() => setLoadError(true));
    onChange();
  }, [onChange]);
  useEffect(reload, [reload]);

  if (loadError && (!providers || !models)) {
    return (
      <div className="mx-auto grid max-w-4xl gap-3 py-8">
        <p role="alert" className="text-sm text-destructive">
          {t("common.loadFailed")}
        </p>
        <div>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      </div>
    );
  }
  if (!providers || !models) {
    return (
      <div className="mx-auto max-w-4xl py-8">
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      </div>
    );
  }
  const connected = providers.providers.filter((p) => p.status === "saved" || p.status === "env");
  const orderedProviders = [
    ...connected,
    ...providers.providers.filter((p) => p.status !== "saved" && p.status !== "env"),
  ];
  const tabCls = (active: boolean) =>
    `hit rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
    }`;

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: TabId) {
    const idx = TABS.indexOf(current);
    let next: TabId | null = null;
    if (e.key === "ArrowRight") next = TABS[(idx + 1) % TABS.length];
    else if (e.key === "ArrowLeft") next = TABS[(idx - 1 + TABS.length) % TABS.length];
    else if (e.key === "Home") next = TABS[0];
    else if (e.key === "End") next = TABS[TABS.length - 1];
    if (!next) return;
    e.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  }

  const tabLabels: Record<TabId, string> = {
    providers: `${t("admin.providers")} (${connected.length + Number(planConnected)})`,
    models: t("admin.defaults"),
    accounts: t("admin.accounts"),
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t("admin.title")}</h1>
        <div role="tablist" aria-label={t("admin.title")} className="flex flex-wrap gap-1 rounded-full border bg-card p-1">
          {TABS.map((id) => (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              id={`admin-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`admin-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => onTabKeyDown(e, id)}
              className={tabCls(tab === id)}
            >
              {tabLabels[id]}
            </button>
          ))}
        </div>
      </div>

      {providers.keysUnreadable && (
        <p role="alert" className="rounded-panel border border-destructive/50 bg-destructive/10 p-4 text-sm">
          {t("admin.keysUnreadable")}
        </p>
      )}

      {tab === "accounts" && (
        <div id="admin-panel-accounts" role="tabpanel" aria-labelledby="admin-tab-accounts">
          <Accounts me={me} />
        </div>
      )}

      {tab === "providers" && (
        <div id="admin-panel-providers" role="tabpanel" aria-labelledby="admin-tab-providers">
          <section className="grid gap-3">
            {localInstall && <ChatgptProvider onChange={onChange} onConnected={setPlanConnected} />}
            {orderedProviders.map((p) => (
              <div key={p.id} role="group" aria-label={providerName(p)} className={card}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-lg font-bold">{providerName(p)}</h2>
                  <span className="text-xs text-muted-foreground">{t(`admin.status.${p.status}` as MessageKey)}</span>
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
        </div>
      )}

      {tab === "models" && (
        <div id="admin-panel-models" role="tabpanel" aria-labelledby="admin-tab-models" className="grid gap-6">
          {models.models.length > 0 && <Defaults info={models} onSaved={reload} />}
          <EnabledModels info={models} providers={connected} onChange={reload} />
        </div>
      )}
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
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [provider, setProvider] = useState(providers[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<CatalogModel[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const [searchNonce, setSearchNonce] = useState(0);

  useEffect(() => {
    if (!provider) return;
    let cancelled = false;
    setCatalogError(false);
    setCatalogLoading(true);
    const timer = setTimeout(() => {
      api<{ models: CatalogModel[] }>("GET", `/api/admin/catalog/${provider}?q=${encodeURIComponent(q)}`)
        .then((r) => {
          if (!cancelled) setFound(r.models);
        })
        .catch(() => {
          if (!cancelled) setCatalogError(true);
        })
        .finally(() => {
          if (!cancelled) setCatalogLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [provider, q, info, searchNonce]);

  async function toggle(ref: { provider: string; id: string }, enabled: boolean) {
    if (busyKey) return;
    setBusyKey(refKey(ref));
    setError(null);
    try {
      await api("POST", "/api/admin/models", { provider: ref.provider, model: ref.id, enabled });
      onChange();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyKey(null);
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
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={busyKey !== null}
              aria-label={t("action.removeNamed", { name: m.name })}
              onClick={() => toggle(m, false)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
      </div>
      {providers.length > 0 && (
        <div className={`${card} grid gap-3`}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`${t("admin.providers")}: ${providerName(providers.find((p) => p.id === provider) ?? providers[0])}`}
                className="hit flex h-9 shrink-0 items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-sm focus-visible:border-ring data-[state=open]:border-ring dark:bg-secondary/30"
              >
                {providerName(providers.find((p) => p.id === provider) ?? providers[0])}
                <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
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
          {catalogLoading && (
            <p role="status" className="text-xs text-muted-foreground">
              {t("common.loading")}
            </p>
          )}
          {catalogError && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-destructive">
                {t("common.loadFailed")}
              </p>
              <Button variant="secondary" size="sm" onClick={() => setSearchNonce((n) => n + 1)}>
                {t("common.retry")}
              </Button>
            </div>
          )}
          {!catalogError &&
            found
              .filter((m) => !m.enabled)
              .map((m) => (
                <div key={refKey(m)} className="flex items-center justify-between gap-3">
                  <ModelLine m={m} />
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyKey !== null}
                    aria-label={`${t("action.add")} ${m.name}`}
                    onClick={() => toggle(m, true)}
                  >
                    {busyKey === refKey(m) ? t("common.loading") : t("action.add")}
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function saveLimit(value: string) {
    const usd = Number(value);
    if (usd === info.spendingLimit || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api("PUT", "/api/admin/spending-limit", { spendingLimit: usd });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  async function change(tier: "strong" | "intermediate", ref: ModelRef) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api("PUT", "/api/admin/defaults", { ...info.defaults, [tier]: ref });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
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
            disabled={busy}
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
