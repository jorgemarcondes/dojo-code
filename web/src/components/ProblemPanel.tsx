import type { Problem } from "@shared/types";
import { renderMarkdown } from "../lib/markdown";
import { panel, preBlock } from "../ui";

type Props = {
  problem: Problem;
};

function badgeClass(difficulty: string): string {
  const base =
    "inline-block rounded border px-2 py-0.5 text-[0.75rem] font-bold uppercase tracking-wide";
  switch (difficulty.toLowerCase()) {
    case "easy":
      return `${base} border-emerald-700/40 text-emerald-700 dark:border-[#2f5a42] dark:text-[#7dcea0]`;
    case "medium":
      return `${base} border-amber-700/40 text-amber-700 dark:border-[#5a4d20] dark:text-[#e8c547]`;
    case "hard":
      return `${base} border-red-700/40 text-red-700 dark:border-[#5a2f2f] dark:text-[#e88a8a]`;
    case "custom":
      return `${base} border-sky-700/40 text-sky-700 dark:border-[#2f3f5a] dark:text-[#8ab4e8]`;
    default:
      return `${base} border-slate-300 bg-slate-100 text-slate-500 dark:border-[#2a3441] dark:bg-[#243040] dark:text-[#9aa8b8]`;
  }
}

export default function ProblemPanel({ problem }: Props) {
  const testCases = problem.test_cases || [];
  const n = testCases.length;

  return (
    <section className={panel} aria-labelledby="problem-title">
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
        Constraints
      </h3>
      <ul className="m-0 list-disc py-0 pl-5 text-slate-500 dark:text-[#9aa8b8]">
        {(problem.constraints || []).map((c, i) => (
          <li key={`${i}-${c}`}>{c}</li>
        ))}
      </ul>

      <h3 className="mb-2 mt-5 text-[0.95rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
        Exemplos
      </h3>
      <div>
        {(problem.examples || []).map((ex, i) => (
          <div
            key={i}
            className="my-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#2a3441] dark:bg-[#0c1015]"
          >
            <h4 className="mb-2 mt-0 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
              Exemplo {i + 1}
            </h4>
            <div>
              <strong>Input</strong>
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
        Casos de teste
        <span className="ml-1.5 font-semibold normal-case tracking-normal text-slate-800 dark:text-[#e7ecf2]">
          ({n})
        </span>
      </h3>
      <div className="flex flex-col gap-2.5">
        {!n ? (
          <p className="text-[0.88rem] text-slate-500 dark:text-[#9aa8b8]">
            Nenhum caso de teste ainda. Use a seção 1b para gerar/aplicar.
          </p>
        ) : (
          testCases.map((tc, i) => (
            <div
              key={i}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-[#2a3441] dark:bg-[#0c1015]"
            >
              <h4 className="mb-1.5 mt-0 text-[0.82rem] text-slate-500 dark:text-[#9aa8b8]">
                Caso {i + 1}
              </h4>
              <div>
                <strong>Input</strong>
              </div>
              <pre className={preBlock}>{tc.input}</pre>
              <div>
                <strong>Expected</strong>
              </div>
              <pre className={preBlock}>{tc.expected_output}</pre>
            </div>
          ))
        )}
      </div>

      {problem.notes ? (
        <p className="mt-4 border-l-[3px] border-dojo-accent bg-dojo-accent/10 p-3 text-[0.92rem] text-slate-500 dark:text-[#9aa8b8]">
          {problem.notes}
        </p>
      ) : null}
      <p className="mt-4 text-[0.92rem] text-slate-500 dark:text-[#9aa8b8]">
        Assinatura sugerida:{" "}
        <code className="font-mono text-slate-900 dark:text-[#e7ecf2]">
          {problem.function_signature || ""}
        </code>
      </p>
    </section>
  );
}
