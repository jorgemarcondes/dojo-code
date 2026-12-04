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
  renderStatus: string;
  renderStatusKind: "ok" | "error" | null;
  canSave: boolean;
  onStatementChange: (value: string) => void;
  onJsonChange: (value: string) => void;
  onGenerate: () => void;
  onLoadExample: () => void;
  onRender: () => void;
  onSave: () => void;
};

export default function IngestPanel({
  statement,
  jsonInput,
  generateStatus,
  generateStatusKind,
  renderStatus,
  renderStatusKind,
  canSave,
  onStatementChange,
  onJsonChange,
  onGenerate,
  onLoadExample,
  onRender,
  onSave,
}: Props) {
  return (
    <section className={panel} aria-labelledby="ingest-title">
      <h2 id="ingest-title" className={panelTitle}>
        1. Gerar / colar problema
      </h2>
      <label className={fieldLabel} htmlFor="statement">
        Enunciado do problema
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
        JSON do problema (resposta do AI)
      </label>
      <textarea
        id="json-input"
        className={textarea}
        rows={10}
        placeholder='Cole o JSON gerado aqui e clique em "Renderizar problema".'
        value={jsonInput}
        onChange={(e) => onJsonChange(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className={btnPrimary} onClick={onRender}>
          Renderizar problema
        </button>
        <button
          type="button"
          className={btnGhost}
          disabled={!canSave}
          onClick={onSave}
        >
          Salvar no histórico
        </button>
      </div>
      <StatusMessage message={renderStatus} kind={renderStatusKind} />
    </section>
  );
}
