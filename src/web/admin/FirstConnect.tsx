import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, type ModelsInfo } from "../api";
import { useMoney, useT } from "../i18n";
import { CompatibleForm, KEY_LINKS, KeyForm, KeyLink } from "./ProviderForms";

// Ollama on the host, seen from inside the container (compose maps host.docker.internal).
const OLLAMA_URL = "http://host.docker.internal:11434";

/** First use for the admin: choose a personal plan or connect a shared provider (docs/v1.md §11). */
export function FirstConnect({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [info, setInfo] = useState<ModelsInfo | null>(null);
  const saved = () => api<ModelsInfo>("GET", "/api/models").then(setInfo);

  if (info?.estimate) {
    return (
      <section className="mx-auto max-w-xl py-10">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{t("connect.ready")}</h1>
        <p className="mt-3 text-lg">
          <EstimateText estimate={info.estimate} />
        </p>
        <Button onClick={onDone} className="mt-6">
          {t("action.continue")}
        </Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">{t("connect.title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("connect.intro")}</p>

      <a href="#admin" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">{t("connect.allProviders")}</a>
      <div className="mt-4 rounded-panel border bg-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-bold">OpenRouter</h2>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">{t("connect.recommended")}</span>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">{t("connect.openrouterPitch")}</p>
        <KeyForm providerId="openrouter" onSaved={saved} />
        <div className="mt-2">
          <KeyLink href={KEY_LINKS.openrouter} label={t("connect.whereKey")} />
        </div>
      </div>

      <div className="mt-4 rounded-panel border bg-card p-5">
        <h2 className="font-display text-xl font-bold">Ollama</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          {t("connect.alternative")} {t("connect.ollamaPitch")}
        </p>
        <CompatibleForm initialUrl={OLLAMA_URL} onSaved={saved} />
        <div className="mt-2">
          <KeyLink href="https://ollama.com/download" label={t("connect.getOllama")} />
        </div>
      </div>
    </section>
  );
}

export function EstimateText({ estimate }: { estimate: NonNullable<ModelsInfo["estimate"]> }) {
  const t = useT();
  const money = useMoney();
  if (estimate.free) return <>{t("connect.sessionFree")}</>;
  const cost = money(estimate.usd);
  const parts = (
    estimate.costUnknown ? t("connect.sessionUnknown", { cost: "\u0000" }) : t("connect.sessionCosts", { cost: "\u0000" })
  ).split("\u0000");
  return (
    <>
      {parts[0]}
      <span className="font-mono text-xs text-muted-foreground">{cost}</span>
      {parts[1]}
    </>
  );
}
