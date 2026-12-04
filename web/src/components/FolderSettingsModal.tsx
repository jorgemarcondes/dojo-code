import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { DeleteFolderMode, Folder, SavedProblemSummary } from "../api/client";
import { useI18n } from "../i18n/context";
import { btnDanger, btnGhost, btnPrimary, fieldLabel } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  open: boolean;
  folder: Folder | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  status: string;
  statusKind: "ok" | "error" | null;
  saving: boolean;
  onClose: () => void;
  onRename: (name: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: (mode: DeleteFolderMode) => void;
  folderProblems: SavedProblemSummary[];
  onMoveFolderProblem: (
    problemId: number,
    direction: "up" | "down"
  ) => void;
};

const textInput =
  "w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-[0.95rem] text-slate-900 focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-[#3d9a7a] dark:border-[#2a3441] dark:bg-[#0c1015] dark:text-[#e7ecf2]";

const radioCard =
  "flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 px-3 py-2.5 text-sm text-slate-700 transition hover:border-slate-300 dark:border-[#2a3441] dark:text-[#c7d0db] dark:hover:border-[#405061]";

export default function FolderSettingsModal({
  open,
  folder,
  canMoveUp,
  canMoveDown,
  status,
  statusKind,
  saving,
  onClose,
  onRename,
  onMoveUp,
  onMoveDown,
  onDelete,
  folderProblems,
  onMoveFolderProblem,
}: Props) {
  const { t } = useI18n();
  const [draftName, setDraftName] = useState(folder?.name ?? "");
  const [deleteMode, setDeleteMode] =
    useState<DeleteFolderMode>("move-to-root");
  const inputRef = useRef<HTMLInputElement>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  useEffect(() => {
    if (!open) return;
    setDraftName(folder?.name ?? "");
    setDeleteMode("move-to-root");
  }, [open, folder]);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  if (!open || !folder || !portalTarget) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/60 p-4 sm:p-8"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-settings-title"
        className="relative z-[1001] my-4 w-full max-w-3xl rounded-lg border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2a3441] dark:bg-[#171d25]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="folder-settings-title"
              className="m-0 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]"
            >
              {t("folderSettings.title")}
            </h2>
            <p className="m-0 mt-1 text-sm text-slate-500 dark:text-[#9aa8b8]">
              {folder.name}
            </p>
          </div>
          <button
            type="button"
            className={`${btnGhost} px-2.5 py-1.5 text-sm`}
            onClick={onClose}
          >
            {t("modal.close")}
          </button>
        </div>

        <section aria-labelledby="folder-settings-rename-heading">
          <h3
            id="folder-settings-rename-heading"
            className="m-0 mb-3 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("folderSettings.renameSection")}
          </h3>
          <label className={fieldLabel} htmlFor="folder-settings-name">
            {t("folderSettings.nameLabel")}
          </label>
          <input
            ref={inputRef}
            id="folder-settings-name"
            className={textInput}
            type="text"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onRename(draftName);
              }
            }}
          />
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              className={btnPrimary}
              disabled={saving || !draftName.trim()}
              onClick={() => onRename(draftName)}
            >
              {t("folderSettings.renameAction")}
            </button>
          </div>
        </section>

        <section
          className="mt-6 border-t border-slate-200 pt-5 dark:border-[#2a3441]"
          aria-labelledby="folder-settings-order-heading"
        >
          <h3
            id="folder-settings-order-heading"
            className="m-0 mb-2 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("folderSettings.orderSection")}
          </h3>
          <p className="m-0 mb-3 text-sm text-slate-500 dark:text-[#9aa8b8]">
            {t("folderSettings.orderHint")}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className={btnGhost}
              disabled={saving || !canMoveUp}
              onClick={onMoveUp}
            >
              {t("folderSettings.moveUp")}
            </button>
            <button
              type="button"
              className={btnGhost}
              disabled={saving || !canMoveDown}
              onClick={onMoveDown}
            >
              {t("folderSettings.moveDown")}
            </button>
          </div>
        </section>

        <section
          className="mt-6 border-t border-slate-200 pt-5 dark:border-[#2a3441]"
          aria-labelledby="folder-settings-items-heading"
        >
          <h3
            id="folder-settings-items-heading"
            className="m-0 mb-2 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("folderSettings.itemsSection")}
          </h3>
          <p className="m-0 mb-3 text-sm text-slate-500 dark:text-[#9aa8b8]">
            {t("folderSettings.itemsHint")}
          </p>
          {folderProblems.length === 0 ? (
            <p className="m-0 rounded-md border border-dashed border-slate-300 px-3 py-3 text-sm text-slate-500 dark:border-[#2a3441] dark:text-[#9aa8b8]">
              {t("folderSettings.itemsEmpty")}
            </p>
          ) : (
            <ul className="m-0 flex max-h-[300px] list-none flex-col gap-2 overflow-y-auto p-0">
              {folderProblems.map((problem, index) => (
                <li
                  key={problem.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2.5 dark:border-[#2a3441]"
                >
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-medium text-slate-900 dark:text-[#e7ecf2]">
                      {problem.title}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      className={btnGhost}
                      disabled={saving || index === 0}
                      onClick={() => onMoveFolderProblem(problem.id, "up")}
                    >
                      {t("folderSettings.moveUp")}
                    </button>
                    <button
                      type="button"
                      className={btnGhost}
                      disabled={saving || index === folderProblems.length - 1}
                      onClick={() => onMoveFolderProblem(problem.id, "down")}
                    >
                      {t("folderSettings.moveDown")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <StatusMessage message={status} kind={statusKind} />

        <section
          className="mt-6 border-t border-slate-200 pt-5 dark:border-[#2a3441]"
          aria-labelledby="folder-settings-danger-heading"
        >
          <h3
            id="folder-settings-danger-heading"
            className="m-0 mb-2 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("folderSettings.deleteSection")}
          </h3>
          <p className="m-0 mb-3 text-sm text-slate-500 dark:text-[#9aa8b8]">
            {t("folderSettings.deleteHint")}
          </p>
          <div className="flex flex-col gap-2">
            <label className={radioCard}>
              <input
                type="radio"
                name="folder-delete-mode"
                value="move-to-root"
                checked={deleteMode === "move-to-root"}
                onChange={() => setDeleteMode("move-to-root")}
              />
              <span>{t("folderSettings.deleteMoveToRoot")}</span>
            </label>
            <label className={radioCard}>
              <input
                type="radio"
                name="folder-delete-mode"
                value="delete-challenges"
                checked={deleteMode === "delete-challenges"}
                onChange={() => setDeleteMode("delete-challenges")}
              />
              <span>{t("folderSettings.deleteWithChallenges")}</span>
            </label>
          </div>
          <button
            type="button"
            className={`${btnDanger} mt-4`}
            disabled={saving}
            onClick={() => onDelete(deleteMode)}
          >
            {t("folderSettings.deleteAction")}
          </button>
        </section>
      </div>
    </div>,
    portalTarget
  );
}
