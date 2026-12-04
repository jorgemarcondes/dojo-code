import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/context";
import { btnDanger, btnGhost, btnPrimary, fieldLabel } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  open: boolean;
  title: string;
  status: string;
  statusKind: "ok" | "error" | null;
  saving: boolean;
  onClose: () => void;
  onSaveTitle: (title: string) => void;
  onDelete: () => void;
};

const textInput =
  "w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-[0.95rem] text-slate-900 focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-[#3d9a7a] dark:border-[#2a3441] dark:bg-[#0c1015] dark:text-[#e7ecf2]";

export default function ChallengeSettingsModal({
  open,
  title,
  status,
  statusKind,
  saving,
  onClose,
  onSaveTitle,
  onDelete,
}: Props) {
  const { t } = useI18n();
  const [draftTitle, setDraftTitle] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraftTitle(title);
  }, [open, title]);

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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-settings-title"
        className="my-4 w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3441] dark:bg-[#171d25]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2
            id="challenge-settings-title"
            className="m-0 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]"
          >
            {t("settings.title")}
          </h2>
          <button
            type="button"
            className={`${btnGhost} px-2.5 py-1.5 text-sm`}
            onClick={onClose}
          >
            {t("modal.close")}
          </button>
        </div>

        <section aria-labelledby="settings-general-heading">
          <h3
            id="settings-general-heading"
            className="m-0 mb-3 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("settings.general")}
          </h3>
          <label className={fieldLabel} htmlFor="settings-challenge-title">
            {t("settings.challengeTitle")}
          </label>
          <input
            ref={inputRef}
            id="settings-challenge-title"
            className={textInput}
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSaveTitle(draftTitle);
              }
            }}
          />
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              className={btnPrimary}
              disabled={saving || !draftTitle.trim()}
              onClick={() => onSaveTitle(draftTitle)}
            >
              {t("settings.saveTitle")}
            </button>
          </div>
        </section>

        <StatusMessage message={status} kind={statusKind} />

        {/* Reserved for future challenge options (difficulty, tags, etc.) */}

        <section
          className="mt-6 border-t border-slate-200 pt-5 dark:border-[#2a3441]"
          aria-labelledby="settings-danger-heading"
        >
          <h3
            id="settings-danger-heading"
            className="m-0 mb-2 text-[0.78rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]"
          >
            {t("settings.danger")}
          </h3>
          <p className="m-0 mb-3 text-sm text-slate-500 dark:text-[#9aa8b8]">
            {t("settings.deleteHint")}
          </p>
          <button
            type="button"
            className={btnDanger}
            disabled={saving}
            onClick={onDelete}
          >
            {t("settings.deleteChallenge")}
          </button>
        </section>
      </div>
    </div>
  );
}
