import { createContext, useContext } from "react";
import { messages, type Locale, type MessageKey } from "./translations";

const LocaleContext = createContext<Locale>("en");
export const LocaleProvider = LocaleContext.Provider;

export function useT() {
  const locale = useContext(LocaleContext);
  return (key: MessageKey) => messages[locale][key];
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in messages;
}
