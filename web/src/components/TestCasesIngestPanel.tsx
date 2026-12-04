import { useI18n } from "../i18n/context";
import { btnPrimary, fieldLabel, panel, panelTitle, textarea } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  testCasesInput: string;
  generateStatus: string;
  generateStatusKind: "ok" | "error" | null;
  applyStatus: string;
  applyStatusKind: "ok" | "error" | null;
  onInputChange: (value: string) => void;
  onGenerate: () => void;
  onApply: () => void;
};

export default function TestCasesIngestPanel({
  testCasesInput,
  generateStatus,
  generateStatusKind,
  applyStatus,
  applyStatusKind,
  onInputChange,
  onGenerate,
  onApply,
}: Props) {
  const { t } = useI18n();

  return (
    <section className={panel} aria-labelledby="test-cases-ingest-title">
      <h2 id="test-cases-ingest-title" className={panelTitle}>
        {t("tests.title")}
      </h2>
      <p className="-mt-1.5 mb-3.5 text-[0.88rem] text-slate-500 dark:text-[#9aa8b8]">
        {t("tests.hint")}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={btnPrimary} onClick={onGenerate}>
          {t("tests.generate")}
        </button>
      </div>
      <StatusMessage message={generateStatus} kind={generateStatusKind} />

      <label className={`${fieldLabel} mt-4`} htmlFor="test-cases-input">
        {t("tests.jsonLabel")}
      </label>
      <textarea
        id="test-cases-input"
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
    </section>
  );
}
