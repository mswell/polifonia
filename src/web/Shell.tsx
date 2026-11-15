import { ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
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
import { useTheme, type Theme } from "./theme";
import type { SessionSummary } from "./api";
import { LOCALES, type Locale } from "./translations";

const panel = "rounded-[22px] border bg-card p-4";

type Props = { user: { name: string; email: string }; locale: Locale; onSignOut: () => void; isAdmin: boolean };

/** Three columns (docs/v1.md §10): Sessions, content, status panel. Without a panel, two. */
export function Shell({
  children,
  aside,
  sessions,
  activeSessionId,
  ...props
}: Props & { children?: ReactNode; aside?: ReactNode; sessions: SessionSummary[]; activeSessionId?: string }) {
  const t = useT();
  return (
    <>
    <button
      type="button"
      onClick={() => document.getElementById("content")?.focus()}
      className="sr-only rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      {t("shell.skip")}
    </button>
    <div className={`grid min-h-screen gap-3.5 p-3.5 print:block print:p-0 ${aside ? "lg:grid-cols-[250px_1fr_290px]" : "lg:grid-cols-[250px_1fr]"}`}>
      <aside className={`${panel} flex flex-col print:hidden gap-1 lg:sticky lg:top-3.5 lg:h-[calc(100vh-1.75rem)]`}>
        <div className="mb-3 font-display text-[22px] font-extrabold tracking-tight">polifonia</div>
        <a href="#" className="mb-2.5 rounded-[14px] bg-primary p-2.5 text-center text-sm font-bold text-primary-foreground">
          {t("sessions.new")}
        </a>
        <div className="px-3 py-1 text-xs text-muted-foreground">{t("sessions.title")}</div>
        {sessions.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">{t("sessions.empty")}</p>}
        <nav aria-label={t("sessions.title")} className="-mx-1 max-h-44 min-h-0 overflow-y-auto lg:max-h-none">
          {sessions.map((s) => (
            <a
              key={s.id}
              href={`#session/${s.id}`}
              className={`block rounded-xl px-3 py-2 text-[13.5px] leading-snug hover:bg-secondary ${s.id === activeSessionId ? "bg-secondary font-medium" : ""}`}
              aria-current={s.id === activeSessionId ? "page" : undefined}
            >
              <span className="line-clamp-2">{s.topic}</span>
              <span className="block text-xs text-muted-foreground">{s.tableName}</span>
            </a>
          ))}
        </nav>
        <div className="mt-auto">
          <UserMenu {...props} />
        </div>
      </aside>
      <main id="content" tabIndex={-1} className="min-w-0 px-2.5 py-4 outline-none print:p-0">
        {children}
      </main>
      {aside && <aside className={`${panel} hidden print:hidden lg:sticky lg:top-3.5 lg:block lg:max-h-[calc(100vh-1.75rem)] lg:self-start lg:overflow-y-auto`}>{aside}</aside>}
    </div>
    </>
  );
}

function UserMenu({ user, locale, onSignOut, isAdmin }: Props) {
  const t = useT();
  const [theme, setTheme] = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-secondary">
        <span className="min-w-0">
          <span className="block truncate font-medium">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuItem onSelect={() => (location.hash = "")}>{t("menu.home")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => (location.hash = "#personas")}>{t("menu.personas")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => (location.hash = "#tables")}>{t("menu.tables")}</DropdownMenuItem>
        {isAdmin && <DropdownMenuItem onSelect={() => (location.hash = "#admin")}>{t("menu.admin")}</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t("menu.language")}</DropdownMenuLabel>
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
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t("menu.theme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
          {(["system", "light", "dark"] as const).map((v) => (
            <DropdownMenuRadioItem key={v} value={v}>
              {t(`menu.theme.${v}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => authClient.signOut().then(onSignOut)}>{t("menu.signOut")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
