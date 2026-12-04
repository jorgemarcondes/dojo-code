import { useCallback, useEffect, useState } from "react";
import type { Problem, RunResponse } from "@shared/types";
import {
  copyPromptWithContext,
  createProblem,
  deleteProblem,
  fetchTwoSumExample,
  getProblem,
  listProblems,
  runTests,
  updateProblem,
  type SavedProblemSummary,
} from "./api/client";
import EditorPanel from "./components/EditorPanel";
import IngestPanel from "./components/IngestPanel";
import ProblemPanel from "./components/ProblemPanel";
import Sidebar from "./components/Sidebar";
import TestCasesIngestPanel from "./components/TestCasesIngestPanel";
import ThemeToggle from "./components/ThemeToggle";
import { parseAiJson } from "./lib/sanitizeAiJson";
import { extractTestCases, validateTestCases } from "./lib/testCases";
import {
  applyTheme,
  resolveInitialTheme,
  type Theme,
} from "./lib/theme";

type StatusKind = "ok" | "error" | null;

type StatusState = {
  message: string;
  kind: StatusKind;
};

const emptyStatus: StatusState = { message: "", kind: null };

function isRenderableProblem(value: unknown): value is Problem {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as Problem).title === "string" &&
    Array.isArray((value as Problem).test_cases)
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => resolveInitialTheme());
  const [statement, setStatement] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [testCasesInput, setTestCasesInput] = useState("");
  const [code, setCode] = useState("");

  const [currentProblem, setCurrentProblem] = useState<Problem | null>(null);
  const [currentRawJson, setCurrentRawJson] = useState<string | null>(null);
  const [currentSavedId, setCurrentSavedId] = useState<number | null>(null);

  const [problems, setProblems] = useState<SavedProblemSummary[]>([]);
  const [historyStatus, setHistoryStatus] = useState<StatusState>(emptyStatus);
  const [generateStatus, setGenerateStatus] =
    useState<StatusState>(emptyStatus);
  const [generateTestsStatus, setGenerateTestsStatus] =
    useState<StatusState>(emptyStatus);
  const [applyTestsStatus, setApplyTestsStatus] =
    useState<StatusState>(emptyStatus);
  const [renderStatus, setRenderStatus] = useState<StatusState>(emptyStatus);
  const [runStatus, setRunStatus] = useState<StatusState>(emptyStatus);
  const [results, setResults] = useState<RunResponse | null>(null);
  const [running, setRunning] = useState(false);

  const canSave = !!(currentProblem && currentRawJson);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const refreshHistory = useCallback(async () => {
    setHistoryStatus({ message: "Carregando histórico…", kind: null });
    try {
      const list = await listProblems();
      setProblems(list);
      setHistoryStatus(emptyStatus);
    } catch (err) {
      setHistoryStatus({
        message: `Falha ao listar: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }, []);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  function applyProblem(
    problem: Problem,
    rawJson: string,
    opts: { savedId?: number | null } = {}
  ) {
    const raw =
      typeof rawJson === "string" && rawJson.trim()
        ? rawJson.trim()
        : JSON.stringify(problem, null, 2);
    setCurrentProblem(problem);
    setCurrentRawJson(raw);
    if ("savedId" in opts) {
      setCurrentSavedId(
        typeof opts.savedId === "number" && Number.isInteger(opts.savedId)
          ? opts.savedId
          : null
      );
    }
    const starter =
      problem.starter_code &&
      typeof problem.starter_code.typescript === "string"
        ? problem.starter_code.typescript
        : "";
    setCode(starter);
    setResults(null);
    setRunStatus(emptyStatus);
  }

  async function persistCurrentProblem(): Promise<number> {
    if (!currentProblem || !currentRawJson) {
      throw new Error("Nenhum problema em memória para salvar");
    }

    if (currentSavedId) {
      const saved = await updateProblem(
        currentSavedId,
        currentProblem.title,
        currentRawJson
      );
      return saved.id;
    }

    const saved = await createProblem(currentProblem.title, currentRawJson);
    setCurrentSavedId(saved.id);
    return saved.id;
  }

  async function handleGenerate() {
    setGenerateStatus({ message: "Carregando prompt…", kind: null });
    try {
      await copyPromptWithContext("/api/prompt", statement);
      setGenerateStatus({
        message:
          "Prompt copiado para a área de transferência. Cole em um AI externo e traga o JSON de volta.",
        kind: "ok",
      });
    } catch (err) {
      setGenerateStatus({
        message: `Falha ao copiar prompt: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleGenerateTests() {
    setGenerateTestsStatus({
      message: "Carregando prompt de testes…",
      kind: null,
    });
    try {
      let context = "";
      if (currentRawJson && currentRawJson.trim()) {
        context = currentRawJson.trim();
      } else if (jsonInput.trim()) {
        context = jsonInput.trim();
      } else {
        context = statement.trim();
      }
      if (!context) {
        setGenerateTestsStatus({
          message:
            "Cole um enunciado, renderize um problema, ou cole JSON do desafio antes de gerar testes.",
          kind: "error",
        });
        return;
      }
      await copyPromptWithContext("/api/prompt/test-cases", context);
      setGenerateTestsStatus({
        message:
          "Prompt de testes copiado. Cole em um AI externo e traga só o JSON de test_cases.",
        kind: "ok",
      });
    } catch (err) {
      setGenerateTestsStatus({
        message: `Falha ao copiar prompt: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleApplyTests() {
    const raw = testCasesInput.trim();
    if (!raw) {
      setApplyTestsStatus({
        message: "Cole o JSON de test_cases primeiro.",
        kind: "error",
      });
      return;
    }
    if (!currentProblem) {
      setApplyTestsStatus({
        message:
          "Renderize um problema (ou carregue do histórico) antes de aplicar casos de teste.",
        kind: "error",
      });
      return;
    }

    try {
      const parsed = parseAiJson(raw);
      const testCases = validateTestCases(extractTestCases(parsed));
      const nextProblem: Problem = {
        ...currentProblem,
        test_cases: testCases,
      };
      const nextRaw = JSON.stringify(nextProblem, null, 2);
      setCurrentProblem(nextProblem);
      setCurrentRawJson(nextRaw);
      setJsonInput(nextRaw);
      setTestCasesInput(JSON.stringify({ test_cases: testCases }, null, 2));

      if (currentSavedId) {
        setApplyTestsStatus({
          message: "Atualizando problema salvo…",
          kind: null,
        });
        const saved = await updateProblem(
          currentSavedId,
          nextProblem.title,
          nextRaw
        );
        await refreshHistory();
        setApplyTestsStatus({
          message: `${testCases.length} casos aplicados e salvos no histórico (#${saved.id}).`,
          kind: "ok",
        });
      } else {
        const shouldSave = window.confirm(
          `${testCases.length} casos aplicados na memória. Salvar no histórico agora?`
        );
        if (shouldSave) {
          setApplyTestsStatus({
            message: "Salvando no histórico…",
            kind: null,
          });
          const saved = await createProblem(nextProblem.title, nextRaw);
          setCurrentSavedId(saved.id);
          await refreshHistory();
          setApplyTestsStatus({
            message: `${testCases.length} casos aplicados e salvos (#${saved.id}).`,
            kind: "ok",
          });
        } else {
          setApplyTestsStatus({
            message: `${testCases.length} casos aplicados no problema atual (não salvo).`,
            kind: "ok",
          });
        }
      }
    } catch (err) {
      setApplyTestsStatus({
        message: `JSON inválido: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleLoadExample() {
    setRenderStatus({ message: "Carregando exemplo…", kind: null });
    try {
      const problem = await fetchTwoSumExample();
      const raw = JSON.stringify(problem, null, 2);
      setJsonInput(raw);
      applyProblem(problem, raw, { savedId: null });
      setRenderStatus({ message: "Exemplo Two Sum carregado.", kind: "ok" });
    } catch (err) {
      setRenderStatus({
        message: `Falha ao carregar exemplo: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  function handleRender() {
    const raw = jsonInput.trim();
    if (!raw) {
      setRenderStatus({
        message: "Cole um JSON de problema primeiro.",
        kind: "error",
      });
      return;
    }

    try {
      const problem = parseAiJson<unknown>(raw);
      if (!isRenderableProblem(problem)) {
        throw new Error("JSON precisa de title e test_cases");
      }
      const pretty = JSON.stringify(problem, null, 2);
      setJsonInput(pretty);
      applyProblem(problem, pretty, { savedId: null });
      setRenderStatus({ message: "Problema renderizado.", kind: "ok" });
    } catch (err) {
      setRenderStatus({
        message: `JSON inválido: ${err instanceof Error ? err.message : String(err)}. Corrija aspas não escapadas (ex.: \\" dentro de strings) ou use o botão de exemplo.`,
        kind: "error",
      });
    }
  }

  async function handleSave() {
    if (!currentProblem || !currentRawJson) {
      setRenderStatus({
        message: "Renderize um problema antes de salvar.",
        kind: "error",
      });
      return;
    }

    setRenderStatus({ message: "Salvando no histórico…", kind: null });
    try {
      const id = await persistCurrentProblem();
      await refreshHistory();
      setRenderStatus({ message: `Salvo no histórico (#${id}).`, kind: "ok" });
    } catch (err) {
      setRenderStatus({
        message: `Falha ao salvar: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleLoadSaved(id: number) {
    setHistoryStatus({ message: "Carregando problema…", kind: null });
    try {
      const data = await getProblem(id);
      const raw = String(data.content || "");
      const problem = parseAiJson<unknown>(raw);
      if (!isRenderableProblem(problem)) {
        throw new Error("JSON salvo precisa de title e test_cases");
      }
      setJsonInput(raw);
      applyProblem(problem, raw, { savedId: id });
      setRenderStatus({
        message: `Problema "${problem.title}" carregado do histórico.`,
        kind: "ok",
      });
      setHistoryStatus({ message: "Problema carregado.", kind: "ok" });
    } catch (err) {
      setHistoryStatus({
        message: `Falha ao carregar: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleDeleteSaved(id: number) {
    if (!window.confirm("Excluir este problema do histórico?")) return;
    setHistoryStatus({ message: "Excluindo…", kind: null });
    try {
      await deleteProblem(id);
      if (currentSavedId === id) {
        setCurrentSavedId(null);
      }
      await refreshHistory();
      setHistoryStatus({ message: "Problema excluído.", kind: "ok" });
    } catch (err) {
      setHistoryStatus({
        message: `Falha ao excluir: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleRun() {
    if (!currentProblem) {
      setRunStatus({
        message: "Renderize um problema antes de rodar.",
        kind: "error",
      });
      return;
    }
    if (!code.trim()) {
      setRunStatus({
        message: "Escreva uma solução TypeScript.",
        kind: "error",
      });
      return;
    }

    setRunning(true);
    setRunStatus({ message: "Rodando testes localmente…", kind: null });
    setResults(null);

    try {
      const data = await runTests(code, currentProblem);
      setResults(data);
      setRunStatus({
        message:
          data.failed === 0
            ? "Todos os testes passaram."
            : "Alguns testes falharam.",
        kind: data.failed === 0 ? "ok" : "error",
      });
    } catch (err) {
      setRunStatus({
        message: `Falha ao rodar: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_#e8eef5_0%,_transparent_50%),radial-gradient(ellipse_at_bottom_right,_#e6f0ea_0%,_transparent_45%),#f4f6f8] font-sans text-slate-900 antialiased dark:bg-[radial-gradient(ellipse_at_top_left,_#1a2834_0%,_transparent_50%),radial-gradient(ellipse_at_bottom_right,_#15221c_0%,_transparent_45%),#0f1419] dark:text-[#e7ecf2]">
      <div className="grid min-h-screen grid-cols-1 items-start md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]">
        <Sidebar
          problems={problems}
          status={historyStatus.message}
          statusKind={historyStatus.kind}
          onRefresh={() => void refreshHistory()}
          onLoad={(id) => void handleLoadSaved(id)}
          onDelete={(id) => void handleDeleteSaved(id)}
        />

        <div className="mx-auto w-full max-w-[920px] px-5 pb-12 pt-8 sm:px-3.5">
          <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="m-0 text-[clamp(2rem,5vw,2.75rem)] font-bold tracking-tight">
                dojo-code
              </h1>
              <p className="mt-1.5 text-base text-slate-500 dark:text-[#9aa8b8]">
                Treino local de problemas em TypeScript — sem execução remota.
              </p>
            </div>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </header>

          <IngestPanel
            statement={statement}
            jsonInput={jsonInput}
            generateStatus={generateStatus.message}
            generateStatusKind={generateStatus.kind}
            renderStatus={renderStatus.message}
            renderStatusKind={renderStatus.kind}
            canSave={canSave}
            onStatementChange={setStatement}
            onJsonChange={setJsonInput}
            onGenerate={() => void handleGenerate()}
            onLoadExample={() => void handleLoadExample()}
            onRender={handleRender}
            onSave={() => void handleSave()}
          />

          <TestCasesIngestPanel
            testCasesInput={testCasesInput}
            generateStatus={generateTestsStatus.message}
            generateStatusKind={generateTestsStatus.kind}
            applyStatus={applyTestsStatus.message}
            applyStatusKind={applyTestsStatus.kind}
            onInputChange={setTestCasesInput}
            onGenerate={() => void handleGenerateTests()}
            onApply={() => void handleApplyTests()}
          />

          {currentProblem ? <ProblemPanel problem={currentProblem} /> : null}

          {currentProblem ? (
            <EditorPanel
              code={code}
              runStatus={runStatus.message}
              runStatusKind={runStatus.kind}
              results={results}
              running={running}
              onCodeChange={setCode}
              onRun={() => void handleRun()}
            />
          ) : null}

          <footer className="mt-2 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
            <p>
              100% local via <code className="font-mono text-[0.85em]">child_process</code>.
              Você é responsável pelo conteúdo gerado por AI externo.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
