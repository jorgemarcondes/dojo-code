import { useEffect } from "react";
import { useI18n } from "../i18n/context";
import { btnGhost, btnPrimary, fieldLabel, textarea } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  open: boolean;
  testCasesInput: string;
  generateStatus: string;
  generateStatusKind: "ok" | "error" | null;
  applyStatus: string;
  applyStatusKind: "ok" | "error" | null;
  onClose: () => void;
  onInputChange: (value: string) => void;
  onGenerate: () => void;
  onApply: () => void;
};

export default function TestCasesModal({
  open,
  testCasesInput,
  generateStatus,
  generateStatusKind,
  applyStatus,
  applyStatusKind,
  onClose,
  onInputChange,
  onGenerate,
  onApply,
}: Props) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-cases-modal-title"
        className="my-4 w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3441] dark:bg-[#171d25]"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2
            id="test-cases-modal-title"
            className="m-0 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]"
          >
            {t("tests.title")}
          </h2>
          <button
            type="button"
            className={`${btnGhost} px-2.5 py-1.5 text-sm`}
            onClick={onClose}
          >
            {t("modal.close")}
          </button>
        </div>
        <p className="mb-3.5 mt-0 text-[0.88rem] text-slate-500 dark:text-[#9aa8b8]">
          {t("tests.hint")}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className={btnPrimary} onClick={onGenerate}>
            {t("tests.generate")}
          </button>
        </div>
        <StatusMessage message={generateStatus} kind={generateStatusKind} />

        <label className={`${fieldLabel} mt-4`} htmlFor="workspace-test-cases">
          {t("tests.jsonLabel")}
        </label>
        <textarea
          id="workspace-test-cases"
          className={textarea}
          rows={8}
          placeholder={t("tests.jsonPlaceholder")}
          value={testCasesInput}
          onChange={(e) => onInputChange(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button type="button" className={btnPrimary} onClick={onApply}>
            {t("tests.apply")}
          </button>
        </div>
        <StatusMessage message={applyStatus} kind={applyStatusKind} />
      </div>
    </div>
  );
}
