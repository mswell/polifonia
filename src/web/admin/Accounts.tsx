import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, useErrorText } from "../api";
import { useCostText, useT, type Cost } from "../i18n";
import { ConfirmDelete } from "../library/PersonasPage";
import { ErrorLine } from "./ProviderForms";

type Account = {
  id: string;
  name: string;
  email: string;
  role: string;
  disabled: boolean;
  spend: { sessions: Cost; suggestions: Cost };
};

const card = "rounded-panel border bg-card p-5";

/** Invites, roles, deactivation, deletion and spend (docs/v1.md §3). Never anyone's content. */
export function Accounts({ me }: { me: string }) {
  const t = useT();
  const cost = useCostText();
  const errorText = useErrorText();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<{ text: string; url: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reload = useCallback(() => {
    api<{ accounts: Account[] }>("GET", "/api/admin/accounts").then(
      (r) => setAccounts(r.accounts),
      (err) => setError(errorText(err)),
    );
    // Load once: errorText is a new function on every render.
  }, []);
  useEffect(reload, [reload]);

  async function act(run: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await run();
      reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const showLink = (text: string) => (r: { path: string }) => setLink({ text, url: location.origin + r.path });

  if (!accounts) {
    return error ? (
      <ErrorLine text={error} />
    ) : (
      <p role="status" className="text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    );
  }
  const spendTemplate = t("admin.accounts.spend", { sessions: "\u0001", suggestions: "\u0002" });
  const [beforeSessions, restSpend] = spendTemplate.split("\u0001");
  const [betweenSpend, afterSuggestions] = (restSpend ?? "").split("\u0002");

  return (
    <section className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">{t("admin.accounts")}</h2>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => act(() => api<{ path: string }>("POST", "/api/admin/accounts/invites").then(showLink(t("admin.accounts.inviteLink"))))}
        >
          {t("admin.accounts.invite")}
        </Button>
      </div>
      {link && <LinkBox {...link} />}
      <ErrorLine text={error} />
      <div className={`${card} grid divide-y`}>
        {accounts.map((a) => {
          const patch = (body: object) => act(() => api("PATCH", `/api/admin/accounts/${a.id}`, body));
          return (
            <div key={a.id} role="group" aria-label={a.name} className="grid gap-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <span className="font-medium">{a.name}</span>
                {a.email === me && <span className="text-muted-foreground"> ({t("admin.accounts.you")})</span>}
                {a.role === "admin" && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs">{t("admin.accounts.admin")}</span>}
                {a.disabled && <span className="ml-2 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">{t("admin.accounts.disabled")}</span>}
                <span className="block truncate text-sm text-muted-foreground">{a.email}</span>
                <span className="block text-xs text-muted-foreground">
                  {beforeSessions}
                  <span className="font-mono text-xs text-muted-foreground">{cost(a.spend.sessions)}</span>
                  {betweenSpend}
                  <span className="font-mono text-xs text-muted-foreground">{cost(a.spend.suggestions)}</span>
                  {afterSuggestions}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="outline" size="sm" disabled={busy || a.email === me} onClick={() => patch({ role: a.role === "admin" ? "user" : "admin" })}>
                  {t(a.role === "admin" ? "admin.accounts.removeAdmin" : "admin.accounts.makeAdmin")}
                </Button>
                <Button variant="outline" size="sm" disabled={busy || a.email === me} onClick={() => patch({ disabled: !a.disabled })}>
                  {t(a.disabled ? "admin.accounts.reactivate" : "admin.accounts.deactivate")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => act(() => api<{ path: string }>("POST", `/api/admin/accounts/${a.id}/reset-link`).then(showLink(t("admin.accounts.resetLink", { name: a.name }))))}
                >
                  {t("admin.accounts.resetPassword")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy || a.email === me}
                  className="text-destructive"
                  onClick={() => setConfirmDeleteId(a.id)}
                >
                  {t("admin.accounts.delete")}
                </Button>
              </div>
              {confirmDeleteId === a.id && (
                <div className="basis-full">
                  <ConfirmDelete
                    ask={t("admin.accounts.confirmDelete", { email: a.email })}
                    onCancel={() => setConfirmDeleteId(null)}
                    onConfirm={async () => {
                      setConfirmDeleteId(null);
                      await act(() => api("DELETE", `/api/admin/accounts/${a.id}`));
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function LinkBox({ text, url }: { text: string; url: string }) {
  const t = useT();
  const [copy, setCopy] = useState<"copied" | "failed" | null>(null);
  useEffect(() => setCopy(null), [url]);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={`${card} grid gap-2`}>
      <p className="text-sm">{text}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          ref={input}
          readOnly
          aria-label={text}
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 font-mono md:text-xs"
        />
        <Button
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url); // undefined over plain HTTP: falls to the catch
              setCopy("copied");
            } catch {
              setCopy("failed");
              input.current?.focus(); // selects it, ready for a manual copy
            }
          }}
        >
          {t(copy === "copied" ? "admin.accounts.copied" : "admin.accounts.copy")}
        </Button>
      </div>
      <p role="status" className={copy === "failed" ? "text-sm text-destructive" : "sr-only"}>
        {copy === "failed" ? t("admin.accounts.copyFailed") : copy === "copied" ? t("admin.accounts.copied") : ""}
      </p>
    </div>
  );
}
