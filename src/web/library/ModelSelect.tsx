import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { EnabledModel, ModelRef } from "../api";
import { useT } from "../i18n";

const key = (r: ModelRef) => `${r.provider}/${r.model}`;
const keyOf = (m: EnabledModel) => key({ provider: m.provider, model: m.id });

/** Only enabled models: readable name, vendor and $/$$/$$$ or "local". The technical id sits under "details". */
export function ModelSelect(props: { id: string; label: string; value: ModelRef | null; models: EnabledModel[]; onChange: (ref: ModelRef) => void }) {
  const t = useT();
  const { value, models } = props;
  const current = value && models.find((m) => keyOf(m) === key(value));
  const price = (m: EnabledModel) =>
    m.local ? t("model.local") : m.costUnknown ? t("model.costUnknown") : (m.priceTier ?? t("model.free"));

  return (
    <div className="grid gap-1.5">
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.label}
      </label>
      <DropdownMenu>
        {/* Same box as <Input> so it lines up with the spending limit beside it. */}
        <DropdownMenuTrigger
          id={props.id}
          className="flex h-9 w-full min-w-0 items-center gap-2 rounded-md border border-input bg-transparent px-3 text-left text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:border-ring dark:bg-input/30"
        >
          <span className="min-w-0 flex-1 truncate">
            {current ? current.name : value ? `${value.model} · ${t("model.unavailable")}` : ""}
          </span>
          {current && <span className="shrink-0 text-xs text-muted-foreground">{price(current)}</span>}
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-2xl p-1.5">
          <DropdownMenuRadioGroup
            value={value ? key(value) : ""}
            onValueChange={(k) => {
              const m = models.find((x) => keyOf(x) === k);
              if (m) props.onChange({ provider: m.provider, model: m.id });
            }}
          >
            {models.map((m) => (
              <DropdownMenuRadioItem key={keyOf(m)} value={keyOf(m)} className="rounded-xl">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{m.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{m.vendor}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{price(m)}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {value && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t("model.details")}</summary>
          <span className="font-mono">{key(value)}</span>
        </details>
      )}
    </div>
  );
}
