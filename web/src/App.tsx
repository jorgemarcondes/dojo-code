import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useMatch, useNavigate } from "react-router-dom";
import type { Problem, RunResponse } from "@shared/types";
import {
  copyPromptWithContext,
  createFolder,
  createProblem,
  deleteFolderWithMode,
  deleteProblem,
  getProblem,
  listFolders,
  listProblems,
  markProblemCompletion,
  markProblemStarted,
  moveProblemToFolder,
  reorderFolders,
  reorderProblems,
  runTests,
  updateFolder,
  type DeleteFolderMode,
  updateProblem,
  type Folder,
  type SavedProblemSummary,
} from "./api/client";
import type { AttemptTimerHandle } from "./components/AttemptTimer";
import ChallengeSettingsModal from "./components/ChallengeSettingsModal";
import ChallengeWorkspace, {
  type EditorSaveStatus,
} from "./components/ChallengeWorkspace";
import CreateChallengeModal from "./components/CreateChallengeModal";
import DashboardView from "./components/DashboardView";
import NinjaIcon from "./components/NinjaIcon";
import ProfileMenu from "./components/ProfileMenu";
import Sidebar, { type AppView } from "./components/Sidebar";
import TestCasesModal from "./components/TestCasesModal";
import { useI18n } from "./i18n/context";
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

function viewFromPath(
  pathname: string,
  challengeId: number | null
): AppView {
  if (challengeId != null) return "workspace";
  if (pathname.startsWith("/library")) return "library";
  return "dashboard";
}

export default function App() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const challengeMatch = useMatch("/challenges/:challengeId");
  const routeChallengeId = useMemo(() => {
    const raw = challengeMatch?.params.challengeId;
    if (!raw) return null;
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  }, [challengeMatch]);

  const view = viewFromPath(location.pathname, routeChallengeId);

  const [theme, setTheme] = useState<Theme>(() => resolveInitialTheme());
  const [createOpen, setCreateOpen] = useState(false);
  const [testCasesOpen, setTestCasesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState<StatusState>(emptyStatus);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const [statement, setStatement] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [testCasesInput, setTestCasesInput] = useState("");
  const [code, setCode] = useState("");

  const [currentProblem, setCurrentProblem] = useState<Problem | null>(null);
  const [currentRawJson, setCurrentRawJson] = useState<string | null>(null);
  const [currentSavedId, setCurrentSavedId] = useState<number | null>(null);

  const [problems, setProblems] = useState<SavedProblemSummary[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [historyStatus, setHistoryStatus] = useState<StatusState>(emptyStatus);
  const [folderSettingsStatus, setFolderSettingsStatus] =
    useState<StatusState>(emptyStatus);
  const [folderSettingsSaving, setFolderSettingsSaving] = useState(false);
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
  const [editorSaveStatus, setEditorSaveStatus] =
    useState<EditorSaveStatus>("idle");

  const currentProblemRef = useRef<Problem | null>(null);
  const lastPersistedCodeRef = useRef<string>("");
  const editorSaveRequestIdRef = useRef(0);
  const attemptTimerRef = useRef<AttemptTimerHandle | null>(null);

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

  useEffect(() => {
    currentProblemRef.current = currentProblem;
  }, [currentProblem]);

  const refreshHistory = useCallback(async () => {
    setHistoryStatus({ message: t("status.loadingLibrary"), kind: null });
    try {
      const [list, folderList] = await Promise.all([
        listProblems(),
        listFolders(),
      ]);
      setProblems(list);
      setFolders(folderList);
      setHistoryStatus(emptyStatus);
      setFolderSettingsStatus(emptyStatus);
    } catch (err) {
      setHistoryStatus({
        message: t("status.listFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }, [t]);

  async function handleCreateFolder() {
    const defaultName = t("nav.folderDefaultName");
    const name = window.prompt(t("nav.folderNamePrompt"), defaultName);
    if (name == null) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await createFolder(trimmed);
      await refreshHistory();
      setHistoryStatus({ message: t("status.folderCreated"), kind: "ok" });
    } catch (err) {
      setHistoryStatus({
        message: t("status.folderCreateFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

  async function handleRenameFolder(folderId: number, nextName: string) {
    const name = nextName.trim();
    if (!name) {
      setFolderSettingsStatus({
        message: t("status.folderNameRequired"),
        kind: "error",
      });
      return;
    }

    setFolderSettingsSaving(true);
    setFolderSettingsStatus({ message: t("status.folderUpdating"), kind: null });
    try {
      const saved = await updateFolder(folderId, name);
      setFolders((prev) =>
        prev.map((folder) => (folder.id === folderId ? saved : folder))
      );
      setFolderSettingsStatus({
        message: t("status.folderUpdated"),
        kind: "ok",
      });
      setHistoryStatus({ message: t("status.folderUpdated"), kind: "ok" });
    } catch (err) {
      const message = t("status.folderUpdateFailed", {
        error: err instanceof Error ? err.message : String(err),
      });
      setFolderSettingsStatus({ message, kind: "error" });
      setHistoryStatus({ message, kind: "error" });
    } finally {
      setFolderSettingsSaving(false);
    }
  }

  async function handleMoveFolder(folderId: number, direction: "up" | "down") {
    const currentIndex = folders.findIndex((folder) => folder.id === folderId);
    if (currentIndex === -1) return;

    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= folders.length) return;

    const nextOrder = [...folders];
    const [folder] = nextOrder.splice(currentIndex, 1);
    nextOrder.splice(targetIndex, 0, folder);

    setFolderSettingsSaving(true);
    setFolderSettingsStatus({ message: t("status.folderReordering"), kind: null });
    try {
      const savedFolders = await reorderFolders(
        nextOrder.map((nextFolder) => nextFolder.id)
      );
      setFolders(savedFolders);
      setFolderSettingsStatus({
        message: t("status.folderReordered"),
        kind: "ok",
      });
      setHistoryStatus({ message: t("status.folderReordered"), kind: "ok" });
    } catch (err) {
      const message = t("status.folderReorderFailed", {
        error: err instanceof Error ? err.message : String(err),
      });
      setFolderSettingsStatus({ message, kind: "error" });
      setHistoryStatus({ message, kind: "error" });
    } finally {
      setFolderSettingsSaving(false);
    }
  }

  async function handleDeleteFolderWithMode(
    folderId: number,
    mode: DeleteFolderMode
  ) {
    const confirmKey =
      mode === "delete-challenges"
        ? "nav.confirmDeleteFolderAndChallenges"
        : "nav.confirmDeleteFolderMoveToRoot";
    if (!window.confirm(t(confirmKey))) return;
    setFolderSettingsSaving(true);
    setFolderSettingsStatus({ message: t("status.folderDeleting"), kind: null });
    try {
      await deleteFolderWithMode(folderId, mode);
      await refreshHistory();
      const successMessage =
        mode === "delete-challenges"
          ? t("status.folderDeletedWithChallenges")
          : t("status.folderDeleted");
      setHistoryStatus({ message: successMessage, kind: "ok" });
      setFolderSettingsStatus({ message: successMessage, kind: "ok" });
    } catch (err) {
      const message = t("status.folderDeleteFailed", {
        error: err instanceof Error ? err.message : String(err),
      });
      setHistoryStatus({ message, kind: "error" });
      setFolderSettingsStatus({ message, kind: "error" });
    } finally {
      setFolderSettingsSaving(false);
    }
  }

  async function handleMoveProblem(
    problemId: number,
    folderId: number | null
  ) {
    try {
      const saved = await moveProblemToFolder(problemId, folderId);
      setProblems((prev) =>
        prev.map((p) =>
          p.id === saved.id
            ? {
                ...p,
                folder_id: saved.folder_id ?? null,
                sort_order: saved.sort_order ?? p.sort_order,
              }
            : p
        )
      );
      setHistoryStatus({ message: t("status.challengeMoved"), kind: "ok" });
    } catch (err) {
      setHistoryStatus({
        message: t("status.challengeMoveFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

  async function handleReorderProblems(
    folderId: number | null,
    orderedIds: number[]
  ) {
    try {
      const nextProblems = await reorderProblems(folderId, orderedIds);
      setProblems(nextProblems);
      setHistoryStatus({ message: t("status.challengeReordered"), kind: "ok" });
    } catch (err) {
      setHistoryStatus({
        message: t("status.challengeReorderFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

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
    lastPersistedCodeRef.current = starter;
    editorSaveRequestIdRef.current += 1;
    setEditorSaveStatus("idle");
    setCode(starter);
    setResults(null);
    setRunStatus(emptyStatus);
  }

  // Debounced autosave of editor code into starter_code.typescript (saved challenges only).
  useEffect(() => {
    if (currentSavedId == null) {
      setEditorSaveStatus("idle");
      return;
    }
    if (!currentProblemRef.current) return;
    if (code === lastPersistedCodeRef.current) return;

    const savedId = currentSavedId;
    const requestId = ++editorSaveRequestIdRef.current;
    const timer = window.setTimeout(() => {
      void (async () => {
        const problem = currentProblemRef.current;
        if (!problem || requestId !== editorSaveRequestIdRef.current) return;

        setEditorSaveStatus("saving");
        try {
          const nextProblem: Problem = {
            ...problem,
            starter_code: {
              ...(problem.starter_code ?? { typescript: "" }),
              typescript: code,
            },
          };
          const nextRaw = JSON.stringify(nextProblem, null, 2);
          await updateProblem(savedId, nextProblem.title, nextRaw);
          if (requestId !== editorSaveRequestIdRef.current) return;

          lastPersistedCodeRef.current = code;
          currentProblemRef.current = nextProblem;
          setCurrentProblem(nextProblem);
          setCurrentRawJson(nextRaw);
          setEditorSaveStatus("saved");
        } catch {
          if (requestId !== editorSaveRequestIdRef.current) return;
          setEditorSaveStatus("error");
        }
      })();
    }, 650);

    return () => {
      window.clearTimeout(timer);
    };
  }, [code, currentSavedId]);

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

  const loadChallengeById = useCallback(
    async (id: number) => {
      setHistoryStatus({ message: t("status.loadingChallenge"), kind: null });
      try {
        const data = await getProblem(id);
        const raw = String(data.content || "");
        const problem = parseAiJson<unknown>(raw);
        if (!isSaveableDesafio(problem)) {
          throw new Error(t("status.savedNeedsTitle"));
        }
        const normalized: Problem = {
          ...problem,
          test_cases: Array.isArray(problem.test_cases)
            ? problem.test_cases
            : [],
        };
        const pretty = JSON.stringify(normalized, null, 2);
        applyProblem(normalized, pretty, { savedId: id });
        setTestCasesInput("");
        setGenerateTestsStatus(emptyStatus);
        setApplyTestsStatus(emptyStatus);
        setTestCasesOpen(false);
        setSettingsOpen(false);
        setSettingsStatus(emptyStatus);
        setHistoryStatus({ message: t("status.challengeLoaded"), kind: "ok" });
      } catch (err) {
        setCurrentProblem(null);
        setCurrentRawJson(null);
        setCurrentSavedId(null);
        setCode("");
        setResults(null);
        setSettingsOpen(false);
        setSettingsStatus(emptyStatus);
        setHistoryStatus({
          message: t("status.loadFailed", {
            error: err instanceof Error ? err.message : String(err),
          }),
          kind: "error",
        });
      }
    },
    [t]
  );

  // URL → workspace: load challenge when /challenges/:id changes (incl. back/forward)
  useEffect(() => {
    if (routeChallengeId == null) {
      if (view !== "workspace") {
        setTestCasesOpen(false);
      }
      return;
    }
    if (currentSavedId === routeChallengeId && currentProblem) {
      return;
    }
    void loadChallengeById(routeChallengeId);
  }, [
    routeChallengeId,
    currentSavedId,
    currentProblem,
    loadChallengeById,
    view,
  ]);

  function handleCriarDesafio() {
    setStatement("");
    setJsonInput("");
    setGenerateStatus(emptyStatus);
    setSaveStatus(emptyStatus);
    setCreateOpen(true);
  }

  function handleCloseCreate() {
    setCreateOpen(false);
  }

  async function handleGenerate() {
    setGenerateStatus({ message: t("status.loadingPrompt"), kind: null });
    try {
      await copyPromptWithContext("/api/prompt", statement);
      setGenerateStatus({
        message: t("status.promptCopied"),
        kind: "ok",
      });
    } catch (err) {
      setGenerateStatus({
        message: t("status.promptCopyFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

  async function handleGenerateTests() {
    setGenerateTestsStatus({
      message: t("status.loadingTestPrompt"),
      kind: null,
    });
    try {
      const context = (currentRawJson || "").trim();
      if (!context) {
        setGenerateTestsStatus({
          message: t("status.needContextForTests"),
          kind: "error",
        });
        return;
      }
      await copyPromptWithContext("/api/prompt/test-cases", context);
      setGenerateTestsStatus({
        message: t("status.testPromptCopied"),
        kind: "ok",
      });
    } catch (err) {
      setGenerateTestsStatus({
        message: t("status.promptCopyFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

  async function handleApplyTests() {
    const raw = testCasesInput.trim();
    if (!raw) {
      setApplyTestsStatus({
        message: t("status.needTestCasesJson"),
        kind: "error",
      });
      return;
    }
    if (!currentProblem) {
      setApplyTestsStatus({
        message: t("status.needChallengeForTests"),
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
      setTestCasesInput(JSON.stringify({ test_cases: testCases }, null, 2));

      if (currentSavedId) {
        setApplyTestsStatus({
          message: t("status.updatingSaved"),
          kind: null,
        });
        const saved = await updateProblem(
          currentSavedId,
          nextProblem.title,
          nextRaw
        );
        await refreshHistory();
        setApplyTestsStatus({
          message: t("status.testsAppliedSaved", {
            count: testCases.length,
            id: saved.id,
          }),
          kind: "ok",
        });
      } else {
        const shouldSave = window.confirm(
          t("status.confirmSaveApplied", { count: testCases.length })
        );
        if (shouldSave) {
          setApplyTestsStatus({
            message: t("status.savingLibrary"),
            kind: null,
          });
          const saved = await createProblem(nextProblem.title, nextRaw);
          setCurrentSavedId(saved.id);
          await refreshHistory();
          navigate(`/challenges/${saved.id}`, { replace: true });
          setApplyTestsStatus({
            message: t("status.testsAppliedSavedShort", {
              count: testCases.length,
              id: saved.id,
            }),
            kind: "ok",
          });
        } else {
          setApplyTestsStatus({
            message: t("status.testsAppliedUnsaved", {
              count: testCases.length,
            }),
            kind: "ok",
          });
        }
      }
      setTestCasesOpen(false);
    } catch (err) {
      setApplyTestsStatus({
        message: t("status.invalidJson", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    }
  }

  async function handleSaveDesafio() {
    const raw = jsonInput.trim();
    if (!raw) {
      setSaveStatus({
        message: t("status.needChallengeJson"),
        kind: "error",
      });
      return;
    }

    setSaving(true);
    setSaveStatus({ message: t("status.savingChallenge"), kind: null });
    try {
      const parsed = parseAiJson<unknown>(raw);
      if (!isSaveableDesafio(parsed)) {
        throw new Error(t("status.needTitle"));
      }
      const base: Problem = {
        ...parsed,
        test_cases: Array.isArray(parsed.test_cases) ? parsed.test_cases : [],
      };
      const { problem, seededFromExamples, count } =
        ensureInitialTestCases(base);
      const pretty = JSON.stringify(problem, null, 2);

      // Atomic: persist → refresh library → open workspace for this challenge
      const id = await persistProblem(problem, pretty, null);
      applyProblem(problem, pretty, { savedId: id });
      await refreshHistory();

      setSaveStatus({
        message: seededFromExamples
          ? t("status.challengeSavedSeeded", {
              id,
              count,
              suffix: count === 1 ? "" : "s",
            })
          : t("status.challengeSaved", { id }),
        kind: "ok",
      });
      setCreateOpen(false);
      setStatement("");
      setJsonInput("");
      setTestCasesInput("");
      setGenerateTestsStatus(emptyStatus);
      setApplyTestsStatus(emptyStatus);
      setTestCasesOpen(false);
      navigate(`/challenges/${id}`);
    } catch (err) {
      setSaveStatus({
        message: t("status.saveFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveChallengeTitle(nextTitle: string) {
    const title = nextTitle.trim();
    if (!title) {
      setSettingsStatus({
        message: t("status.needTitleValue"),
        kind: "error",
      });
      return;
    }
    if (!currentProblem || !currentSavedId || !currentRawJson) {
      setSettingsStatus({
        message: t("status.needSavedForTitle"),
        kind: "error",
      });
      return;
    }

    setSettingsSaving(true);
    setSettingsStatus({ message: t("status.updatingTitle"), kind: null });
    try {
      const nextProblem: Problem = { ...currentProblem, title };
      const nextRaw = JSON.stringify(nextProblem, null, 2);
      await updateProblem(currentSavedId, title, nextRaw);
      setCurrentProblem(nextProblem);
      setCurrentRawJson(nextRaw);
      await refreshHistory();
      setSettingsStatus({
        message: t("status.titleUpdated"),
        kind: "ok",
      });
    } catch (err) {
      setSettingsStatus({
        message: t("status.titleUpdateFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleDeleteSaved(id: number) {
    if (!window.confirm(t("status.confirmDelete"))) return;
    setHistoryStatus({ message: t("status.deleting"), kind: null });
    setSettingsStatus({ message: t("status.deleting"), kind: null });
    try {
      await deleteProblem(id);
      if (currentSavedId === id || routeChallengeId === id) {
        setCurrentSavedId(null);
        setCurrentProblem(null);
        setCurrentRawJson(null);
        lastPersistedCodeRef.current = "";
        editorSaveRequestIdRef.current += 1;
        setEditorSaveStatus("idle");
        setCode("");
        setResults(null);
        setTestCasesOpen(false);
        setSettingsOpen(false);
        setSettingsStatus(emptyStatus);
        navigate("/library");
      }
      await refreshHistory();
      setHistoryStatus({ message: t("status.challengeDeleted"), kind: "ok" });
      setSettingsStatus(emptyStatus);
    } catch (err) {
      const message = t("status.deleteFailed", {
        error: err instanceof Error ? err.message : String(err),
      });
      setHistoryStatus({ message, kind: "error" });
      setSettingsStatus({ message, kind: "error" });
    }
  }

  async function handleAttemptStarted() {
    if (currentSavedId == null) return;
    try {
      // Idempotent on the server — safe to call every first Start for this load.
      const saved = await markProblemStarted(currentSavedId);
      setProblems((prev) =>
        prev.map((p) =>
          p.id === saved.id
            ? {
                ...p,
                started: saved.started ?? true,
                started_at: saved.started_at ?? p.started_at,
                completion_ms: saved.completion_ms ?? p.completion_ms,
              }
            : p
        )
      );
    } catch {
      /* started persist is best-effort; timer still runs locally */
    }
  }

  async function handleRun() {
    if (!currentProblem) {
      setRunStatus({
        message: t("status.needChallengeToRun"),
        kind: "error",
      });
      return;
    }
    if (!code.trim()) {
      setRunStatus({
        message: t("status.needCode"),
        kind: "error",
      });
      return;
    }

    setRunning(true);
    setRunStatus({ message: t("status.runningTests"), kind: null });
    setResults(null);

    try {
      const data = await runTests(code, currentProblem);
      setResults(data);
      setRunStatus({
        message:
          data.failed === 0 ? t("status.allPassed") : t("status.someFailed"),
        kind: data.failed === 0 ? "ok" : "error",
      });

      // First all-green after the attempt timer was started → persist duration
      if (
        data.failed === 0 &&
        currentSavedId != null &&
        attemptTimerRef.current?.hasStarted()
      ) {
        const alreadyDone = problems.some(
          (p) => p.id === currentSavedId && typeof p.completion_ms === "number"
        );
        if (!alreadyDone) {
          const elapsedMs = attemptTimerRef.current.getElapsedMs();
          try {
            const saved = await markProblemCompletion(
              currentSavedId,
              elapsedMs
            );
            setProblems((prev) =>
              prev.map((p) =>
                p.id === saved.id
                  ? {
                      ...p,
                      started: saved.started,
                      started_at: saved.started_at,
                      completion_ms: saved.completion_ms,
                    }
                  : p
              )
            );
          } catch {
            /* completion persist is best-effort; run result still shown */
          }
        }
      }
    } catch (err) {
      setRunStatus({
        message: t("status.runFailed", {
          error: err instanceof Error ? err.message : String(err),
        }),
        kind: "error",
      });
    } finally {
      setRunning(false);
    }
  }

  const mainWide = view === "workspace";

  return (
    <div className="app-shell min-h-screen font-sans text-slate-900 antialiased dark:text-[#e7ecf2]">
      <div className="grid min-h-screen grid-cols-1 items-start md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]">
        <Sidebar
          view={view}
          activeChallengeId={routeChallengeId}
          problems={problems}
          folders={folders}
          status={historyStatus.message}
          statusKind={historyStatus.kind}
          onRefresh={() => void refreshHistory()}
          onCreateFolder={() => void handleCreateFolder()}
          folderSettingsStatus={folderSettingsStatus.message}
          folderSettingsStatusKind={folderSettingsStatus.kind}
          folderSettingsSaving={folderSettingsSaving}
          onRenameFolder={(folderId, name) =>
            void handleRenameFolder(folderId, name)
          }
          onMoveFolder={(folderId, direction) =>
            void handleMoveFolder(folderId, direction)
          }
          onDeleteFolder={(folderId, mode) =>
            void handleDeleteFolderWithMode(folderId, mode)
          }
          onMoveProblem={handleMoveProblem}
          onReorderProblems={handleReorderProblems}
        />

        <div
          className={
            mainWide
              ? "w-full px-3 pb-6 pt-5 sm:px-4"
              : "mx-auto w-full max-w-[920px] px-5 pb-12 pt-8 sm:px-3.5"
          }
        >
          <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <NinjaIcon className="brand-icon h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
                <h1 className="brand-title m-0 font-bold tracking-tight">
                  Dojo code
                </h1>
              </div>
              {view !== "workspace" ? (
                <p className="mt-1.5 text-base text-slate-500 dark:text-[#9aa8b8]">
                  {t("header.tagline")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className={btnPrimary}
                onClick={handleCriarDesafio}
              >
                {t("header.create")}
              </button>
              <ProfileMenu theme={theme} onToggleTheme={toggleTheme} />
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
                {t("library.title")}
              </h2>
              <p className="m-0 text-[0.95rem] text-slate-500 dark:text-[#9aa8b8]">
                {problems.length === 0
                  ? t("library.empty")
                  : t("library.summary", {
                      challenges: problems.length,
                      chSuffix: problems.length === 1 ? "" : "s",
                      tests: totalTestCases,
                      tSuffix: totalTestCases === 1 ? "" : "s",
                    })}
              </p>
            </section>
          ) : null}

          {view === "workspace" && currentProblem ? (
            <ChallengeWorkspace
              problem={currentProblem}
              code={code}
              theme={theme}
              runStatus={runStatus.message}
              runStatusKind={runStatus.kind}
              results={results}
              running={running}
              savedId={currentSavedId}
              editorSaveStatus={editorSaveStatus}
              timerRef={attemptTimerRef}
              onCodeChange={setCode}
              onRun={() => void handleRun()}
              onAttemptStarted={() => void handleAttemptStarted()}
              onOpenTestCases={() => {
                setGenerateTestsStatus(emptyStatus);
                setApplyTestsStatus(emptyStatus);
                setTestCasesOpen(true);
              }}
              onOpenSettings={() => {
                setSettingsStatus(emptyStatus);
                setSettingsOpen(true);
              }}
            />
          ) : null}

          {view === "workspace" && !currentProblem && routeChallengeId ? (
            <p className="text-sm text-slate-500 dark:text-[#9aa8b8]">
              {historyStatus.message || t("status.loadingChallenge")}
            </p>
          ) : null}

          {view !== "workspace" ? (
            <footer className="mt-2 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
              <p>{t("header.footer", { code: "child_process" })}</p>
            </footer>
          ) : null}
        </div>
      </div>

      <CreateChallengeModal
        open={createOpen}
        statement={statement}
        jsonInput={jsonInput}
        generateStatus={generateStatus.message}
        generateStatusKind={generateStatus.kind}
        saveStatus={saveStatus.message}
        saveStatusKind={saveStatus.kind}
        saving={saving}
        onClose={handleCloseCreate}
        onStatementChange={setStatement}
        onJsonChange={setJsonInput}
        onGenerate={() => void handleGenerate()}
        onSave={() => void handleSaveDesafio()}
      />

      <TestCasesModal
        open={testCasesOpen}
        testCasesInput={testCasesInput}
        generateStatus={generateTestsStatus.message}
        generateStatusKind={generateTestsStatus.kind}
        applyStatus={applyTestsStatus.message}
        applyStatusKind={applyTestsStatus.kind}
        onClose={() => setTestCasesOpen(false)}
        onInputChange={setTestCasesInput}
        onGenerate={() => void handleGenerateTests()}
        onApply={() => void handleApplyTests()}
      />

      <ChallengeSettingsModal
        open={settingsOpen}
        title={currentProblem?.title ?? ""}
        status={settingsStatus.message}
        statusKind={settingsStatus.kind}
        saving={settingsSaving}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsStatus(emptyStatus);
        }}
        onSaveTitle={(title) => void handleSaveChallengeTitle(title)}
        onDelete={() => {
          if (currentSavedId != null) {
            void handleDeleteSaved(currentSavedId);
          }
        }}
      />
    </div>
  );
}
