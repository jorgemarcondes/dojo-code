import { useMemo } from "react";
import type { SavedProblemSummary } from "../api/client";
import { useI18n } from "../i18n/context";
import { formatElapsed } from "../lib/format";
import { panel, panelTitle } from "../ui";

type Props = {
  problems: SavedProblemSummary[];
};

type ProgressStats = {
  total: number;
  completed: number;
  started: number;
  notStarted: number;
  testCaseCount: number;
  bestMs: number | null;
  averageMs: number | null;
};

function isCompleted(item: SavedProblemSummary): boolean {
  return (
    typeof item.completion_ms === "number" && Number.isFinite(item.completion_ms)
  );
}

function isStarted(item: SavedProblemSummary): boolean {
  if (isCompleted(item)) return true;
  if (item.started === true) return true;
  return typeof item.started_at === "string" && item.started_at.trim() !== "";
}

function summarizeProgress(problems: SavedProblemSummary[]): ProgressStats {
  let completed = 0;
  let started = 0;
  let notStarted = 0;
  let testCaseCount = 0;
  const completionTimes: number[] = [];

  for (const item of problems) {
    testCaseCount +=
      typeof item.test_case_count === "number" ? item.test_case_count : 0;

    if (isCompleted(item)) {
      completed += 1;
      completionTimes.push(item.completion_ms as number);
    } else if (isStarted(item)) {
      started += 1;
    } else {
      notStarted += 1;
    }
  }

  const bestMs =
    completionTimes.length > 0 ? Math.min(...completionTimes) : null;
  const averageMs =
    completionTimes.length > 0
      ? Math.round(
          completionTimes.reduce((sum, ms) => sum + ms, 0) /
            completionTimes.length
        )
      : null;

  return {
    total: problems.length,
    completed,
    started,
    notStarted,
    testCaseCount,
    bestMs,
    averageMs,
  };
}

export default function DashboardView({ problems }: Props) {
  const { t } = useI18n();
  const stats = useMemo(() => summarizeProgress(problems), [problems]);

  const completedPct =
    stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;
  const startedPct = stats.total > 0 ? (stats.started / stats.total) * 100 : 0;

  return (
    <section className={panel} aria-labelledby="dashboard-title">
      <h2 id="dashboard-title" className={panelTitle}>
        {t("dashboard.title")}
      </h2>
      <p className="-mt-1.5 mb-6 text-[0.95rem] text-slate-500 dark:text-[#9aa8b8]">
        {t("dashboard.subtitle")}
      </p>

      {stats.total === 0 ? (
        <p className="m-0 text-[0.95rem] text-slate-500 dark:text-[#9aa8b8]">
          {t("dashboard.empty")}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <p className="m-0 text-[0.95rem] text-slate-600 dark:text-[#c5d0dc]">
            {t("dashboard.libraryMeta", {
              challenges: stats.total,
              tests: stats.testCaseCount,
            })}
          </p>

          <div>
            <div
              className="flex h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-[#2a3441]"
              role="img"
              aria-label={t("dashboard.progressAria", {
                completed: stats.completed,
                started: stats.started,
                notStarted: stats.notStarted,
              })}
            >
              <span
                className="bg-dojo-pass transition-[width]"
                style={{ width: `${completedPct}%` }}
              />
              <span
                className="bg-dojo-accent/70 transition-[width]"
                style={{ width: `${startedPct}%` }}
              />
            </div>

            <dl className="mt-4 m-0 grid grid-cols-3 gap-3">
              <div>
                <dt className="m-0 text-[0.75rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
                  {t("dashboard.completed")}
                </dt>
                <dd className="m-0 mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#e7ecf2]">
                  {stats.completed}
                </dd>
              </div>
              <div>
                <dt className="m-0 text-[0.75rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
                  {t("dashboard.started")}
                </dt>
                <dd className="m-0 mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#e7ecf2]">
                  {stats.started}
                </dd>
              </div>
              <div>
                <dt className="m-0 text-[0.75rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
                  {t("dashboard.notStarted")}
                </dt>
                <dd className="m-0 mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#e7ecf2]">
                  {stats.notStarted}
                </dd>
              </div>
            </dl>
          </div>

          {stats.bestMs != null && stats.averageMs != null ? (
            <p className="m-0 flex flex-wrap items-baseline gap-x-6 gap-y-2 text-[0.95rem] text-slate-600 dark:text-[#c5d0dc]">
              <span>
                <span className="text-slate-500 dark:text-[#9aa8b8]">
                  {t("dashboard.bestTime")}
                </span>{" "}
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#e7ecf2]">
                  {formatElapsed(stats.bestMs)}
                </span>
              </span>
              <span>
                <span className="text-slate-500 dark:text-[#9aa8b8]">
                  {t("dashboard.averageTime")}
                </span>{" "}
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#e7ecf2]">
                  {formatElapsed(stats.averageMs)}
                </span>
              </span>
            </p>
          ) : (
            <p className="m-0 text-[0.9rem] text-slate-500 dark:text-[#9aa8b8]">
              {t("dashboard.noTimes")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
