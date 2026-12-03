"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type DensityMode = "comfortable" | "compact";

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  density: DensityMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setDensity: (density: DensityMode) => void;
  mounted: boolean;
}

const THEME_STORAGE_KEY = "kestrel-theme";
const DENSITY_STORAGE_KEY = "kestrel-density";
const THEME_EVENT = "kestrel-theme-change";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
  }
}

function subscribeThemeStore(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
    media.removeEventListener("change", callback);
  };
}

function getStoredThemeSnapshot(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const val = localStorage.getItem(THEME_STORAGE_KEY);
  return val === "light" || val === "dark" || val === "system" ? val : "system";
}

function getStoredDensitySnapshot(): DensityMode {
  if (typeof window === "undefined") return "comfortable";
  const val = localStorage.getItem(DENSITY_STORAGE_KEY);
  return val === "compact" || val === "comfortable" ? val : "comfortable";
}

const emptySubscribe = () => () => {};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const theme = useSyncExternalStore<ThemeMode>(
    subscribeThemeStore,
    getStoredThemeSnapshot,
    () => "system"
  );

  const density = useSyncExternalStore<DensityMode>(
    subscribeThemeStore,
    getStoredDensitySnapshot,
    () => "comfortable"
  );

  const resolvedTheme: ResolvedTheme = mounted
    ? theme === "system"
      ? getSystemTheme()
      : theme
    : "light";

  useEffect(() => {
    if (!mounted) return;
    applyThemeToDocument(resolvedTheme);
  }, [mounted, resolvedTheme]);

  const setTheme = useCallback((next: ThemeMode) => {
    localStorage.setItem(THEME_STORAGE_KEY, next);
    const resolved = next === "system" ? getSystemTheme() : next;
    applyThemeToDocument(resolved);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  const setDensity = useCallback((next: DensityMode) => {
    localStorage.setItem(DENSITY_STORAGE_KEY, next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, density, setTheme, toggleTheme, setDensity, mounted }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
