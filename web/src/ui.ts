/** Shared Tailwind class bundles for repeated controls. */

export const btn =
  "inline-flex items-center justify-center rounded-md px-4 py-2.5 text-[0.95rem] font-semibold transition disabled:cursor-not-allowed disabled:opacity-55";

export const btnPrimary = `${btn} border border-transparent bg-dojo-accent text-[#06140f] hover:bg-dojo-accent-hover disabled:hover:bg-dojo-accent`;

export const btnGhost = `${btn} border border-slate-300 bg-transparent text-slate-800 hover:border-slate-400 dark:border-[#2a3441] dark:text-slate-100 dark:hover:border-[#9aa8b8]`;

export const btnDanger = `${btn} border border-dojo-danger/55 bg-transparent text-dojo-danger hover:border-dojo-danger hover:bg-dojo-danger/10`;

export const btnSm = "px-2.5 py-1.5 text-[0.78rem]";

export const fieldLabel =
  "mb-1.5 block text-sm text-slate-500 dark:text-[#9aa8b8]";

export const textarea =
  "w-full resize-y rounded-md border border-slate-300 bg-white px-3.5 py-3 font-mono text-[0.85rem] leading-snug text-slate-900 focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-dojo-accent/55 dark:border-[#2a3441] dark:bg-[#0c1015] dark:text-[#e7ecf2]";

export const panel =
  "mb-5 rounded-lg border border-slate-200 bg-white/90 p-5 dark:border-[#2a3441] dark:bg-[#171d25]/[0.92]";

export const panelTitle =
  "mb-4 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]";

export const preBlock =
  "my-1 whitespace-pre-wrap break-words font-mono text-[0.82rem] text-slate-600 dark:text-[#9aa8b8]";
