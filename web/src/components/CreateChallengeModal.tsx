import { useEffect, useRef } from "react";
import { useI18n } from "../i18n/context";
import { btnGhost, btnPrimary, fieldLabel, textarea } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  open: boolean;
  statement: string;
  jsonInput: string;
  generateStatus: string;
  generateStatusKind: "ok" | "error" | null;
  saveStatus: string;
  saveStatusKind: "ok" | "error" | null;
  saving: boolean;
  onClose: () => void;
  onStatementChange: (value: string) => void;
  onJsonChange: (value: string) => void;
  onGenerate: () => void;
  onSave: () => void;
};

export default function CreateChallengeModal({
  open,
  statement,
  jsonInput,
  generateStatus,
  generateStatusKind,
  saveStatus,
  saveStatusKind,
  saving,
  onClose,
  onStatementChange,
  onJsonChange,
  onGenerate,
  onSave,
}: Props) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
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
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-challenge-title"
        className="my-4 w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3441] dark:bg-[#171d25]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2
            id="create-challenge-title"
            className="m-0 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]"
          >
            {t("modal.createTitle")}
          </h2>
          <button
            type="button"
            className={`${btnGhost} px-2.5 py-1.5 text-sm`}
            onClick={onClose}
          >
            {t("modal.close")}
          </button>
        </div>

        <label className={fieldLabel} htmlFor="modal-statement">
          {t("ingest.statementLabel")}
        </label>
        <textarea
          id="modal-statement"
          className={textarea}
          rows={5}
          placeholder={t("ingest.statementPlaceholder")}
          value={statement}
          onChange={(e) => onStatementChange(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button type="button" className={btnPrimary} onClick={onGenerate}>
            {t("ingest.generateJson")}
          </button>
        </div>
        <StatusMessage message={generateStatus} kind={generateStatusKind} />

        <label className={`${fieldLabel} mt-4`} htmlFor="modal-json-input">
          {t("ingest.jsonLabel")}
        </label>
        <textarea
          id="modal-json-input"
          className={textarea}
          rows={10}
          placeholder={t("ingest.jsonPlaceholder")}
          value={jsonInput}
          onChange={(e) => onJsonChange(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            className={btnPrimary}
            disabled={saving}
            onClick={onSave}
          >
            {t("ingest.save")}
          </button>
        </div>
        <StatusMessage message={saveStatus} kind={saveStatusKind} />
      </div>
    </div>
  );
}
