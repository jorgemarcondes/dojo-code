import { NavLink } from "react-router-dom";
import type { SavedProblemSummary } from "../api/client";
import { useI18n } from "../i18n/context";
import { formatElapsed } from "../lib/format";
import { btnGhost, btnSm } from "../ui";
import StatusMessage from "./StatusMessage";

export type AppView = "dashboard" | "library" | "workspace";

type Props = {
  view: AppView;
  activeChallengeId: number | null;
  problems: SavedProblemSummary[];
  status: string;
  statusKind: "ok" | "error" | null;
  onRefresh: () => void;
};

const navItem =
  "block w-full rounded-md px-3 py-2 text-left text-[0.92rem] font-semibold transition no-underline";
const navActive =
  "bg-dojo-accent/15 text-slate-900 dark:bg-[#14352c] dark:text-[#e7ecf2]";
const navIdle =
  "text-slate-600 hover:bg-slate-200/70 dark:text-[#9aa8b8] dark:hover:bg-[#1a222c]";

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0 text-dojo-pass"
      aria-hidden="true"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

export default function Sidebar({
  view,
  activeChallengeId,
  problems,
  status,
  statusKind,
  onRefresh,
}: Props) {
  const { t } = useI18n();
  const empty = problems.length === 0;
  const libraryActive = view === "library" || view === "workspace";
  const showLibrary = libraryActive;

  return (
    <aside
      className="relative h-auto overflow-auto border-b border-slate-200 bg-slate-50 p-4 pb-6 dark:border-[#2a3441] dark:bg-[#171d25] md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r"
      aria-label={t("nav.aria")}
    >
      <nav className="mb-5" aria-label={t("nav.mainAria")}>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          <li>
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `${navItem} ${isActive ? navActive : navIdle}`
              }
            >
              {t("nav.dashboard")}
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/library"
              className={() =>
                `${navItem} ${libraryActive ? navActive : navIdle}`
              }
              aria-current={libraryActive ? "page" : undefined}
            >
              {t("nav.library")}
            </NavLink>
          </li>
        </ul>
      </nav>

      {showLibrary ? (
        <div aria-labelledby="library-title">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <h2
              id="library-title"
              className="m-0 text-base font-semibold tracking-wide text-slate-900 dark:text-[#e7ecf2]"
            >
              {t("nav.savedTitle")}
            </h2>
            <button
              type="button"
              className={`${btnGhost} ${btnSm}`}
              title={t("nav.refreshTitle")}
              onClick={onRefresh}
            >
              {t("nav.refresh")}
            </button>
          </div>
          <p className="mb-4 mt-0 text-[0.8rem] text-slate-500 dark:text-[#9aa8b8]">
            {t("nav.savedHint")}
          </p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
            {problems.map((item) => {
              const completionMs =
                typeof item.completion_ms === "number" &&
                Number.isFinite(item.completion_ms)
                  ? item.completion_ms
                  : null;
              const duration =
                completionMs != null ? formatElapsed(completionMs) : null;
              const selected = activeChallengeId === item.id;

              return (
                <li
                  key={item.id}
                  className={`rounded-md border p-2.5 transition ${
                    selected
                      ? "border-dojo-accent bg-dojo-accent/10 dark:border-dojo-accent/70 dark:bg-[#14352c]"
                      : "border-slate-200 bg-white hover:border-dojo-accent/50 dark:border-[#2a3441] dark:bg-[#0c1015] dark:hover:border-dojo-accent/40"
                  }`}
                  data-id={String(item.id)}
                  aria-current={selected ? "page" : undefined}
                >
                  <NavLink
                    to={`/challenges/${item.id}`}
                    className="m-0 block w-full cursor-pointer border-0 bg-transparent p-0 text-left no-underline"
                  >
                    <p className="m-0 break-words text-[0.88rem] font-semibold leading-snug text-slate-900 dark:text-[#e7ecf2]">
                      {item.title}
                    </p>
                    {duration != null ? (
                      <p
                        className="m-0 mt-1 flex items-center gap-1.5 text-[0.72rem] text-slate-500 dark:text-[#9aa8b8]"
                        title={t("nav.completedTitle", { duration })}
                        aria-label={t("nav.completedAria", { duration })}
                      >
                        <CheckIcon />
                        <span className="font-mono tabular-nums">{duration}</span>
                      </p>
                    ) : null}
                  </NavLink>
                </li>
              );
            })}
          </ul>
          {empty ? (
            <p className="mt-2 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
              {t("nav.empty")}
            </p>
          ) : null}
          <StatusMessage message={status} kind={statusKind} />
        </div>
      ) : null}
    </aside>
  );
}
