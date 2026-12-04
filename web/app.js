/** @typedef {import('../src/types').Problem} Problem */
/** @typedef {import('../src/types').RunResponse} RunResponse */

/** @type {Problem | null} */
let currentProblem = null;

const $ = (id) => document.getElementById(id);

const statementEl = $("statement");
const jsonInputEl = $("json-input");
const codeEditorEl = $("code-editor");
const generateStatus = $("generate-status");
const renderStatus = $("render-status");
const runStatus = $("run-status");
const problemPanel = $("problem-panel");
const editorPanel = $("editor-panel");
const resultsEl = $("results");

function setStatus(el, message, kind) {
  el.textContent = message;
  el.classList.remove("error", "ok");
  if (kind) el.classList.add(kind);
}

/**
 * Best-effort fix for common AI-generated JSON issues:
 * markdown fences, junk outside the outermost object, and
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

  // Keep only the outermost {...} if there is leading/trailing junk
  const firstBrace = s.indexOf("{");
  const lastBrace = s.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    s = s.slice(firstBrace, lastBrace + 1);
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

/**
 * @param {Problem} problem
 */
function renderProblem(problem) {
  currentProblem = problem;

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
 * @param {RunResponse} data
 */
function renderResults(data) {
  resultsEl.innerHTML = "";
  const summary = document.createElement("p");
  summary.className = data.failed === 0 ? "status ok" : "status error";
  summary.textContent = `${data.passed}/${data.total} testes passaram` +
    (data.failed ? ` (${data.failed} falharam)` : "");
  resultsEl.appendChild(summary);

  for (const r of data.results) {
    const card = document.createElement("div");
    card.className = `result-card ${r.passed ? "pass" : "fail"}`;
    const label = r.passed
      ? "PASS"
      : r.timed_out
        ? "TIMEOUT"
        : "FAIL";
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

$("btn-generate").addEventListener("click", async () => {
  setStatus(generateStatus, "Carregando prompt…", null);
  try {
    const res = await fetch("/api/prompt");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let prompt = await res.text();
    const statement = statementEl.value.trim();
    if (statement) {
      prompt = `${prompt.trimEnd()}\n\n${statement}\n`;
    }
    await navigator.clipboard.writeText(prompt);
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

$("btn-load-example").addEventListener("click", async () => {
  setStatus(renderStatus, "Carregando exemplo…", null);
  try {
    const res = await fetch("/api/example/two-sum");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const problem = await res.json();
    jsonInputEl.value = JSON.stringify(problem, null, 2);
    renderProblem(problem);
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
    renderProblem(problem);
    setStatus(renderStatus, "Problema renderizado.", "ok");
  } catch (err) {
    setStatus(
      renderStatus,
      `JSON inválido: ${err instanceof Error ? err.message : String(err)}. Corrija aspas não escapadas (ex.: \\" dentro de strings) ou use o botão de exemplo.`,
      "error"
    );
  }
});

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
