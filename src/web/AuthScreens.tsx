import { Brand } from "./Brand";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "./auth-client";
import { useT } from "./i18n";
import { LoginView } from "./LoginView";
import type { Locale, MessageKey } from "./translations";

export function LoadingNotice() {
  const t = useT();
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="grid justify-items-center gap-3">
        <Brand />
        <p role="status" className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </div>
    </main>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div role="alert" className="grid max-w-sm justify-items-center gap-3 rounded-panel border bg-card p-6 text-center">
        <Brand />
        <p className="text-sm text-destructive">{t("common.loadFailed")}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </main>
  );
}

function Card({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm rounded-panel border bg-card p-8">
        <div className="mb-6"><Brand /></div>
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-2 text-sm text-muted-foreground">{intro}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

function Field({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} required {...props} />
    </div>
  );
}

function errorKey(code: string | undefined): MessageKey {
  if (code === "invalid_code") return "setup.invalidCode";
  if (code === "PASSWORD_TOO_SHORT") return "error.passwordTooShort";
  if (code === "INVALID_EMAIL_OR_PASSWORD") return "login.invalid";
  if (code === "ACCOUNT_DISABLED") return "login.disabled";
  if (code === "invalid_link") return "link.invalid";
  if (code === "email_taken") return "error.email_taken";
  if (code === "invalid") return "error.invalid";
  return "error.generic";
}

function useForm(submit: (data: Record<string, string>) => Promise<string | undefined | null>) {
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const failure = await submit(data).catch(() => "network");
    setBusy(false);
    if (failure) setError(errorKey(failure));
  }
  return { error, busy, onSubmit };
}

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const t = useT();
  const form = useForm(async (data) => {
    const res = await fetch("/api/setup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) return void onDone();
    return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "error";
  });
  return (
    <Card title={t("setup.title")} intro={t("setup.intro")}>
      <form onSubmit={form.onSubmit} className="grid gap-4">
        <Field id="name" label={t("field.name")} autoComplete="name" />
        <Field id="email" label={t("field.email")} type="email" autoComplete="email" spellCheck={false} />
        <Field id="password" label={t("field.password")} type="password" minLength={8} autoComplete="new-password" />
        <Field id="code" label={t("field.installCode")} autoComplete="off" spellCheck={false} className="font-mono uppercase" />
        {form.error && <p role="alert" className="text-sm text-destructive">{t(form.error)}</p>}
        <Button type="submit" disabled={form.busy} className="mt-2">
          {form.busy ? t("common.loading") : t("setup.submit")}
        </Button>
      </form>
    </Card>
  );
}

export function LoginScreen({ onDone, onLocale }: { onDone: () => void; onLocale: (locale: Locale) => void }) {
  const [welcome, setWelcome] = useState("");
  const form = useForm(async ({ email, password }) => {
    const { error } = await authClient.signIn.email({ email, password }, {
      async onSuccess({ data }) {
        setWelcome(data.user.name);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      },
    });
    if (!error) return void onDone();
    return error.code ?? "error";
  });
  return <LoginView {...form} welcome={welcome} onLocale={onLocale} />;
}

/** Opening an invite or password reset link (docs/v1.md §3). Both end signed in. */
export function LinkScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const t = useT();
  const [link, setLink] = useState<{ kind?: "invite" | "reset"; email?: string } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const loadLink = useCallback(() => {
    setLoadError(false);
    fetch(`/api/links/${token}`)
      .then((r) => (r.ok || r.status === 404 || r.status === 410 ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setLink)
      .catch(() => setLoadError(true));
  }, [token]);
  useEffect(loadLink, [loadLink]);
  const form = useForm(async (data) => {
    const res = await fetch(`/api/links/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) return void onDone();
    return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "error";
  });

  if (loadError) return <LoadError onRetry={loadLink} />;
  if (!link) return <LoadingNotice />;
  if (!link.kind)
    return (
      <Card title={t("link.invalid.title")}>
        <p role="alert" className="text-sm text-destructive">{t("link.invalid")}</p>
      </Card>
    );
  const invite = link.kind === "invite";
  return (
    <Card title={t(invite ? "link.invite.title" : "link.reset.title")} intro={invite ? t("link.invite.intro") : t("link.reset.intro", { email: link.email ?? "" })}>
      <form onSubmit={form.onSubmit} className="grid gap-4">
        {invite && <Field id="name" label={t("field.name")} autoComplete="name" />}
        {invite && <Field id="email" label={t("field.email")} type="email" autoComplete="email" spellCheck={false} />}
        <Field id="password" label={t("field.password")} type="password" minLength={8} autoComplete="new-password" />
        {form.error && <p role="alert" className="text-sm text-destructive">{t(form.error)}</p>}
        <Button type="submit" disabled={form.busy} className="mt-2">
          {form.busy ? t("common.loading") : t(invite ? "link.invite.submit" : "link.reset.submit")}
        </Button>
      </form>
    </Card>
  );
}
