import { useI18n } from "../i18n/context";
import { btnPrimary, fieldLabel, panel, panelTitle, textarea } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  statement: string;
  jsonInput: string;
  generateStatus: string;
  generateStatusKind: "ok" | "error" | null;
  saveStatus: string;
  saveStatusKind: "ok" | "error" | null;
  saving: boolean;
  onStatementChange: (value: string) => void;
  onJsonChange: (value: string) => void;
  onGenerate: () => void;
  onSave: () => void;
};

export default function IngestPanel({
  statement,
  jsonInput,
  generateStatus,
  generateStatusKind,
  saveStatus,
  saveStatusKind,
  saving,
  onStatementChange,
  onJsonChange,
  onGenerate,
  onSave,
}: Props) {
  const { t } = useI18n();

  return (
    <section className={panel} aria-labelledby="ingest-title">
      <h2 id="ingest-title" className={panelTitle}>
        {t("ingest.title")}
      </h2>
      <label className={fieldLabel} htmlFor="statement">
        {t("ingest.statementLabel")}
      </label>
      <textarea
        id="statement"
        className={textarea}
        rows={6}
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

      <label className={`${fieldLabel} mt-4`} htmlFor="json-input">
        {t("ingest.jsonLabel")}
      </label>
      <textarea
        id="json-input"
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
    </section>
  );
}
