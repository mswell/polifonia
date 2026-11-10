import { useCallback, useEffect, useState } from "react";
import { AdminPage } from "./admin/AdminPage";
import { FirstConnect } from "./admin/FirstConnect";
import { api, type ModelsInfo } from "./api";
import { authClient } from "./auth-client";
import { LoginScreen, SetupScreen } from "./AuthScreens";
import { PersonasPage } from "./library/PersonasPage";
import { TablesPage } from "./library/TablesPage";
import { isLocale, LocaleProvider, useT } from "./i18n";
import { Shell } from "./Shell";
import { browserLocale } from "./translations";

function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export function App() {
  const [setupNeeded, setSetupNeeded] = useState<boolean | null>(null);
  const session = authClient.useSession();

  useEffect(() => {
    fetch("/api/setup")
      .then((r) => r.json())
      .then((d: { needed: boolean }) => setSetupNeeded(d.needed));
  }, []);

  const user = session.data?.user;
  const locale = isLocale(user?.locale) ? user.locale : browserLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  let screen = null;
  if (setupNeeded === null || session.isPending) screen = null;
  else if (setupNeeded)
    screen = (
      <SetupScreen
        onDone={() => {
          setSetupNeeded(false);
          session.refetch();
        }}
      />
    );
  else if (!user) screen = <LoginScreen onDone={() => session.refetch()} />;
  else screen = <SignedIn user={user} locale={locale} onSignOut={() => session.refetch()} />;

  return <LocaleProvider value={locale}>{screen}</LocaleProvider>;
}

type User = { name: string; email: string; role: string };

function SignedIn({ user, locale, onSignOut }: { user: User; locale: ReturnType<typeof browserLocale>; onSignOut: () => void }) {
  const t = useT();
  const hash = useHash();
  const isAdmin = user.role === "admin";
  const [models, setModels] = useState<ModelsInfo | null>(null);
  const loadModels = useCallback(() => {
    api<ModelsInfo>("GET", "/api/models").then(setModels);
  }, []);
  useEffect(loadModels, [loadModels]);

  if (!models) return null;
  const ready = !!models.defaults.strong;

  let content = null;
  if (isAdmin && hash === "#admin") content = <AdminPage onChange={loadModels} />;
  else if (ready && hash === "#personas") content = <PersonasPage models={models} />;
  else if (ready && hash === "#tables") content = <TablesPage models={models} />;
  else if (!ready && isAdmin)
    content = (
      <FirstConnect
        onDone={() => {
          location.hash = "";
          loadModels();
        }}
      />
    );
  else if (!ready) content = <p className="py-10 text-center text-lg text-muted-foreground">{t("connect.askAdmin")}</p>;

  return (
    <Shell user={user} locale={locale} onSignOut={onSignOut} isAdmin={isAdmin}>
      {content}
    </Shell>
  );
}
