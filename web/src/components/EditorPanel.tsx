import type { RunResponse } from "@shared/types";
import {
  btnPrimary,
  fieldLabel,
  panel,
  panelTitle,
  preBlock,
  textarea,
} from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  code: string;
  runStatus: string;
  runStatusKind: "ok" | "error" | null;
  results: RunResponse | null;
  running: boolean;
  onCodeChange: (value: string) => void;
  onRun: () => void;
};

export default function EditorPanel({
  code,
  runStatus,
  runStatusKind,
  results,
  running,
  onCodeChange,
  onRun,
}: Props) {
  return (
    <section className={panel} aria-labelledby="editor-title">
      <h2 id="editor-title" className={panelTitle}>
        2. Solução TypeScript
      </h2>
      <label className={fieldLabel} htmlFor="code-editor">
        Código (lê stdin, escreve stdout)
      </label>
      <textarea
        id="code-editor"
        className={textarea}
        rows={18}
        spellCheck={false}
        value={code}
        onChange={(e) => onCodeChange(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button
          type="button"
          className={btnPrimary}
          disabled={running}
          onClick={onRun}
        >
          Rodar testes
        </button>
      </div>
      <StatusMessage message={runStatus} kind={runStatusKind} />
      <div className="mt-4 flex flex-col gap-2.5">
        {results ? (
          <>
            <p
              className={
                results.failed === 0
                  ? "m-0 text-sm text-dojo-pass"
                  : "m-0 text-sm text-dojo-danger"
              }
            >
              {results.passed}/{results.total} testes passaram
              {results.failed ? ` (${results.failed} falharam)` : ""}
            </p>
            {results.results.map((r) => {
              const label = r.passed
                ? "PASS"
                : r.timed_out
                  ? "TIMEOUT"
                  : "FAIL";
              return (
                <div
                  key={r.index}
                  className={`rounded-md border bg-slate-50 p-3.5 dark:bg-[#0c1015] ${
                    r.passed
                      ? "border-dojo-pass/50"
                      : "border-dojo-fail/50"
                  }`}
                >
                  <div className="mb-1.5 flex justify-between gap-2 font-semibold">
                    <span>Caso #{r.index + 1}</span>
                    <span
                      className={
                        r.passed ? "text-dojo-pass" : "text-dojo-fail"
                      }
                    >
                      {label}
                    </span>
                  </div>
                  <div>
                    <strong>Input</strong>
                  </div>
                  <pre className={preBlock}>{r.input}</pre>
                  <div>
                    <strong>Esperado</strong>
                  </div>
                  <pre className={preBlock}>{r.expected_output}</pre>
                  <div>
                    <strong>Obtido</strong>
                  </div>
                  <pre className={preBlock}>{r.actual_output || "(vazio)"}</pre>
                  {r.error ? (
                    <>
                      <div>
                        <strong>Erro</strong>
                      </div>
                      <pre className={preBlock}>{r.error}</pre>
                    </>
                  ) : null}
                  {r.diff && !r.passed ? (
                    <>
                      <div>
                        <strong>Diff</strong>
                      </div>
                      <pre className={preBlock}>{r.diff}</pre>
                    </>
                  ) : null}
                </div>
              );
            })}
          </>
        ) : null}
      </div>
    </section>
  );
}
