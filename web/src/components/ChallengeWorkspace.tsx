import type { Problem, RunResponse } from "@shared/types";
import type { Ref } from "react";
import { useI18n } from "../i18n/context";
import type { Theme } from "../lib/theme";
import { btnGhost, btnPrimary, btnSm, preBlock } from "../ui";
import AttemptTimer, { type AttemptTimerHandle } from "./AttemptTimer";
import CodeEditor from "./CodeEditor";
import ProblemPanel from "./ProblemPanel";
import StatusMessage from "./StatusMessage";

export type EditorSaveStatus = "idle" | "saving" | "saved" | "error";

type Props = {
  problem: Problem;
  code: string;
  theme: Theme;
  runStatus: string;
  runStatusKind: "ok" | "error" | null;
  results: RunResponse | null;
  running: boolean;
  savedId: number | null;
  editorSaveStatus: EditorSaveStatus;
  timerRef?: Ref<AttemptTimerHandle>;
  onCodeChange: (value: string) => void;
  onRun: () => void;
  onOpenTestCases: () => void;
  onOpenSettings: () => void;
  onAttemptStarted?: () => void;
};

/** Clear gear/cog (not a sun/rays icon). */
function GearIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.998 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export default function ChallengeWorkspace({
  problem,
  code,
  theme,
  runStatus,
  runStatusKind,
  results,
  running,
  savedId,
  editorSaveStatus,
  timerRef,
  onCodeChange,
  onRun,
  onOpenTestCases,
  onOpenSettings,
  onAttemptStarted,
}: Props) {
  const { t } = useI18n();

  const saveStatusLabel =
    editorSaveStatus === "saving"
      ? t("editor.saving")
      : editorSaveStatus === "saved"
        ? t("editor.saved")
        : editorSaveStatus === "error"
          ? t("editor.saveFailed")
          : null;

  return (
    <div className="flex min-h-[calc(100vh-11rem)] flex-col gap-3 lg:h-[calc(100vh-9rem)] lg:min-h-0 lg:flex-row lg:gap-0 lg:overflow-hidden lg:rounded-lg lg:border lg:border-slate-200 lg:bg-white dark:lg:border-[#2a3441] dark:lg:bg-[#171d25]">
      <section
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border border-slate-200 bg-white dark:border-[#2a3441] dark:bg-[#171d25] lg:border-0 lg:border-r"
        aria-label={t("workspace.statementPane")}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-[#2a3441]">
          <p className="m-0 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            {t("workspace.statement")}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <AttemptTimer
              ref={timerRef}
              resetKey={savedId ?? problem.title}
              onStarted={onAttemptStarted}
            />
            <button
              type="button"
              className={`${btnGhost} ${btnSm}`}
              onClick={onOpenTestCases}
            >
              {t("workspace.addTestCases")}
            </button>
            <button
              type="button"
              className={`${btnGhost} ${btnSm} px-2`}
              title={t("settings.openTitle")}
              aria-label={t("settings.openTitle")}
              onClick={onOpenSettings}
            >
              <GearIcon />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <ProblemPanel problem={problem} embedded />
        </div>
      </section>

      <section
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border border-slate-200 bg-white dark:border-[#2a3441] dark:bg-[#171d25] lg:border-0"
        aria-label={t("workspace.editorPane")}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-[#2a3441]">
          <p className="m-0 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            {t("workspace.code")}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {savedId != null && saveStatusLabel ? (
              <span
                className={
                  editorSaveStatus === "error"
                    ? "text-[0.78rem] text-dojo-danger"
                    : "text-[0.78rem] text-slate-500 dark:text-[#9aa8b8]"
                }
                aria-live="polite"
              >
                {saveStatusLabel}
              </span>
            ) : null}
            <button
              type="button"
              className={btnPrimary}
              disabled={running}
              onClick={onRun}
            >
              {t("editor.run")}
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden p-2 sm:p-3">
          <CodeEditor
            value={code}
            onChange={onCodeChange}
            theme={theme}
            className="h-full min-h-[280px] [&_.cm-editor]:h-full [&_.cm-scroller]:min-h-[280px]"
          />
        </div>
        <div className="max-h-[40%] shrink-0 overflow-y-auto border-t border-slate-200 px-3 py-2 dark:border-[#2a3441]">
          <StatusMessage message={runStatus} kind={runStatusKind} />
          {results ? (
            <div className="mt-2 flex flex-col gap-2.5 pb-2">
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
                    className={`rounded-md border bg-slate-50 p-3 dark:bg-[#0c1015] ${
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
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
