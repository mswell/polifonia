import { Brand } from "./Brand";
import { ChevronDown, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "./auth-client";
import { isLocale, useT } from "./i18n";
import { useRoomMotion, useTheme, type Theme } from "./theme";
import type { SessionSummary } from "./api";
import { LOCALES, type Locale } from "./translations";



type Props = { user: { name: string; email: string }; locale: Locale; onSignOut: () => void; isAdmin: boolean };

/** Navigation shared by the three rooms. */
export function Shell({
  children,
  sessions,
  activeSessionId,
  activeRoute = "",
  ...props
}: Props & { children?: ReactNode; sessions: SessionSummary[]; activeSessionId?: string; activeRoute?: string }) {
  const t = useT();
  const isHome = !activeRoute || activeRoute === "#" || activeRoute.startsWith("#table/");
  const navCls = (active: boolean) =>
    `hit rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
      active ? "bg-secondary text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <>
      <button
        type="button"
        onClick={() => document.getElementById("content")?.focus()}
        className="sr-only rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        {t("shell.skip")}
      </button>
      <div className="mx-auto flex min-h-screen max-w-[1300px] flex-col gap-3 p-3.5 sm:px-[3vw] sm:py-[18px] print:block print:p-0">
        <header className="choir-nav flex flex-wrap items-center justify-between gap-2 print:hidden">
          <a href="#" className="hit hover:opacity-85">
            <Brand />
          </a>
          <nav
            aria-label={t("shell.nav")}
            className="order-last flex w-full items-center justify-between gap-0.5 rounded-full border bg-card p-1 md:order-none md:w-auto"
          >
            <a href="#" className={navCls(isHome)} aria-current={isHome ? "page" : undefined}>
              {t("menu.home")}
            </a>
            <SessionsMenu sessions={sessions} activeSessionId={activeSessionId} active={!!activeSessionId || activeRoute === "#sessions"} />
            <a href="#tables" className={navCls(activeRoute === "#tables")} aria-current={activeRoute === "#tables" ? "page" : undefined}>
              {t("menu.tables")}
            </a>
            <a href="#personas" className={navCls(activeRoute === "#personas")} aria-current={activeRoute === "#personas" ? "page" : undefined}>
              {t("menu.personas")}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <UserMenu {...props} />
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1152px] flex-1 print:block">
          <main id="content" tabIndex={-1} className="choir-stage min-w-0 outline-none print:p-0">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}

function SessionsMenu({ sessions, activeSessionId, active }: { sessions: SessionSummary[]; activeSessionId?: string; active: boolean }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-current={active ? "page" : undefined}
        className={`hit flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
          active ? "bg-secondary text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <span>{t("sessions.title")}</span>
        {sessions.length > 0 && <span className="font-mono text-xs">({sessions.length})</span>}
        <ChevronDown aria-hidden className="size-3.5 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="max-h-96 w-80 overflow-y-auto">
        <DropdownMenuItem asChild><a href="#sessions">{t("sessions.all")}</a></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => (location.hash = "")} className="font-semibold">
          {t("sessions.new")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {sessions.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">{t("sessions.empty")}</p>
        ) : (
          sessions.map((s) => (
            <DropdownMenuItem
              key={s.id}
              aria-current={s.id === activeSessionId ? "page" : undefined}
              onSelect={() => (location.hash = `#session/${s.id}`)}
              className={`flex flex-col items-start gap-0.5 ${s.id === activeSessionId ? "bg-secondary font-medium" : ""}`}
            >
              <span className="line-clamp-1 w-full text-sm">{s.topic}</span>
              <span className="text-xs text-muted-foreground">{s.tableName}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu({ user, locale, onSignOut, isAdmin }: Props) {
  const t = useT();
  const [theme, setTheme] = useTheme();
  const [motion, setMotion] = useRoomMotion();
  const initial = (user.name || user.email || "?").slice(0, 1).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={user.name || user.email}
        className="hit flex items-center gap-2 rounded-full border border-input bg-card py-1 pr-3 pl-1.5 text-sm hover:border-foreground/40"
      >
        <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-secondary font-display text-xs font-bold">{initial}</span>
        <span className="hidden max-w-28 truncate font-medium sm:inline">{user.name}</span>
        <ChevronsUpDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium text-foreground">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isAdmin && <DropdownMenuItem asChild><a href="#admin">{t("menu.admin")}</a></DropdownMenuItem>}
        <DropdownMenuLabel>{t("menu.language")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(v) => isLocale(v) && authClient.updateUser({ locale: v })}
        >
          {LOCALES.map((l) => (
            <DropdownMenuRadioItem key={l.id} value={l.id}>
              {l.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t("menu.theme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
          {(["system", "light", "dark"] as const).map((v) => (
            <DropdownMenuRadioItem key={v} value={v}>
              {t(`menu.theme.${v}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={motion} onCheckedChange={setMotion}>{t("room.animations")}</DropdownMenuCheckboxItem>
        <DropdownMenuItem onSelect={() => authClient.signOut().then(onSignOut)}>{t("menu.signOut")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
