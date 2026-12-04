import type { RunResponse } from "@shared/types";
import { useI18n } from "../i18n/context";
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
  const { t } = useI18n();

  return (
    <section className={panel} aria-labelledby="editor-title">
      <h2 id="editor-title" className={panelTitle}>
        {t("editor.title")}
      </h2>
      <label className={fieldLabel} htmlFor="code-editor">
        {t("editor.codeLabel")}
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
          {t("editor.run")}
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
              {results.failed === 0
                ? t("editor.summaryPass", {
                    passed: results.passed,
                    total: results.total,
                  })
                : t("editor.summaryFail", {
                    passed: results.passed,
                    total: results.total,
                    failed: results.failed,
                  })}
            </p>
            {results.results.map((r) => {
              const label = r.passed
                ? t("editor.pass")
                : r.timed_out
                  ? t("editor.timeout")
                  : t("editor.fail");
              return (
                <div
                  key={r.index}
                  className={`rounded-md border bg-slate-50 p-3.5 dark:bg-[#0c1015] ${
                    r.passed ? "border-[#3d9a7a]" : "border-[#d46565]"
                  }`}
                >
                  <div className="mb-1.5 flex justify-between gap-2 font-semibold">
                    <span>{t("editor.case", { n: r.index + 1 })}</span>
                    <span
                      className={
                        r.passed ? "text-dojo-pass" : "text-dojo-fail"
                      }
                    >
                      {label}
                    </span>
                  </div>
                  <div>
                    <strong>{t("editor.input")}</strong>
                  </div>
                  <pre className={preBlock}>{r.input}</pre>
                  <div>
                    <strong>{t("editor.expected")}</strong>
                  </div>
                  <pre className={preBlock}>{r.expected_output}</pre>
                  <div>
                    <strong>{t("editor.actual")}</strong>
                  </div>
                  <pre className={preBlock}>
                    {r.actual_output || t("editor.emptyActual")}
                  </pre>
                  {r.error ? (
                    <>
                      <div>
                        <strong>{t("editor.error")}</strong>
                      </div>
                      <pre className={preBlock}>{r.error}</pre>
                    </>
                  ) : null}
                  {r.diff && !r.passed ? (
                    <>
                      <div>
                        <strong>{t("editor.diff")}</strong>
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
