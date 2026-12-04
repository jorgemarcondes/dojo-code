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
  return (
    <section className={panel} aria-labelledby="test-cases-ingest-title">
      <h2 id="test-cases-ingest-title" className={panelTitle}>
        1b. Gerar casos de teste
      </h2>
      <p className="-mt-1.5 mb-3.5 text-[0.88rem] text-slate-500 dark:text-[#9aa8b8]">
        Use o enunciado acima ou o desafio já salvo como contexto. O prompt pede
        ao AI externo <strong>apenas</strong>{" "}
        <code className="font-mono text-[0.9em]">test_cases</code> em JSON
        válido. Use este fluxo para gerar mais casos depois de salvar.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={btnPrimary} onClick={onGenerate}>
          Gerar casos de teste
        </button>
      </div>
      <StatusMessage message={generateStatus} kind={generateStatusKind} />

      <label className={`${fieldLabel} mt-4`} htmlFor="test-cases-input">
        JSON de casos de teste (resposta do AI)
      </label>
      <textarea
        id="test-cases-input"
        className={textarea}
        rows={8}
        placeholder='Cole { "test_cases": [ { "input": "...", "expected_output": "..." } ] } e clique em "Aplicar casos de teste".'
        value={testCasesInput}
        onChange={(e) => onInputChange(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className={btnPrimary} onClick={onApply}>
          Aplicar casos de teste
        </button>
      </div>
      <StatusMessage message={applyStatus} kind={applyStatusKind} />
    </section>
  );
}
