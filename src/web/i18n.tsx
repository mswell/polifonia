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
