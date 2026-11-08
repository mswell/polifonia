import { useEffect, useState } from "react";
import { authClient } from "./auth-client";
import { LoginScreen, SetupScreen } from "./AuthScreens";
import { isLocale, LocaleProvider } from "./i18n";
import { Shell } from "./Shell";
import { browserLocale } from "./translations";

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
  else screen = <Shell user={user} locale={locale} onSignOut={() => session.refetch()} />;

  return <LocaleProvider value={locale}>{screen}</LocaleProvider>;
}
