import { useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";

function read(): Theme {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

/** Light/dark follows the system unless the person picks one (kept per browser). */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    apply();
    try {
      theme === "system" ? localStorage.removeItem("theme") : localStorage.setItem("theme", theme);
    } catch {}
    // Paper is white: print the report in light whatever the screen theme.
    const light = () => document.documentElement.classList.remove("dark");
    media.addEventListener("change", apply);
    addEventListener("beforeprint", light);
    addEventListener("afterprint", apply);
    return () => {
      media.removeEventListener("change", apply);
      removeEventListener("beforeprint", light);
      removeEventListener("afterprint", apply);
    };
  }, [theme]);
  return [theme, setTheme] as const;
}
