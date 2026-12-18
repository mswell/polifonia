import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CloseModal, Modal } from "@/components/ui/dialog";
import { api } from "./api";
import { isMessageKey, useT } from "./i18n";

type Connection = {
  connected: boolean;
  registered: boolean;
  issue?: string;
  models: { id: string; name: string }[];
  selected?: string;
};

export const localInstall = location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname);

export function ManageUsage() {
  const t = useT();
  return <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href="https://chatgpt.com/settings/usage">{t("chatgpt.usage")}</a>;
}

export function PlanNotice({ checkIssue = false }: { checkIssue?: boolean }) {
  const t = useT();
  const [issue, setIssue] = useState<string>();
  useEffect(() => {
    if (checkIssue) api<Connection>("GET", "/api/chatgpt").then(info => setIssue(info.issue)).catch(() => {});
  }, [checkIssue]);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      {issue === "limit" && <span role="alert">{t("chatgpt.limit")}</span>}
      {issue === "reconnect" && <span role="alert">{t("chatgpt.reconnect")}</span>}
      <a className="font-semibold hover:underline" href="#admin">{t("chatgpt.using")}</a>
      <ManageUsage />
    </span>
  );
}

export function ChatgptProvider({ onChange, onConnected }: { onChange: () => void; onConnected: (value: boolean) => void }) {
  const t = useT();
  const [info, setInfo] = useState<Connection>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(() => /^#admin\/chatgpt\/(welcome|permission|cancelled|connected|failed)$/.exec(location.hash)?.[1]);
  const [welcome, setWelcome] = useState(status === "welcome");
  useEffect(() => {
    if (location.hash !== "#admin") history.replaceState(null, "", "#admin");
    api<Connection>("GET", "/api/chatgpt").then(setInfo).catch(() => setStatus("failed"));
  }, []);
  useEffect(() => { if (info) onConnected(info.connected); }, [info, onConnected]);

  async function change(action: "start" | "select" | "disconnect", body: object = {}) {
    setBusy(true);
    setStatus(undefined);
    try {
      const response = await api<{ url?: string; revoked?: boolean }>("POST", "/api/chatgpt/" + action, body);
      if (response.url) {
        location.assign(response.url);
        return;
      }
      setInfo(await api<Connection>("GET", "/api/chatgpt"));
      onChange();
      setStatus(response.revoked === false ? "revoke" : action === "disconnect" ? "disconnected" : "changed");
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  const message = "chatgpt." + (status ?? info?.issue);
  return (
    <section role="group" aria-label="ChatGPT" className="grid min-w-0 grid-cols-1 gap-3 rounded-panel border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold" translate="no">ChatGPT</h2>
        {info && <span className="text-xs text-muted-foreground">{t(info.connected ? "admin.status.saved" : "admin.status.none")}</span>}
      </div>
      {isMessageKey(message) && !(info?.connected && welcome) && <p role="status" className="text-sm font-medium">{t(message)}</p>}
      {!info && !status && <p role="status" className="text-sm">{t("common.loading")}</p>}
      {info && !info.connected && (
        <>
          <p className="text-sm text-muted-foreground">{t("chatgpt.intro")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={busy} onClick={() => change("start")}>{t("chatgpt.continue")}</Button>
            {info.registered && <Button variant="outline" disabled={busy} onClick={() => change("start", { newAccount: true })}>{t("chatgpt.other")}</Button>}
          </div>
          <details className="text-sm text-muted-foreground">
            <summary className="w-fit cursor-pointer">{t("chatgpt.details")}</summary>
            <p className="mt-2">{t("chatgpt.privacy")}</p>
          </details>
        </>
      )}
      {info?.connected && (
        <>
          <p className="text-sm text-muted-foreground">{t("chatgpt.choose")}</p>
          <div className="flex flex-wrap gap-2">
            {info.models.map(m => (
              <Button className="min-w-0 max-w-full" key={m.id} aria-pressed={m.id === info.selected}
                variant={m.id === info.selected ? "default" : "outline"} disabled={busy} onClick={() => change("select", { model: m.id })}>
                <span className="truncate">{m.name}</span>
              </Button>
            ))}
            <Button variant={!info.selected ? "default" : "outline"} aria-pressed={!info.selected} disabled={busy} onClick={() => change("select", { model: null })}>
              {t("chatgpt.shared")}
            </Button>
          </div>
        </>
      )}
      {(info?.connected || info?.selected || status === "revoke") && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <ManageUsage />
          {(info?.connected || info?.selected) && <Button disabled={busy} variant="ghost" onClick={() => change("disconnect")}>{t("chatgpt.disconnect")}</Button>}
        </div>
      )}
      {info?.connected && welcome && (
        <Modal trigger={null} title={t("chatgpt.using")} open onOpenChange={open => { setWelcome(open); setStatus(undefined); }}>
          <p>{t("chatgpt.welcome")}</p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <ManageUsage />
            <CloseModal asChild><Button>{t("action.continue")}</Button></CloseModal>
          </div>
        </Modal>
      )}
    </section>
  );
}
