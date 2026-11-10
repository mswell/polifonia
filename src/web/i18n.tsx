import { createContext, useContext } from "react";
import { messages, type Locale, type MessageKey } from "./translations";

const LocaleContext = createContext<Locale>("en");
export const LocaleProvider = LocaleContext.Provider;
export const useLocale = () => useContext(LocaleContext);

/** `t(key, { name: "x" })` fills `{name}` placeholders. */
export function useT() {
  const locale = useLocale();
  return (key: MessageKey, vars?: Record<string, string>) =>
    messages[locale][key].replace(/\{(\w+)\}/g, (_, k: string) => vars?.[k] ?? "");
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in messages;
}

export function isMessageKey(value: string): value is MessageKey {
  return value in messages.en;
}

export function useMoney() {
  const locale = useLocale();
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  const small = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 3 });
  // A single turn often costs fractions of a cent: show 3 decimals below 10 cents.
  return (usd: number) => (usd > 0 && usd < 0.1 ? small : fmt).format(usd);
}
