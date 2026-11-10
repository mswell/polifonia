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
import { LOCALES, type Locale } from "./translations";

const panel = "rounded-[22px] border bg-card p-4";

type Props = { user: { name: string; email: string }; locale: Locale; onSignOut: () => void; isAdmin: boolean };

/** Three columns (docs/v1.md §10): Sessions, content, status panel. Empty until later slices fill them. */
export function Shell({ children, ...props }: Props & { children?: ReactNode }) {
  const t = useT();
  return (
    <div className="grid min-h-screen gap-3.5 p-3.5 lg:grid-cols-[250px_1fr_290px]">
      <aside className={`${panel} flex flex-col gap-1 lg:sticky lg:top-3.5 lg:h-[calc(100vh-1.75rem)]`}>
        <div className="mb-3 font-display text-[22px] font-extrabold tracking-tight">polifonia</div>
        <div className="px-3 py-1 text-xs text-muted-foreground">{t("sessions.title")}</div>
        <p className="px-3 py-2 text-sm text-muted-foreground">{t("sessions.empty")}</p>
        <div className="mt-auto">
          <UserMenu {...props} />
        </div>
      </aside>
      <main className="min-w-0 px-2.5 py-4">{children}</main>
      <aside className={`${panel} hidden lg:block`} />
    </div>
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
