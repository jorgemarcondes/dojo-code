/** @typedef {import('../src/types').Problem} Problem */
/** @typedef {import('../src/types').TestCase} TestCase */
/** @typedef {import('../src/types').RunResponse} RunResponse */

/**
 * @typedef {{ id: number, title: string, created_at: string, test_case_count?: number }} SavedProblemSummary
 */

/** @type {Problem | null} */
let currentProblem = null;
/** @type {string | null} */
let currentRawJson = null;
/** @type {number | null} */
let currentSavedId = null;

const $ = (id) => document.getElementById(id);

const statementEl = $("statement");
const jsonInputEl = $("json-input");
const testCasesInputEl = $("test-cases-input");
const codeEditorEl = $("code-editor");
const generateStatus = $("generate-status");
const generateTestsStatus = $("generate-tests-status");
const applyTestsStatus = $("apply-tests-status");
const renderStatus = $("render-status");
const runStatus = $("run-status");
const historyStatus = $("history-status");
const problemPanel = $("problem-panel");
const editorPanel = $("editor-panel");
const resultsEl = $("results");
const historyList = $("history-list");
const historyEmpty = $("history-empty");
const btnSave = $("btn-save");

function setStatus(el, message, kind) {
  el.textContent = message;
  el.classList.remove("error", "ok");
  if (kind) el.classList.add(kind);
}

/**
 * Best-effort fix for common AI-generated JSON issues:
 * markdown fences, junk outside the outermost object/array, and
 * unescaped double quotes inside string values.
 * @param {string} text
 * @returns {string}
 */
function sanitizeAiJson(text) {
  let s = String(text).trim();

  // Strip markdown fences (```json ... ``` or ``` ... ```)
  const fence = s.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```\s*$/i);
  if (fence) {
    s = fence[1].trim();
  } else if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*\r?\n?/i, "").replace(/\r?\n?```\s*$/i, "").trim();
  }

  // Keep only the outermost {...} or [...] if there is leading/trailing junk
  const firstObj = s.indexOf("{");
  const firstArr = s.indexOf("[");
  let start = -1;
  let endChar = "";
  if (firstObj === -1 && firstArr === -1) {
    // nothing to extract
  } else if (firstObj === -1 || (firstArr !== -1 && firstArr < firstObj)) {
    start = firstArr;
    endChar = "]";
  } else {
    start = firstObj;
    endChar = "}";
  }
  if (start !== -1) {
    const last = s.lastIndexOf(endChar);
    if (last > start) {
      s = s.slice(start, last + 1);
    }
  }

  // Escape bare " inside string values when they are not structural closers
  let out = "";
  let inString = false;
  let escapeNext = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];

    if (escapeNext) {
      out += ch;
      escapeNext = false;
      continue;
    }

    if (ch === "\\" && inString) {
      out += ch;
      escapeNext = true;
      continue;
    }

    if (ch === '"') {
      if (!inString) {
        inString = true;
        out += ch;
        continue;
      }

      // Inside a string: is this the real closer, or a bare quote?
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      const next = j < s.length ? s[j] : "";
      // Structural continuation after a closing quote: , } ] : (or end)
      if (next === "" || next === "," || next === "}" || next === "]" || next === ":") {
        inString = false;
        out += ch;
      } else {
        // Likely a literal quote inside the value — escape it
        out += '\\"';
      }
      continue;
    }

    out += ch;
  }

  return out;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderMarkdown(md) {
  if (typeof marked !== "undefined" && marked.parse) {
    return marked.parse(md, { breaks: true });
  }
  return `<pre>${escapeHtml(md)}</pre>`;
}

function updateSaveButton() {
  btnSave.disabled = !(currentProblem && currentRawJson);
}

/**
 * @param {string} isoOrSqlite
 */
function formatTimestamp(isoOrSqlite) {
  // sql.js stores UTC as "YYYY-MM-DD HH:MM:SS"
  const normalized = String(isoOrSqlite).includes("T")
    ? isoOrSqlite
    : `${String(isoOrSqlite).replace(" ", "T")}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(isoOrSqlite);
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * @param {unknown} value
 * @returns {unknown[]}
 */
function extractTestCases(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (value && typeof value === "object" && Array.isArray(/** @type {{test_cases?: unknown}} */ (value).test_cases)) {
    return /** @type {{test_cases: unknown[]}} */ (value).test_cases;
  }
  throw new Error('JSON precisa de "test_cases" (array) ou um array de casos');
}

/**
 * @param {unknown[]} cases
 * @returns {TestCase[]}
 */
function validateTestCases(cases) {
  if (!cases.length) {
    throw new Error("test_cases não pode ser vazio");
  }
  return cases.map((item, i) => {
    if (!item || typeof item !== "object") {
      throw new Error(`test_cases[${i}] deve ser um objeto`);
    }
    const row = /** @type {{input?: unknown, expected_output?: unknown}} */ (item);
    if (typeof row.input !== "string") {
      throw new Error(`test_cases[${i}].input deve ser string`);
    }
    if (typeof row.expected_output !== "string") {
      throw new Error(`test_cases[${i}].expected_output deve ser string`);
    }
    return { input: row.input, expected_output: row.expected_output };
  });
}

/**
 * @param {TestCase[]} testCases
 */
function renderTestCasesList(testCases) {
  const countEl = $("problem-tests-count");
  const listEl = $("problem-tests");
  const n = Array.isArray(testCases) ? testCases.length : 0;
  countEl.textContent = n ? `(${n})` : "(0)";
  listEl.innerHTML = "";

  if (!n) {
    const empty = document.createElement("p");
    empty.className = "panel-hint";
    empty.textContent =
      "Nenhum caso de teste ainda. Use a seção 1b para gerar/aplicar.";
    listEl.appendChild(empty);
    return;
  }

  testCases.forEach((tc, i) => {
    const div = document.createElement("div");
    div.className = "test-case-item";
    div.innerHTML = `
      <h4>Caso ${i + 1}</h4>
      <div><strong>Input</strong></div>
      <pre>${escapeHtml(tc.input)}</pre>
      <div><strong>Expected</strong></div>
      <pre>${escapeHtml(tc.expected_output)}</pre>
    `;
    listEl.appendChild(div);
  });
}

/**
 * @param {Problem} problem
 * @param {string} [rawJson]
 * @param {{ savedId?: number | null }} [opts]
 */
function renderProblem(problem, rawJson, opts = {}) {
  currentProblem = problem;
  currentRawJson =
    typeof rawJson === "string" && rawJson.trim()
      ? rawJson.trim()
      : JSON.stringify(problem, null, 2);
  if ("savedId" in opts) {
    currentSavedId =
      typeof opts.savedId === "number" && Number.isInteger(opts.savedId)
        ? opts.savedId
        : null;
  }
  updateSaveButton();

  $("problem-title").textContent = problem.title;
  const badge = $("problem-difficulty");
  badge.textContent = problem.difficulty;
  badge.className = `badge ${String(problem.difficulty).toLowerCase()}`;

  $("problem-description").innerHTML = renderMarkdown(problem.description || "");

  const constraints = $("problem-constraints");
  constraints.innerHTML = "";
  for (const c of problem.constraints || []) {
    const li = document.createElement("li");
    li.textContent = c;
    constraints.appendChild(li);
  }

  const examples = $("problem-examples");
  examples.innerHTML = "";
  (problem.examples || []).forEach((ex, i) => {
    const div = document.createElement("div");
    div.className = "example";
    div.innerHTML = `
      <h4>Exemplo ${i + 1}</h4>
      <div><strong>Input</strong></div>
      <pre>${escapeHtml(ex.input)}</pre>
      <div><strong>Output</strong></div>
      <pre>${escapeHtml(ex.output)}</pre>
      ${
        ex.explanation
          ? `<div><strong>Explanation</strong></div><pre>${escapeHtml(ex.explanation)}</pre>`
          : ""
      }
    `;
    examples.appendChild(div);
  });

  renderTestCasesList(problem.test_cases || []);

  const notes = $("problem-notes");
  if (problem.notes) {
    notes.textContent = problem.notes;
    notes.classList.remove("hidden");
  } else {
    notes.textContent = "";
    notes.classList.add("hidden");
  }

  $("problem-signature").textContent = problem.function_signature || "";

  const starter =
    problem.starter_code && typeof problem.starter_code.typescript === "string"
      ? problem.starter_code.typescript
      : "";
  codeEditorEl.value = starter;

  problemPanel.classList.remove("hidden");
  editorPanel.classList.remove("hidden");
  resultsEl.innerHTML = "";
  setStatus(runStatus, "", null);
}

/**
 * Sync current problem JSON into the main JSON textarea and memory.
 * @param {TestCase[]} testCases
 */
function applyTestCasesToCurrentProblem(testCases) {
  if (!currentProblem) {
    throw new Error("Renderize um problema antes de aplicar casos de teste");
  }
  currentProblem = { ...currentProblem, test_cases: testCases };
  currentRawJson = JSON.stringify(currentProblem, null, 2);
  jsonInputEl.value = currentRawJson;
  renderTestCasesList(testCases);
  updateSaveButton();
}

/**
 * @param {SavedProblemSummary[]} problems
 */
function renderHistoryList(problems) {
  historyList.innerHTML = "";
  const empty = !problems.length;
  historyEmpty.classList.toggle("hidden", !empty);

  for (const item of problems) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.dataset.id = String(item.id);

    const title = document.createElement("p");
    title.className = "history-item-title";
    title.textContent = item.title;

    const meta = document.createElement("p");
    meta.className = "history-item-meta";
    const count =
      typeof item.test_case_count === "number" ? item.test_case_count : null;
    meta.textContent =
      count === null
        ? formatTimestamp(item.created_at)
        : `${count} teste${count === 1 ? "" : "s"} · ${formatTimestamp(item.created_at)}`;

    const actions = document.createElement("div");
    actions.className = "history-item-actions";

    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "btn ghost btn-sm";
    loadBtn.textContent = "Carregar";
    loadBtn.addEventListener("click", () => loadSavedProblem(item.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn danger btn-sm";
    deleteBtn.textContent = "Excluir";
    deleteBtn.addEventListener("click", () => deleteSavedProblem(item.id));

    actions.append(loadBtn, deleteBtn);
    li.append(title, meta, actions);
    historyList.appendChild(li);
  }
}

async function refreshHistory() {
  setStatus(historyStatus, "Carregando histórico…", null);
  try {
    const res = await fetch("/api/problems");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    renderHistoryList(Array.isArray(data.problems) ? data.problems : []);
    setStatus(historyStatus, "", null);
  } catch (err) {
    setStatus(
      historyStatus,
      `Falha ao listar: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
}

/**
 * @param {number} id
 */
async function loadSavedProblem(id) {
  setStatus(historyStatus, "Carregando problema…", null);
  try {
    const res = await fetch(`/api/problems/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    const raw = String(data.content || "");
    let problem;
    try {
      problem = JSON.parse(raw);
    } catch {
      problem = JSON.parse(sanitizeAiJson(raw));
    }
    if (!problem.title || !Array.isArray(problem.test_cases)) {
      throw new Error("JSON salvo precisa de title e test_cases");
    }

    jsonInputEl.value = raw;
    renderProblem(problem, raw, { savedId: id });
    setStatus(renderStatus, `Problema "${problem.title}" carregado do histórico.`, "ok");
    setStatus(historyStatus, "Problema carregado.", "ok");
  } catch (err) {
    setStatus(
      historyStatus,
      `Falha ao carregar: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
}

/**
 * @param {number} id
 */
async function deleteSavedProblem(id) {
  if (!window.confirm("Excluir este problema do histórico?")) return;
  setStatus(historyStatus, "Excluindo…", null);
  try {
    const res = await fetch(`/api/problems/${id}`, { method: "DELETE" });
    if (!res.ok && res.status !== 204) {
      let message = `HTTP ${res.status}`;
      try {
        const data = await res.json();
        if (data.error) message = data.error;
      } catch {
        /* ignore */
      }
      throw new Error(message);
    }
    if (currentSavedId === id) {
      currentSavedId = null;
    }
    await refreshHistory();
    setStatus(historyStatus, "Problema excluído.", "ok");
  } catch (err) {
    setStatus(
      historyStatus,
      `Falha ao excluir: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
}

/**
 * Persist current problem: update saved row if known, else POST new.
 * @returns {Promise<number>} saved id
 */
async function persistCurrentProblem() {
  if (!currentProblem || !currentRawJson) {
    throw new Error("Nenhum problema em memória para salvar");
  }

  if (currentSavedId) {
    const res = await fetch(`/api/problems/${currentSavedId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: currentProblem.title,
        content: currentRawJson,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return Number(data.id);
  }

  const res = await fetch("/api/problems", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: currentProblem.title,
      content: currentRawJson,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  currentSavedId = Number(data.id);
  return currentSavedId;
}

/**
 * @param {RunResponse} data
 */
function renderResults(data) {
  resultsEl.innerHTML = "";
  const summary = document.createElement("p");
  summary.className = data.failed === 0 ? "status ok" : "status error";
  summary.textContent =
    `${data.passed}/${data.total} testes passaram` +
    (data.failed ? ` (${data.failed} falharam)` : "");
  resultsEl.appendChild(summary);

  for (const r of data.results) {
    const card = document.createElement("div");
    card.className = `result-card ${r.passed ? "pass" : "fail"}`;
    const label = r.passed ? "PASS" : r.timed_out ? "TIMEOUT" : "FAIL";
    card.innerHTML = `
      <div class="result-head">
        <span>Caso #${r.index + 1}</span>
        <span class="${r.passed ? "pass-label" : "fail-label"}">${label}</span>
      </div>
      <div><strong>Input</strong></div>
      <pre>${escapeHtml(r.input)}</pre>
      <div><strong>Esperado</strong></div>
      <pre>${escapeHtml(r.expected_output)}</pre>
      <div><strong>Obtido</strong></div>
      <pre>${escapeHtml(r.actual_output || "(vazio)")}</pre>
      ${
        r.error
          ? `<div><strong>Erro</strong></div><pre>${escapeHtml(r.error)}</pre>`
          : ""
      }
      ${
        r.diff && !r.passed
          ? `<div><strong>Diff</strong></div><pre>${escapeHtml(r.diff)}</pre>`
          : ""
      }
    `;
    resultsEl.appendChild(card);
  }
}

/**
 * Build clipboard text from a prompt template + optional context body.
 * @param {string} promptUrl
 * @param {string} context
 */
async function copyPromptWithContext(promptUrl, context) {
  const res = await fetch(promptUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let prompt = await res.text();
  const body = context.trim();
  if (body) {
    prompt = `${prompt.trimEnd()}\n\n${body}\n`;
  }
  await navigator.clipboard.writeText(prompt);
}

$("btn-generate").addEventListener("click", async () => {
  setStatus(generateStatus, "Carregando prompt…", null);
  try {
    await copyPromptWithContext("/api/prompt", statementEl.value);
    setStatus(
      generateStatus,
      "Prompt copiado para a área de transferência. Cole em um AI externo e traga o JSON de volta.",
      "ok"
    );
  } catch (err) {
    setStatus(
      generateStatus,
      `Falha ao copiar prompt: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
});

$("btn-generate-tests").addEventListener("click", async () => {
  setStatus(generateTestsStatus, "Carregando prompt de testes…", null);
  try {
    // Prefer full challenge JSON when available; else statement / pasted problem JSON
    let context = "";
    if (currentRawJson && currentRawJson.trim()) {
      context = currentRawJson.trim();
    } else if (jsonInputEl.value.trim()) {
      context = jsonInputEl.value.trim();
    } else {
      context = statementEl.value.trim();
    }
    if (!context) {
      setStatus(
        generateTestsStatus,
        "Cole um enunciado, renderize um problema, ou cole JSON do desafio antes de gerar testes.",
        "error"
      );
      return;
    }
    await copyPromptWithContext("/api/prompt/test-cases", context);
    setStatus(
      generateTestsStatus,
      "Prompt de testes copiado. Cole em um AI externo e traga só o JSON de test_cases.",
      "ok"
    );
  } catch (err) {
    setStatus(
      generateTestsStatus,
      `Falha ao copiar prompt: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
});

$("btn-apply-tests").addEventListener("click", async () => {
  const raw = testCasesInputEl.value.trim();
  if (!raw) {
    setStatus(applyTestsStatus, "Cole o JSON de test_cases primeiro.", "error");
    return;
  }
  if (!currentProblem) {
    setStatus(
      applyTestsStatus,
      "Renderize um problema (ou carregue do histórico) antes de aplicar casos de teste.",
      "error"
    );
    return;
  }

  try {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = JSON.parse(sanitizeAiJson(raw));
    }
    const testCases = validateTestCases(extractTestCases(parsed));
    applyTestCasesToCurrentProblem(testCases);
    testCasesInputEl.value = JSON.stringify({ test_cases: testCases }, null, 2);

    if (currentSavedId) {
      setStatus(applyTestsStatus, "Atualizando problema salvo…", null);
      const id = await persistCurrentProblem();
      await refreshHistory();
      setStatus(
        applyTestsStatus,
        `${testCases.length} casos aplicados e salvos no histórico (#${id}).`,
        "ok"
      );
    } else {
      const shouldSave = window.confirm(
        `${testCases.length} casos aplicados na memória. Salvar no histórico agora?`
      );
      if (shouldSave) {
        setStatus(applyTestsStatus, "Salvando no histórico…", null);
        const id = await persistCurrentProblem();
        await refreshHistory();
        setStatus(
          applyTestsStatus,
          `${testCases.length} casos aplicados e salvos (#${id}).`,
          "ok"
        );
      } else {
        setStatus(
          applyTestsStatus,
          `${testCases.length} casos aplicados no problema atual (não salvo).`,
          "ok"
        );
      }
    }
  } catch (err) {
    setStatus(
      applyTestsStatus,
      `JSON inválido: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
});

$("btn-load-example").addEventListener("click", async () => {
  setStatus(renderStatus, "Carregando exemplo…", null);
  try {
    const res = await fetch("/api/example/two-sum");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const problem = await res.json();
    const raw = JSON.stringify(problem, null, 2);
    jsonInputEl.value = raw;
    renderProblem(problem, raw, { savedId: null });
    setStatus(renderStatus, "Exemplo Two Sum carregado.", "ok");
  } catch (err) {
    setStatus(
      renderStatus,
      `Falha ao carregar exemplo: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  }
});

$("btn-render").addEventListener("click", () => {
  const raw = jsonInputEl.value.trim();
  if (!raw) {
    setStatus(renderStatus, "Cole um JSON de problema primeiro.", "error");
    return;
  }

  try {
    let problem;
    try {
      problem = JSON.parse(raw);
    } catch {
      problem = JSON.parse(sanitizeAiJson(raw));
    }
    if (!problem.title || !Array.isArray(problem.test_cases)) {
      throw new Error("JSON precisa de title e test_cases");
    }
    const pretty = JSON.stringify(problem, null, 2);
    jsonInputEl.value = pretty;
    renderProblem(problem, pretty, { savedId: null });
    setStatus(renderStatus, "Problema renderizado.", "ok");
  } catch (err) {
    setStatus(
      renderStatus,
      `JSON inválido: ${err instanceof Error ? err.message : String(err)}. Corrija aspas não escapadas (ex.: \\" dentro de strings) ou use o botão de exemplo.`,
      "error"
    );
  }
});

$("btn-save").addEventListener("click", async () => {
  if (!currentProblem || !currentRawJson) {
    setStatus(renderStatus, "Renderize um problema antes de salvar.", "error");
    return;
  }

  btnSave.disabled = true;
  setStatus(renderStatus, "Salvando no histórico…", null);
  try {
    const id = await persistCurrentProblem();
    await refreshHistory();
    setStatus(renderStatus, `Salvo no histórico (#${id}).`, "ok");
  } catch (err) {
    setStatus(
      renderStatus,
      `Falha ao salvar: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  } finally {
    updateSaveButton();
  }
});

$("btn-refresh-history").addEventListener("click", () => {
  refreshHistory();
});

refreshHistory();

$("btn-run").addEventListener("click", async () => {
  if (!currentProblem) {
    setStatus(runStatus, "Renderize um problema antes de rodar.", "error");
    return;
  }
  const code = codeEditorEl.value;
  if (!code.trim()) {
    setStatus(runStatus, "Escreva uma solução TypeScript.", "error");
    return;
  }

  const btn = $("btn-run");
  btn.disabled = true;
  setStatus(runStatus, "Rodando testes localmente…", null);
  resultsEl.innerHTML = "";

  try {
    const res = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, problem: currentProblem }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    renderResults(data);
    setStatus(
      runStatus,
      data.failed === 0 ? "Todos os testes passaram." : "Alguns testes falharam.",
      data.failed === 0 ? "ok" : "error"
    );
  } catch (err) {
    setStatus(
      runStatus,
      `Falha ao rodar: ${err instanceof Error ? err.message : String(err)}`,
      "error"
    );
  } finally {
    btn.disabled = false;
  }
});
