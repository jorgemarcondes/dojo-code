import type { Problem } from "@shared/types";
import { useI18n } from "../i18n/context";
import { renderMarkdown } from "../lib/markdown";
import { panel, preBlock } from "../ui";

type Props = {
  problem: Problem;
  /** When true, omit outer panel chrome (used inside split workspace). */
  embedded?: boolean;
};

function badgeClass(difficulty: string): string {
  const base =
    "inline-block rounded border px-2 py-0.5 text-[0.75rem] font-bold uppercase tracking-wide";
  switch (difficulty.toLowerCase()) {
    case "easy":
      return `${base} border-[#2f5a42] text-emerald-700 dark:text-[#7dcea0]`;
    case "medium":
      return `${base} border-[#5a4d20] text-amber-700 dark:text-[#e8c547]`;
    case "hard":
      return `${base} border-[#5a2f2f] text-red-700 dark:text-[#e88a8a]`;
    case "custom":
      return `${base} border-[#2f3f5a] text-sky-700 dark:text-[#8ab4e8]`;
    default:
      return `${base} border-slate-300 bg-slate-100 text-slate-500 dark:border-[#2a3441] dark:bg-[#243040] dark:text-[#9aa8b8]`;
  }
}

export default function ProblemPanel({ problem, embedded = false }: Props) {
  const { t } = useI18n();
  const testCases = problem.test_cases || [];
  const n = testCases.length;
  const shell = embedded ? "m-0" : panel;

  return (
    <section className={shell} aria-labelledby="problem-title">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2
          id="problem-title"
          className="m-0 text-[1.4rem] font-semibold text-slate-900 dark:text-[#e7ecf2]"
        >
          {problem.title}
        </h2>
        <span className={badgeClass(String(problem.difficulty))}>
          {problem.difficulty}
        </span>
      </div>
      <article
        className="markdown text-[0.98rem] text-slate-800 dark:text-[#e7ecf2]"
        dangerouslySetInnerHTML={{
          __html: renderMarkdown(problem.description || ""),
        }}
      />

      <h3 className="mb-2 mt-5 text-[0.95rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
        {t("problem.constraints")}
      </h3>
      <ul className="m-0 list-disc py-0 pl-5 text-slate-500 dark:text-[#9aa8b8]">
        {(problem.constraints || []).map((c, i) => (
          <li key={`${i}-${c}`}>{c}</li>
        ))}
      </ul>

      <h3 className="mb-2 mt-5 text-[0.95rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
        {t("problem.examples")}
      </h3>
      <div>
        {(problem.examples || []).map((ex, i) => (
          <div
            key={i}
            className="my-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#2a3441] dark:bg-[#0c1015]"
          >
            <h4 className="mb-2 mt-0 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
              {t("problem.exampleN", { n: i + 1 })}
            </h4>
            <div>
              <strong>{t("editor.input")}</strong>
            </div>
            <pre className={preBlock}>{ex.input}</pre>
            <div>
              <strong>Output</strong>
            </div>
            <pre className={preBlock}>{ex.output}</pre>
            {ex.explanation ? (
              <>
                <div>
                  <strong>Explanation</strong>
                </div>
                <pre className={preBlock}>{ex.explanation}</pre>
              </>
            ) : null}
          </div>
        ))}
      </div>

      <h3
        id="problem-tests-heading"
        className="mb-2 mt-5 text-[0.95rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
      >
        {t("problem.testCases")}
        <span className="ml-1.5 font-semibold normal-case tracking-normal text-slate-800 dark:text-[#e7ecf2]">
          ({n})
        </span>
      </h3>
      <div className="flex flex-col gap-2.5">
        {!n ? (
          <p className="text-[0.88rem] text-slate-500 dark:text-[#9aa8b8]">
            {t("problem.noTests")}
          </p>
        ) : (
          testCases.map((tc, i) => (
            <div
              key={i}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-[#2a3441] dark:bg-[#0c1015]"
            >
              <h4 className="mb-1.5 mt-0 text-[0.82rem] text-slate-500 dark:text-[#9aa8b8]">
                {t("problem.caseN", { n: i + 1 })}
              </h4>
              <div>
                <strong>{t("editor.input")}</strong>
              </div>
              <pre className={preBlock}>{tc.input}</pre>
              <div>
                <strong>{t("editor.expected")}</strong>
              </div>
              <pre className={preBlock}>{tc.expected_output}</pre>
            </div>
          ))
        )}
      </div>

      {problem.notes ? (
        <p className="mt-4 border-l-[3px] border-dojo-accent bg-[#e8f5f0] p-3 text-[0.92rem] text-slate-500 dark:bg-[#14352c] dark:text-[#9aa8b8]">
          {problem.notes}
        </p>
      ) : null}
      <p className="mt-4 text-[0.92rem] text-slate-500 dark:text-[#9aa8b8]">
        {t("problem.signature")}{" "}
        <code className="font-mono text-slate-900 dark:text-[#e7ecf2]">
          {problem.function_signature || ""}
        </code>
      </p>
    </section>
  );
}
