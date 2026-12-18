import { createContext, useContext } from "react";
import { isLocale, messages, moneyFormat, translate, type Locale, type MessageKey } from "./translations";

const LocaleContext = createContext<Locale>("en");
export const LocaleProvider = LocaleContext.Provider;
export const useLocale = () => useContext(LocaleContext);
export { isLocale };

/** `t(key, { name: "x" })` fills `{name}` placeholders. */
export function useT() {
  const locale = useLocale();
  return (key: MessageKey, vars?: Record<string, string>) => translate(locale, key, vars);
}

export function isMessageKey(value: string): value is MessageKey {
  return value in messages.en;
}

export function useMoney() {
  return moneyFormat(useLocale());
}

export type Cost = { plan?: boolean; cost: number; costUnknown: boolean };

/** "US$ X", plus "+ unknown cost" when a price was missing (docs/v1.md §4). */
export function useCostText() {
  const t = useT();
  const money = useMoney();
  return (c: Cost) => c.plan ? t("chatgpt.plan") : money(c.cost) + (c.costUnknown ? ` + ${t("model.costUnknown")}` : "");
}
