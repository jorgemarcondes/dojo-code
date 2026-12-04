import {
  btnGhost,
  btnPrimary,
  fieldLabel,
  panel,
  panelTitle,
  textarea,
} from "../ui";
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
  onLoadExample: () => void;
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
  onLoadExample,
  onSave,
}: Props) {
  return (
    <section className={panel} aria-labelledby="ingest-title">
      <h2 id="ingest-title" className={panelTitle}>
        1. Gerar / colar desafio
      </h2>
      <label className={fieldLabel} htmlFor="statement">
        Enunciado do desafio
      </label>
      <textarea
        id="statement"
        className={textarea}
        rows={6}
        placeholder="Cole aqui o enunciado. Depois use Gerar JSON para copiar o prompt e pedir o JSON a um AI externo."
        value={statement}
        onChange={(e) => onStatementChange(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className={btnPrimary} onClick={onGenerate}>
          Gerar JSON
        </button>
        <button type="button" className={btnGhost} onClick={onLoadExample}>
          Carregar exemplo Two Sum
        </button>
      </div>
      <StatusMessage message={generateStatus} kind={generateStatusKind} />

      <label className={`${fieldLabel} mt-4`} htmlFor="json-input">
        JSON do desafio (resposta do AI)
      </label>
      <textarea
        id="json-input"
        className={textarea}
        rows={10}
        placeholder='Cole o JSON gerado aqui e clique em "Salvar desafio".'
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
          Salvar desafio
        </button>
      </div>
      <StatusMessage message={saveStatus} kind={saveStatusKind} />
    </section>
  );
}
