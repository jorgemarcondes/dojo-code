import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n/context";
import { btnGhost, btnPrimary } from "../ui";

type Props = {
  open: boolean;
  challengeTitle: string;
  sourceFolderName?: string | null;
  destinationFolderName?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function ConfirmChallengeMoveModal({
  open,
  challengeTitle,
  sourceFolderName,
  destinationFolderName,
  onCancel,
  onConfirm,
}: Props) {
  const { t } = useI18n();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }

    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onCancel]);

  const bodyCopy = useMemo(() => {
    if (sourceFolderName && destinationFolderName) {
      return t("moveConfirm.bodyNamed", {
        challenge: challengeTitle,
        source: sourceFolderName,
        destination: destinationFolderName,
      });
    }
    return t("moveConfirm.bodyGeneric", { challenge: challengeTitle });
  }, [challengeTitle, destinationFolderName, sourceFolderName, t]);

  if (!open || !portalTarget) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/60 p-4 sm:p-8"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-challenge-move-title"
        className="relative z-[1001] my-4 w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl dark:border-[#2a3441] dark:bg-[#171d25]"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2
            id="confirm-challenge-move-title"
            className="m-0 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]"
          >
            {t("moveConfirm.title")}
          </h2>
          <button
            type="button"
            className={`${btnGhost} px-2.5 py-1.5 text-sm`}
            onClick={onCancel}
          >
            {t("moveConfirm.cancel")}
          </button>
        </div>

        <p className="m-0 text-sm leading-6 text-slate-600 dark:text-[#c7d0db]">
          {bodyCopy}
        </p>

        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" className={btnGhost} onClick={onCancel}>
            {t("moveConfirm.cancel")}
          </button>
          <button type="button" className={btnPrimary} onClick={onConfirm}>
            {t("moveConfirm.confirm")}
          </button>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
