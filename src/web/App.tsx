import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AdminPage } from "./admin/AdminPage";
import { FirstConnect } from "./admin/FirstConnect";
import { api, type ModelsInfo, type SessionSummary } from "./api";
import { authClient } from "./auth-client";
import { LinkScreen, LoginScreen, SetupScreen } from "./AuthScreens";
import { PersonasPage } from "./library/PersonasPage";
import { HomePage } from "./session/HomePage";
import { SessionBar, SessionChat, SessionPanel, useSessionEvents } from "./session/SessionPage";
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

function LoadingNotice() {
  const t = useT();
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <p role="status" className="text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    </main>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div role="alert" className="grid max-w-sm justify-items-center gap-3 rounded-panel border bg-card p-6 text-center">
        <p className="text-sm text-destructive">{t("common.loadFailed")}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </main>
  );
}

export function App() {
  const hash = useHash();
  const [setupNeeded, setSetupNeeded] = useState<boolean | null>(null);
  const [setupError, setSetupError] = useState(false);
  const session = authClient.useSession();

  const loadSetup = useCallback(() => {
    setSetupError(false);
    fetch("/api/setup")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { needed: boolean }) => setSetupNeeded(d.needed))
      .catch(() => setSetupError(true));
  }, []);
  useEffect(loadSetup, [loadSetup]);

  const user = session.data?.user;
  const locale = isLocale(user?.locale) ? user.locale : browserLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  let screen: ReactNode = null;
  const linkToken = /^#link\/(.+)$/.exec(hash)?.[1];
  if (setupError) screen = <LoadError onRetry={loadSetup} />;
  else if (setupNeeded === null || session.isPending) screen = <LoadingNotice />;
  else if (linkToken)
    screen = (
      <LinkScreen
        token={linkToken}
        onDone={() => {
          location.hash = "";
          session.refetch();
        }}
      />
    );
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
  else screen = <SignedIn user={user} locale={locale} hash={hash} onSignOut={() => session.refetch()} />;

  return <LocaleProvider value={locale}>{screen}</LocaleProvider>;
}

type User = { name: string; email: string; role: string };

function SignedIn({ user, locale, onSignOut, hash }: { user: User; locale: ReturnType<typeof browserLocale>; onSignOut: () => void; hash: string }) {
  const t = useT();
  const isAdmin = user.role === "admin";
  const [models, setModels] = useState<ModelsInfo | null>(null);
  const [modelsError, setModelsError] = useState(false);
  const loadModels = useCallback(() => {
    setModelsError(false);
    api<ModelsInfo>("GET", "/api/models")
      .then(setModels)
      .catch(() => setModelsError(true));
  }, []);
  useEffect(loadModels, [loadModels]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const loadSessions = useCallback(() => {
    api<{ sessions: SessionSummary[] }>("GET", "/api/sessions")
      .then((r) => setSessions(r.sessions))
      .catch(() => {});
  }, []);
  useEffect(loadSessions, [loadSessions]);

  // Each route names the tab (a Session names it after its Topic, in SessionChat) and, after a move, takes the focus
  // to the content, so a screen reader starts reading the new page instead of a menu item that is gone.
  const section = { "#personas": t("personas.title"), "#tables": t("tables.title"), "#admin": t("admin.title") }[hash];
  useEffect(() => {
    if (!hash.startsWith("#session/")) document.title = section ? `${section} · Polifonia` : "Polifonia";
  }, [hash, section]);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) document.getElementById("content")?.focus();
    moved.current = true;
  }, [hash]);

  if (modelsError)
    return (
      <LoadError
        onRetry={() => {
          loadModels();
          loadSessions();
        }}
      />
    );
  if (!models) return <LoadingNotice />;
  const ready = !!models.defaults.strong;

  const sessionId = /^#session\/(.+)$/.exec(hash)?.[1];
  if (ready && sessionId)
    return (
      <SessionScreen
        key={sessionId}
        id={sessionId}
        onEnded={loadSessions}
        onDeleted={() => {
          location.hash = "";
          loadSessions();
        }}
      >
        {(main, aside) => (
          <Shell user={user} locale={locale} onSignOut={onSignOut} isAdmin={isAdmin} sessions={sessions} activeSessionId={sessionId} activeRoute={hash} aside={aside}>
            {main}
          </Shell>
        )}
      </SessionScreen>
    );

  let content = null;
  if (isAdmin && hash === "#admin") content = <AdminPage onChange={loadModels} me={user.email} />;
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
  else if (!ready) content = <h1 className="py-10 text-center font-display text-xl font-bold text-muted-foreground">{t("connect.askAdmin")}</h1>;
  else
    content = (
      <HomePage
        models={models}
        onStarted={(id) => {
          loadSessions();
          location.hash = `#session/${id}`;
        }}
      />
    );

  return (
    <Shell user={user} locale={locale} onSignOut={onSignOut} isAdmin={isAdmin} sessions={sessions} activeRoute={hash}>
      {content}
    </Shell>
  );
}

/** Keeps one live event stream per open Session; refreshes the list when it ends. */
function SessionScreen({
  id,
  onEnded,
  onDeleted,
  children,
}: {
  id: string;
  onEnded: () => void;
  onDeleted: () => void;
  children: (main: ReactNode, aside: ReactNode) => ReactNode;
}) {
  const { state, reload } = useSessionEvents(id);
  useEffect(() => {
    if (state.ended) onEnded();
  }, [state.ended, onEnded]);
  const main = (
    <>
      <SessionChat id={id} state={state} reload={reload} onDeleted={onDeleted} />
      <SessionBar id={id} state={state} />
    </>
  );
  return <>{children(main, <SessionPanel id={id} state={state} />)}</>;
}
