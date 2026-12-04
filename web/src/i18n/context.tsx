import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import en from "./en.json";
import pt from "./pt.json";

export type Locale = "en" | "pt";

type Messages = Record<string, string>;

const catalogs: Record<Locale, Messages> = {
  en: en as Messages,
  pt: pt as Messages,
};

const STORAGE_KEY = "dojo-code-locale";

function readStoredLocale(): Locale {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    if (value === "en" || value === "pt") return value;
  } catch {
    /* ignore */
  }
  return "en";
}

function persistLocale(locale: Locale): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
}

export function interpolate(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] === undefined || vars[key] === null ? `{${key}}` : String(vars[key])
  );
}

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const table = catalogs[locale] ?? catalogs.en;
      const raw = table[key] ?? catalogs.en[key] ?? key;
      return interpolate(raw, vars);
    },
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
