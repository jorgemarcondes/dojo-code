export type Theme = "light" | "dark";

const STORAGE_KEY = "dojo-code-theme";

export function getStoredTheme(): Theme | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark") return value;
  } catch {
    /* ignore */
  }
  return null;
}

export function preferDark(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveInitialTheme(): Theme {
  return getStoredTheme() ?? (preferDark() ? "dark" : "light");
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  try {
    sessionStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* ignore */
  }
}
