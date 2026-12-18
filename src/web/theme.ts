import { useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";

function read(): Theme {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "system" ? t : "dark";
  } catch {
    return "dark";
  }
}

/** The rooms open in dusk colors. Remember explicit Light and System choices too. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    apply();
    try {
      localStorage.setItem("theme", theme);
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

export function useRoomMotion() {
  const [motion, setMotion] = useState(() => {
    try { return localStorage.getItem("roomMotion") !== "off"; } catch { return true; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("room-still", !motion);
    try { localStorage.setItem("roomMotion", motion ? "on" : "off"); } catch { /* Optional preference. */ }
  }, [motion]);
  return [motion, setMotion] as const;
}
