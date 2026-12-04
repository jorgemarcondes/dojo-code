import { useEffect, useRef, useState } from "react";
import { useI18n, type Locale } from "../i18n/context";
import type { Theme } from "../lib/theme";

type Props = {
  theme: Theme;
  onToggleTheme: () => void;
};

export default function ProfileMenu({ theme, onToggleTheme }: Props) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onDocClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function selectLocale(next: Locale) {
    setLocale(next);
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-transparent text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 dark:border-[#2a3441] dark:text-slate-100 dark:hover:border-slate-400 dark:hover:bg-[#1a222c]"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("profile.open")}
        onClick={() => setOpen((v) => !v)}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="3.25" />
          <path d="M5.5 19.25c1.8-3.2 4-4.75 6.5-4.75s4.7 1.55 6.5 4.75" />
        </svg>
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={t("profile.menuAria")}
          className="absolute right-0 z-20 mt-2 w-56 rounded-md border border-slate-200 bg-white p-3 shadow-lg dark:border-[#2a3441] dark:bg-[#171d25]"
        >
          <p className="m-0 mb-2 text-[0.72rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            {t("profile.theme")}
          </p>
          <button
            type="button"
            role="menuitem"
            className="mb-3 w-full rounded-md border border-slate-300 px-3 py-2 text-left text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-[#2a3441] dark:text-[#e7ecf2] dark:hover:bg-[#1a222c]"
            onClick={onToggleTheme}
          >
            {theme === "dark" ? t("profile.themeLight") : t("profile.themeDark")}
          </button>

          <p className="m-0 mb-2 text-[0.72rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            {t("profile.language")}
          </p>
          <div className="flex gap-2">
            {(["en", "pt"] as const).map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  className={`flex-1 rounded-md border px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? "border-dojo-accent bg-dojo-accent/15 text-slate-900 dark:bg-[#14352c] dark:text-[#e7ecf2]"
                      : "border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-[#2a3441] dark:text-[#9aa8b8] dark:hover:bg-[#1a222c]"
                  }`}
                  onClick={() => selectLocale(code)}
                >
                  {code === "en" ? t("profile.langEn") : t("profile.langPt")}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
