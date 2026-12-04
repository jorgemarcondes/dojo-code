import type { Theme } from "../lib/theme";

type Props = {
  theme: Theme;
  onToggle: () => void;
};

export default function ThemeToggle({ theme, onToggle }: Props) {
  const next = theme === "dark" ? "claro" : "escuro";
  return (
    <button
      type="button"
      onClick={onToggle}
      className="rounded-md border border-slate-300 bg-transparent px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 dark:border-[#2a3441] dark:text-slate-100 dark:hover:border-slate-400 dark:hover:bg-[#1a222c]"
      title={`Alternar para tema ${next}`}
      aria-label={`Alternar para tema ${next}`}
    >
      {theme === "dark" ? "Tema claro" : "Tema escuro"}
    </button>
  );
}
