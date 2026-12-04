import { useCallback, useEffect, useMemo, useState } from "react";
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
import DashboardView from "./components/DashboardView";
import EditorPanel from "./components/EditorPanel";
import IngestPanel from "./components/IngestPanel";
import ProblemPanel from "./components/ProblemPanel";
import Sidebar, { type AppView } from "./components/Sidebar";
import TestCasesIngestPanel from "./components/TestCasesIngestPanel";
import ThemeToggle from "./components/ThemeToggle";
import { parseAiJson } from "./lib/sanitizeAiJson";
import {
  ensureInitialTestCases,
  extractTestCases,
  validateTestCases,
} from "./lib/testCases";
import {
  applyTheme,
  resolveInitialTheme,
  type Theme,
} from "./lib/theme";
import { btnPrimary } from "./ui";

type StatusKind = "ok" | "error" | null;

type StatusState = {
  message: string;
  kind: StatusKind;
};

const emptyStatus: StatusState = { message: "", kind: null };

function isSaveableDesafio(value: unknown): value is Problem {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as Problem).title === "string"
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => resolveInitialTheme());
  const [view, setView] = useState<AppView>("dashboard");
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
  const [saveStatus, setSaveStatus] = useState<StatusState>(emptyStatus);
  const [saving, setSaving] = useState(false);
  const [runStatus, setRunStatus] = useState<StatusState>(emptyStatus);
  const [results, setResults] = useState<RunResponse | null>(null);
  const [running, setRunning] = useState(false);

  const totalTestCases = useMemo(
    () =>
      problems.reduce(
        (sum, p) =>
          sum + (typeof p.test_case_count === "number" ? p.test_case_count : 0),
        0
      ),
    [problems]
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const refreshHistory = useCallback(async () => {
    setHistoryStatus({ message: "Carregando biblioteca…", kind: null });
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

  async function persistProblem(
    problem: Problem,
    rawJson: string,
    savedId: number | null
  ): Promise<number> {
    if (savedId) {
      const saved = await updateProblem(savedId, problem.title, rawJson);
      return saved.id;
    }
    const saved = await createProblem(problem.title, rawJson);
    setCurrentSavedId(saved.id);
    return saved.id;
  }

  function handleCriarDesafio() {
    setView("create");
    setCurrentProblem(null);
    setCurrentRawJson(null);
    setCurrentSavedId(null);
    setStatement("");
    setJsonInput("");
    setTestCasesInput("");
    setCode("");
    setResults(null);
    setSaveStatus(emptyStatus);
    setGenerateStatus(emptyStatus);
    setGenerateTestsStatus(emptyStatus);
    setApplyTestsStatus(emptyStatus);
    setRunStatus(emptyStatus);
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
            "Cole um enunciado, salve um desafio, ou cole JSON do desafio antes de gerar testes.",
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
          "Salve um desafio (ou carregue da biblioteca) antes de aplicar casos de teste.",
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
          message: "Atualizando desafio salvo…",
          kind: null,
        });
        const saved = await updateProblem(
          currentSavedId,
          nextProblem.title,
          nextRaw
        );
        await refreshHistory();
        setApplyTestsStatus({
          message: `${testCases.length} casos aplicados e salvos na biblioteca (#${saved.id}).`,
          kind: "ok",
        });
      } else {
        const shouldSave = window.confirm(
          `${testCases.length} casos aplicados na memória. Salvar na biblioteca agora?`
        );
        if (shouldSave) {
          setApplyTestsStatus({
            message: "Salvando na biblioteca…",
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
            message: `${testCases.length} casos aplicados no desafio atual (não salvo).`,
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
    setSaveStatus({ message: "Carregando exemplo…", kind: null });
    try {
      const problem = await fetchTwoSumExample();
      const { problem: withTests } = ensureInitialTestCases(problem);
      const raw = JSON.stringify(withTests, null, 2);
      setJsonInput(raw);
      applyProblem(withTests, raw, { savedId: null });
      setSaveStatus({
        message:
          "Exemplo Two Sum carregado. Clique em Salvar desafio para persistir.",
        kind: "ok",
      });
    } catch (err) {
      setSaveStatus({
        message: `Falha ao carregar exemplo: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleSaveDesafio() {
    const raw = jsonInput.trim();
    if (!raw) {
      setSaveStatus({
        message: "Cole um JSON de desafio primeiro.",
        kind: "error",
      });
      return;
    }

    setSaving(true);
    setSaveStatus({ message: "Salvando desafio…", kind: null });
    try {
      const parsed = parseAiJson<unknown>(raw);
      if (!isSaveableDesafio(parsed)) {
        throw new Error("JSON precisa de title");
      }
      const base: Problem = {
        ...parsed,
        test_cases: Array.isArray(parsed.test_cases) ? parsed.test_cases : [],
      };
      const { problem, seeded, count } = ensureInitialTestCases(base);
      const pretty = JSON.stringify(problem, null, 2);
      setJsonInput(pretty);
      applyProblem(problem, pretty, {
        savedId: currentSavedId ?? null,
      });

      const id = await persistProblem(problem, pretty, currentSavedId);
      await refreshHistory();

      const seedNote = seeded
        ? ` ${count} caso${count === 1 ? "" : "s"} de teste inicial${count === 1 ? "" : "is"} gerado${count === 1 ? "" : "s"} a partir dos exemplos (ou placeholders).`
        : "";
      setSaveStatus({
        message: `Desafio salvo (#${id}).${seedNote}`,
        kind: "ok",
      });
      setView("create");
    } catch (err) {
      setSaveStatus({
        message: `Falha ao salvar: ${err instanceof Error ? err.message : String(err)}. Corrija aspas não escapadas (ex.: \\" dentro de strings) ou use o botão de exemplo.`,
        kind: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadSaved(id: number) {
    setHistoryStatus({ message: "Carregando desafio…", kind: null });
    try {
      const data = await getProblem(id);
      const raw = String(data.content || "");
      const problem = parseAiJson<unknown>(raw);
      if (!isSaveableDesafio(problem)) {
        throw new Error("JSON salvo precisa de title");
      }
      const base: Problem = {
        ...problem,
        test_cases: Array.isArray(problem.test_cases) ? problem.test_cases : [],
      };
      const { problem: withTests } = ensureInitialTestCases(base);
      const pretty = JSON.stringify(withTests, null, 2);
      setJsonInput(pretty);
      applyProblem(withTests, pretty, { savedId: id });
      setSaveStatus({
        message: `Desafio "${withTests.title}" carregado da biblioteca.`,
        kind: "ok",
      });
      setHistoryStatus({ message: "Desafio carregado.", kind: "ok" });
      setView("create");
    } catch (err) {
      setHistoryStatus({
        message: `Falha ao carregar: ${err instanceof Error ? err.message : String(err)}`,
        kind: "error",
      });
    }
  }

  async function handleDeleteSaved(id: number) {
    if (!window.confirm("Excluir este desafio da biblioteca?")) return;
    setHistoryStatus({ message: "Excluindo…", kind: null });
    try {
      await deleteProblem(id);
      if (currentSavedId === id) {
        setCurrentSavedId(null);
      }
      await refreshHistory();
      setHistoryStatus({ message: "Desafio excluído.", kind: "ok" });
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
        message: "Salve um desafio antes de rodar.",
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
    <div className="app-shell min-h-screen font-sans text-slate-900 antialiased dark:text-[#e7ecf2]">
      <div className="grid min-h-screen grid-cols-1 items-start md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]">
        <Sidebar
          view={view}
          problems={problems}
          status={historyStatus.message}
          statusKind={historyStatus.kind}
          onNavigate={setView}
          onRefresh={() => void refreshHistory()}
          onLoad={(id) => void handleLoadSaved(id)}
          onDelete={(id) => void handleDeleteSaved(id)}
        />

        <div className="mx-auto w-full max-w-[920px] px-5 pb-12 pt-8 sm:px-3.5">
          <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="brand-title m-0 font-bold tracking-tight">
                dojo-code
              </h1>
              <p className="mt-1.5 text-base text-slate-500 dark:text-[#9aa8b8]">
                Treino local de desafios em TypeScript — sem execução remota.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className={btnPrimary}
                onClick={handleCriarDesafio}
              >
                Criar desafio
              </button>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
          </header>

          {view === "dashboard" ? (
            <DashboardView
              challengeCount={problems.length}
              testCaseCount={totalTestCases}
            />
          ) : null}

          {view === "library" ? (
            <section className="mb-5 rounded-lg border border-slate-200 bg-white p-5 dark:border-[#2a3441] dark:bg-[#171d25]">
              <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-[#e7ecf2]">
                Minha biblioteca
              </h2>
              <p className="m-0 text-[0.95rem] text-slate-500 dark:text-[#9aa8b8]">
                {problems.length === 0
                  ? "Nenhum desafio salvo ainda. Use Criar desafio para começar."
                  : `${problems.length} desafio${problems.length === 1 ? "" : "s"} · ${totalTestCases} caso${totalTestCases === 1 ? "" : "s"} de teste. Selecione um item na barra lateral para carregar.`}
              </p>
            </section>
          ) : null}

          {view === "create" ? (
            <>
              <IngestPanel
                statement={statement}
                jsonInput={jsonInput}
                generateStatus={generateStatus.message}
                generateStatusKind={generateStatus.kind}
                saveStatus={saveStatus.message}
                saveStatusKind={saveStatus.kind}
                saving={saving}
                onStatementChange={setStatement}
                onJsonChange={setJsonInput}
                onGenerate={() => void handleGenerate()}
                onLoadExample={() => void handleLoadExample()}
                onSave={() => void handleSaveDesafio()}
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
            </>
          ) : null}

          <footer className="mt-2 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
            <p>
              100% local via{" "}
              <code className="font-mono text-[0.85em]">child_process</code>.
              Você é responsável pelo conteúdo gerado por AI externo.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
