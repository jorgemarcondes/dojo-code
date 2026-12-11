import {
  Fragment,
  useMemo,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { NavLink } from "react-router-dom";
import type { Folder, SavedProblemSummary } from "../api/client";
import { useI18n } from "../i18n/context";
import { formatElapsed } from "../lib/format";
import { btnGhost, btnSm } from "../ui";
import ConfirmChallengeMoveModal from "./ConfirmChallengeMoveModal";
import FolderSettingsModal from "./FolderSettingsModal";
import StatusMessage from "./StatusMessage";

export type AppView = "dashboard" | "library" | "workspace";

type Props = {
  view: AppView;
  activeChallengeId: number | null;
  problems: SavedProblemSummary[];
  folders: Folder[];
  status: string;
  statusKind: "ok" | "error" | null;
  onRefresh: () => void;
  onCreateFolder: () => void;
  folderSettingsStatus: string;
  folderSettingsStatusKind: "ok" | "error" | null;
  folderSettingsSaving: boolean;
  onRenameFolder: (folderId: number, name: string) => void;
  onMoveFolder: (folderId: number, direction: "up" | "down") => void;
  onDeleteFolder: (
    folderId: number,
    mode: "delete-challenges" | "move-to-root"
  ) => void;
  onMoveProblem: (problemId: number, folderId: number | null) => Promise<void> | void;
  onReorderProblems: (folderId: number | null, orderedIds: number[]) => Promise<void> | void;
};

type PendingMove = {
  problemId: number;
  sourceFolderName: string | null;
  destinationFolderId: number;
  destinationFolderName: string | null;
};

const navItem =
  "block w-full rounded-md px-3 py-2 text-left text-[0.92rem] font-semibold transition no-underline";
const navActive =
  "bg-dojo-accent/15 text-slate-900 dark:bg-[#14352c] dark:text-[#e7ecf2]";
const navIdle =
  "text-slate-600 hover:bg-slate-200/70 dark:text-[#9aa8b8] dark:hover:bg-[#1a222c]";

const PROBLEM_DRAG_TYPE = "application/x-dojo-problem-id";
const DROP_INDICATOR_BASE =
  "h-2 rounded-full transition before:block before:h-[2px] before:w-full before:rounded-full";
const DROP_INDICATOR_ACTIVE =
  "bg-dojo-accent/15 before:bg-dojo-accent dark:bg-[#14352c] dark:before:bg-dojo-accent";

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

function FolderPlusIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path d="M2.5 4.5h4l1.2 1.5H13.5v6.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" />
      <path d="M8 8v4M6 10h4" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
      aria-hidden="true"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3"
      aria-hidden="true"
    >
      <path d="M6.3 2.5h3.4l.35 1.48 1.32.55 1.3-.77 1.7 1.7-.77 1.3.55 1.32 1.48.35v3.4l-1.48.35-.55 1.32.77 1.3-1.7 1.7-1.3-.77-1.32.55-.35 1.48H6.3l-.35-1.48-1.32-.55-1.3.77-1.7-1.7.77-1.3-.55-1.32L1.37 9.9V6.5l1.48-.35.55-1.32-.77-1.3 1.7-1.7 1.3.77 1.32-.55.35-1.48Z" />
      <path d="M8 10.5A2.5 2.5 0 1 0 8 5.5a2.5 2.5 0 0 0 0 5Z" />
    </svg>
  );
}

function problemFolderId(item: SavedProblemSummary): number | null {
  return typeof item.folder_id === "number" &&
    Number.isInteger(item.folder_id) &&
    item.folder_id > 0
    ? item.folder_id
    : null;
}

function challengeProgress(item: SavedProblemSummary): {
  started: boolean;
  completed: boolean;
  completionMs: number | null;
} {
  const completionMs =
    typeof item.completion_ms === "number" && Number.isFinite(item.completion_ms)
      ? item.completion_ms
      : null;
  const completed = completionMs != null;
  const started =
    completed ||
    item.started === true ||
    (typeof item.started_at === "string" && item.started_at.trim() !== "");
  return { started, completed, completionMs };
}

function ProgressChecks({
  started,
  completed,
  duration,
}: {
  started: boolean;
  completed: boolean;
  duration: string | null;
}) {
  const { t } = useI18n();
  if (!started && !completed) return null;

  const count = completed ? 2 : 1;
  const title = completed
    ? duration
      ? t("nav.completedTitle", { duration })
      : t("nav.completedPlainTitle")
    : t("nav.startedTitle");
  const aria = completed
    ? duration
      ? t("nav.completedAria", { duration })
      : t("nav.completedPlainAria")
    : t("nav.startedAria");

  return (
    <span
      className="mt-0.5 inline-flex shrink-0 items-center gap-px text-dojo-pass"
      title={title}
      aria-label={aria}
    >
      {Array.from({ length: count }, (_, index) => (
        <CheckIcon key={index} />
      ))}
    </span>
  );
}

function ChallengeItem({
  item,
  selected,
  onDragStart,
  children,
}: {
  item: SavedProblemSummary;
  selected: boolean;
  onDragStart: (event: DragEvent, problemId: number) => void;
  children?: ReactNode;
}) {
  const { started, completed, completionMs } = challengeProgress(item);
  const duration = completionMs != null ? formatElapsed(completionMs) : null;

  return (
    <li
      className={`rounded-md border p-2.5 transition ${
        selected
          ? "border-dojo-accent bg-dojo-accent/10 dark:border-dojo-accent/70 dark:bg-[#14352c]"
          : "border-slate-200 bg-white hover:border-dojo-accent/50 dark:border-[#2a3441] dark:bg-[#0c1015] dark:hover:border-dojo-accent/40"
      }`}
      data-id={String(item.id)}
      draggable
      onDragStart={(event) => onDragStart(event, item.id)}
      aria-current={selected ? "page" : undefined}
    >
      <NavLink
        to={`/challenges/${item.id}`}
        className="m-0 block w-full cursor-pointer border-0 bg-transparent p-0 text-left no-underline"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="m-0 min-w-0 flex-1 break-words text-[0.88rem] font-semibold leading-snug text-slate-900 dark:text-[#e7ecf2]">
            {item.title}
          </p>
          <ProgressChecks
            started={started}
            completed={completed}
            duration={duration}
          />
        </div>
        {duration != null ? (
          <p className="m-0 mt-1 font-mono text-[0.72rem] tabular-nums text-slate-500 dark:text-[#9aa8b8]">
            {duration}
          </p>
        ) : null}
      </NavLink>
      {children}
    </li>
  );
}

function DropIndicator({
  active,
  onDragOver,
  onDrop,
  onDragLeave,
}: {
  active: boolean;
  onDragOver: (event: DragEvent) => void;
  onDrop: (event: DragEvent) => void;
  onDragLeave: () => void;
}) {
  return (
    <li
      className={`${DROP_INDICATOR_BASE} ${active ? DROP_INDICATOR_ACTIVE : "before:bg-transparent"}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragLeave={onDragLeave}
      aria-hidden="true"
    />
  );
}

export default function Sidebar({
  view,
  activeChallengeId,
  problems,
  folders,
  status,
  statusKind,
  onRefresh,
  onCreateFolder,
  folderSettingsStatus,
  folderSettingsStatusKind,
  folderSettingsSaving,
  onRenameFolder,
  onMoveFolder,
  onDeleteFolder,
  onMoveProblem,
  onReorderProblems,
}: Props) {
  const { t } = useI18n();
  const empty = problems.length === 0 && folders.length === 0;
  const libraryActive = view === "library" || view === "workspace";
  const showLibrary = libraryActive;

  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [settingsFolderId, setSettingsFolderId] = useState<number | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  const folderIdSet = useMemo(
    () => new Set(folders.map((f) => f.id)),
    [folders]
  );

  const rootProblems = useMemo(
    () =>
      problems.filter((p) => {
        const folderId = problemFolderId(p);
        return folderId == null || !folderIdSet.has(folderId);
      }),
    [problems, folderIdSet]
  );

  const problemsByFolder = useMemo(() => {
    const map = new Map<number, SavedProblemSummary[]>();
    for (const folder of folders) {
      map.set(folder.id, []);
    }
    for (const problem of problems) {
      const folderId = problemFolderId(problem);
      if (folderId == null) continue;
      const list = map.get(folderId);
      if (list) list.push(problem);
    }
    return map;
  }, [folders, problems]);

  const settingsFolder =
    folders.find((folder) => folder.id === settingsFolderId) ?? null;
  const settingsFolderIndex = settingsFolder
    ? folders.findIndex((folder) => folder.id === settingsFolder.id)
    : -1;

  function isFolderOpen(folderId: number): boolean {
    return collapsed[folderId] !== true;
  }

  function toggleFolder(folderId: number) {
    setCollapsed((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  }

  function handleProblemDragStart(event: DragEvent, problemId: number) {
    event.dataTransfer.setData(PROBLEM_DRAG_TYPE, String(problemId));
    event.dataTransfer.setData("text/plain", String(problemId));
    event.dataTransfer.effectAllowed = "move";
  }

  function readDraggedProblemId(event: DragEvent): number | null {
    const raw =
      event.dataTransfer.getData(PROBLEM_DRAG_TYPE) ||
      event.dataTransfer.getData("text/plain");
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  function allowDrop(event: DragEvent, targetKey: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverTarget !== targetKey) {
      setDragOverTarget(targetKey);
    }
  }

  function clearDropTarget() {
    setDragOverTarget(null);
  }

  function reorderIds(
    ids: number[],
    problemId: number,
    insertIndex: number
  ): number[] {
    const currentIndex = ids.indexOf(problemId);
    if (currentIndex === -1) return ids;
    const next = [...ids];
    next.splice(currentIndex, 1);
    const boundedIndex = Math.max(0, Math.min(insertIndex, next.length));
    next.splice(boundedIndex, 0, problemId);
    return next;
  }

  async function handleDropAtIndex(
    event: DragEvent,
    folderId: number | null,
    orderedItems: SavedProblemSummary[],
    insertIndex: number
  ) {
    event.preventDefault();
    event.stopPropagation();
    clearDropTarget();

    const problemId = readDraggedProblemId(event);
    if (problemId == null) return;

    const current = problems.find((p) => p.id === problemId);
    if (!current) return;

    const currentFolderId = problemFolderId(current);
    const containerIds = orderedItems.map((item) => item.id);

    if (currentFolderId !== folderId) {
      const nextIds = [
        ...containerIds.slice(0, insertIndex),
        problemId,
        ...containerIds.slice(insertIndex),
      ];
      await onMoveProblem(problemId, folderId);
      await onReorderProblems(folderId, nextIds);
      return;
    }

    const reorderedIds = reorderIds(containerIds, problemId, insertIndex);
    if (
      reorderedIds.length === containerIds.length &&
      reorderedIds.every((id, index) => id === containerIds[index])
    ) {
      return;
    }
    await onReorderProblems(folderId, reorderedIds);
  }

  async function handleMoveFolderProblemInModal(
    folderId: number,
    problemId: number,
    direction: "up" | "down"
  ) {
    const folderProblems = problemsByFolder.get(folderId) ?? [];
    const currentIndex = folderProblems.findIndex((problem) => problem.id === problemId);
    if (currentIndex === -1) return;
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= folderProblems.length) return;
    const next = [...folderProblems];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, moved);
    await onReorderProblems(
      folderId,
      next.map((problem) => problem.id)
    );
  }

  function handleDropOnFolder(event: DragEvent, folderId: number) {
    event.preventDefault();
    clearDropTarget();
    const problemId = readDraggedProblemId(event);
    if (problemId == null) return;
    const current = problems.find((p) => p.id === problemId);
    if (!current || problemFolderId(current) === folderId) return;

    const sourceFolderId = problemFolderId(current);
    if (sourceFolderId != null) {
      const sourceFolder =
        folders.find((folder) => folder.id === sourceFolderId) ?? null;
      const destinationFolder =
        folders.find((folder) => folder.id === folderId) ?? null;
      setPendingMove({
        problemId,
        sourceFolderName: sourceFolder?.name ?? null,
        destinationFolderId: folderId,
        destinationFolderName: destinationFolder?.name ?? null,
      });
      return;
    }

    onMoveProblem(problemId, folderId);
  }

  function handleDropOnRoot(event: DragEvent) {
    event.preventDefault();
    clearDropTarget();
    const problemId = readDraggedProblemId(event);
    if (problemId == null) return;
    const current = problems.find((p) => p.id === problemId);
    if (!current || problemFolderId(current) == null) return;
    onMoveProblem(problemId, null);
  }

  const rootDropActive = dragOverTarget === "root";
  const pendingMoveProblem =
    pendingMove != null
      ? problems.find((problem) => problem.id === pendingMove.problemId) ?? null
      : null;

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
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={`${btnGhost} ${btnSm} !px-2`}
                title={t("nav.newFolderTitle")}
                aria-label={t("nav.newFolderTitle")}
                onClick={onCreateFolder}
              >
                <FolderPlusIcon />
              </button>
              <button
                type="button"
                className={`${btnGhost} ${btnSm}`}
                title={t("nav.refreshTitle")}
                onClick={onRefresh}
              >
                {t("nav.refresh")}
              </button>
            </div>
          </div>
          <p className="mb-4 mt-0 text-[0.8rem] text-slate-500 dark:text-[#9aa8b8]">
            {t("nav.savedHint")}
          </p>

          <div className="flex flex-col gap-3">
            {folders.map((folder) => {
              const open = isFolderOpen(folder.id);
              const folderProblems = problemsByFolder.get(folder.id) ?? [];
              const dropKey = `folder:${folder.id}`;
              const dropActive = dragOverTarget === dropKey;

              return (
                <div
                  key={folder.id}
                  className={`rounded-md border transition ${
                    dropActive
                      ? "border-dojo-accent bg-dojo-accent/10 dark:border-dojo-accent/70 dark:bg-[#14352c]/50"
                      : "border-slate-200 dark:border-[#2a3441]"
                  }`}
                  onDragOver={(event) => allowDrop(event, dropKey)}
                  onDragLeave={(event) => {
                    if (
                      event.currentTarget.contains(event.relatedTarget as Node)
                    ) {
                      return;
                    }
                    if (dragOverTarget === dropKey) clearDropTarget();
                  }}
                  onDrop={(event) => handleDropOnFolder(event, folder.id)}
                  aria-label={t("nav.dropOnFolder")}
                >
                  <div className="flex items-center gap-0.5 px-1 py-1">
                    <button
                      type="button"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 dark:text-[#9aa8b8] dark:hover:bg-[#1a222c]"
                      title={
                        open ? t("nav.collapseFolder") : t("nav.expandFolder")
                      }
                      aria-expanded={open}
                      aria-label={
                        open ? t("nav.collapseFolder") : t("nav.expandFolder")
                      }
                      onClick={() => toggleFolder(folder.id)}
                    >
                      <ChevronIcon open={open} />
                    </button>
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left text-[0.84rem] font-semibold text-slate-800 hover:bg-slate-200/50 dark:text-[#e7ecf2] dark:hover:bg-[#1a222c]"
                      onClick={() => toggleFolder(folder.id)}
                    >
                      {folder.name}
                      <span className="ml-1.5 font-normal text-slate-400 dark:text-[#6b7785]">
                        ({folderProblems.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:text-[#6b7785] dark:hover:bg-[#1a222c] dark:hover:text-[#e7ecf2]"
                      title={t("nav.folderSettings")}
                      aria-label={t("nav.folderSettings")}
                      onClick={() => setSettingsFolderId(folder.id)}
                    >
                      <GearIcon />
                    </button>
                  </div>
                  {open ? (
                    <ul className="m-0 flex list-none flex-col gap-1.5 px-2 pb-2 pt-0">
                      {folderProblems.map((item) => (
                        <Fragment key={item.id}>
                          <ChallengeItem
                            item={item}
                            selected={activeChallengeId === item.id}
                            onDragStart={handleProblemDragStart}
                          />
                        </Fragment>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}

            <div
              className={`rounded-md transition ${
                rootDropActive
                  ? "border border-dashed border-dojo-accent bg-dojo-accent/10 p-1 dark:border-dojo-accent/70 dark:bg-[#14352c]/50"
                  : folders.length > 0
                    ? "border border-transparent p-0"
                    : ""
              }`}
              onDragOver={(event) => allowDrop(event, "root")}
              onDragLeave={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node)) {
                  return;
                }
                if (dragOverTarget === "root") clearDropTarget();
              }}
              onDrop={handleDropOnRoot}
              aria-label={t("nav.dropOnRoot")}
            >
              {folders.length > 0 && rootProblems.length > 0 ? (
                <p className="mb-2 mt-0 px-0.5 text-[0.72rem] font-medium uppercase tracking-wide text-slate-400 dark:text-[#6b7785]">
                  {t("nav.rootLabel")}
                </p>
              ) : null}
              <ul
                className="m-0 flex list-none flex-col gap-2 p-0"
                aria-live="polite"
              >
                <DropIndicator
                  active={dragOverTarget === "root:index:0"}
                  onDragOver={(event) => allowDrop(event, "root:index:0")}
                  onDrop={(event) => {
                    void handleDropAtIndex(event, null, rootProblems, 0);
                  }}
                  onDragLeave={() => {
                    if (dragOverTarget === "root:index:0") clearDropTarget();
                  }}
                />
                {rootProblems.map((item, index) => (
                  <Fragment key={item.id}>
                    <ChallengeItem
                      item={item}
                      selected={activeChallengeId === item.id}
                      onDragStart={handleProblemDragStart}
                    />
                    <DropIndicator
                      active={dragOverTarget === `root:index:${index + 1}`}
                      onDragOver={(event) =>
                        allowDrop(event, `root:index:${index + 1}`)
                      }
                      onDrop={(event) => {
                        void handleDropAtIndex(
                          event,
                          null,
                          rootProblems,
                          index + 1
                        );
                      }}
                      onDragLeave={() => {
                        if (dragOverTarget === `root:index:${index + 1}`) {
                          clearDropTarget();
                        }
                      }}
                    />
                  </Fragment>
                ))}
              </ul>
            </div>
          </div>

          <FolderSettingsModal
            open={settingsFolder != null}
            folder={settingsFolder}
            canMoveUp={settingsFolderIndex > 0}
            canMoveDown={
              settingsFolderIndex !== -1 && settingsFolderIndex < folders.length - 1
            }
            status={folderSettingsStatus}
            statusKind={folderSettingsStatusKind}
            saving={folderSettingsSaving}
            onClose={() => setSettingsFolderId(null)}
            onRename={(name) => {
              if (settingsFolder) {
                onRenameFolder(settingsFolder.id, name);
              }
            }}
            onMoveUp={() => {
              if (settingsFolder) {
                onMoveFolder(settingsFolder.id, "up");
              }
            }}
            onMoveDown={() => {
              if (settingsFolder) {
                onMoveFolder(settingsFolder.id, "down");
              }
            }}
            onDelete={(mode) => {
              if (settingsFolder) {
                onDeleteFolder(settingsFolder.id, mode);
              }
            }}
            folderProblems={settingsFolder ? problemsByFolder.get(settingsFolder.id) ?? [] : []}
            onMoveFolderProblem={(problemId, direction) => {
              if (settingsFolder) {
                void handleMoveFolderProblemInModal(settingsFolder.id, problemId, direction);
              }
            }}
          />

          <ConfirmChallengeMoveModal
            open={pendingMove != null}
            challengeTitle={pendingMoveProblem?.title ?? t("moveConfirm.defaultChallenge")}
            sourceFolderName={pendingMove?.sourceFolderName}
            destinationFolderName={pendingMove?.destinationFolderName}
            onCancel={() => setPendingMove(null)}
            onConfirm={() => {
              if (!pendingMove) return;
              void onMoveProblem(
                pendingMove.problemId,
                pendingMove.destinationFolderId
              );
              setPendingMove(null);
            }}
          />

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
