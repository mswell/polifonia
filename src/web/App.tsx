import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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

export function App() {
  const hash = useHash();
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
  const linkToken = /^#link\/(.+)$/.exec(hash)?.[1];
  if (setupNeeded === null || session.isPending) screen = null;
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
  const loadModels = useCallback(() => {
    api<ModelsInfo>("GET", "/api/models").then(setModels);
  }, []);
  useEffect(loadModels, [loadModels]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const loadSessions = useCallback(() => {
    api<{ sessions: SessionSummary[] }>("GET", "/api/sessions").then((r) => setSessions(r.sessions));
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

  if (!models) return null;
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
          <Shell user={user} locale={locale} onSignOut={onSignOut} isAdmin={isAdmin} sessions={sessions} activeSessionId={sessionId} aside={aside}>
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
  else if (!ready) content = <p className="py-10 text-center text-lg text-muted-foreground">{t("connect.askAdmin")}</p>;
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
    <Shell user={user} locale={locale} onSignOut={onSignOut} isAdmin={isAdmin} sessions={sessions}>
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
