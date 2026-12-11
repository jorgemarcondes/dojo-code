import express from "express";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DB_PATH,
  createFolder,
  deleteFolderByMode,
  deleteProblem,
  getProblem,
  listFolders,
  listProblems,
  reorderFolders,
  reorderProblemsInContainer,
  saveProblem,
  setProblemCompletion,
  setProblemFolder,
  setProblemStarted,
  updateFolder,
  updateProblem,
} from "./problems-db.js";
import { runTests } from "./runner.js";
import type { Problem, RunRequest } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const webDistDir = join(root, "web", "dist");
const promptsDir = join(root, "prompts");
const examplesDir = join(root, "examples");

const PORT = Number(process.env.PORT) || 3000;

function isProblem(value: unknown): value is Problem {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.title === "string" &&
    typeof p.difficulty === "string" &&
    typeof p.description === "string" &&
    Array.isArray(p.constraints) &&
    Array.isArray(p.examples) &&
    Array.isArray(p.test_cases) &&
    typeof p.starter_code === "object" &&
    p.starter_code !== null &&
    typeof (p.starter_code as { typescript?: unknown }).typescript === "string" &&
    typeof p.function_signature === "string"
  );
}

const app = express();
app.use(express.json({ limit: "2mb" }));

const PROMPT_FILES = {
  problem: "generate-problem.md",
  "test-cases": "generate-test-cases.md",
} as const;

async function sendPrompt(
  res: express.Response,
  key: keyof typeof PROMPT_FILES
): Promise<void> {
  try {
    const prompt = await readFile(join(promptsDir, PROMPT_FILES[key]), "utf8");
    res.type("text/plain").send(prompt);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to read prompt template" });
  }
}

app.get("/api/prompt", async (_req, res) => {
  await sendPrompt(res, "problem");
});

app.get("/api/prompt/test-cases", async (_req, res) => {
  await sendPrompt(res, "test-cases");
});

app.get("/api/example/two-sum", async (_req, res) => {
  try {
    const raw = await readFile(join(examplesDir, "two-sum.json"), "utf8");
    res.type("application/json").send(raw);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to read example" });
  }
});

app.get("/api/schema", async (_req, res) => {
  try {
    const raw = await readFile(join(root, "schema.json"), "utf8");
    res.type("application/json").send(raw);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to read schema" });
  }
});

app.post("/api/run", async (req, res) => {
  try {
    const body = req.body as Partial<RunRequest>;
    if (!body || typeof body.code !== "string" || !isProblem(body.problem)) {
      res.status(400).json({
        error:
          "Request must include { code: string, problem: Problem } matching the dojo-code schema",
      });
      return;
    }

    if (!body.problem.test_cases.length) {
      res.status(400).json({ error: "problem.test_cases must not be empty" });
      return;
    }

    const result = await runTests(body.code, body.problem);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to run tests",
    });
  }
});

app.get("/api/folders", async (_req, res) => {
  try {
    const folders = await listFolders();
    res.json({ folders });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to list folders",
    });
  }
});

app.post("/api/folders", async (req, res) => {
  try {
    const body = req.body as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const folder = await createFolder(name);
    res.status(201).json(folder);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create folder",
    });
  }
});

app.put("/api/folders/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid folder id" });
      return;
    }
    const body = req.body as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const folder = await updateFolder(id, name);
    if (!folder) {
      res.status(404).json({ error: "Folder not found" });
      return;
    }
    res.json(folder);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to update folder",
    });
  }
});

app.delete("/api/folders/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid folder id" });
      return;
    }
    const body = req.body as { mode?: unknown };
    const mode =
      body.mode === "delete-challenges" ? "delete-challenges" : "move-to-root";
    const deleted = await deleteFolderByMode(id, mode);
    if (!deleted) {
      res.status(404).json({ error: "Folder not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to delete folder",
    });
  }
});

app.patch("/api/folders/reorder", async (req, res) => {
  try {
    const body = req.body as { ordered_ids?: unknown };
    if (!Array.isArray(body.ordered_ids)) {
      res.status(400).json({ error: "ordered_ids must be an array" });
      return;
    }

    const orderedIds = body.ordered_ids.map((value) => Number(value));
    if (orderedIds.some((id) => !Number.isInteger(id) || id < 1)) {
      res.status(400).json({ error: "ordered_ids must contain positive integers" });
      return;
    }

    const folders = await reorderFolders(orderedIds);
    res.json({ folders });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to reorder folders",
    });
  }
});

app.get("/api/problems", async (_req, res) => {
  try {
    const problems = await listProblems();
    res.json({ problems });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to list problems",
    });
  }
});

app.patch("/api/problems/:id/folder", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }

    const body = req.body as { folder_id?: unknown };
    let folderId: number | null = null;
    if (body.folder_id === null || body.folder_id === undefined) {
      folderId = null;
    } else {
      const n = Number(body.folder_id);
      if (!Number.isInteger(n) || n < 1) {
        res.status(400).json({ error: "folder_id must be a positive integer or null" });
        return;
      }
      folderId = n;
    }

    const saved = await setProblemFolder(id, folderId);
    if (!saved) {
      res.status(404).json({ error: "Problem or folder not found" });
      return;
    }
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to move problem",
    });
  }
});

app.patch("/api/problems/reorder", async (req, res) => {
  try {
    const body = req.body as {
      folder_id?: unknown;
      ordered_ids?: unknown;
    };

    let folderId: number | null = null;
    if (body.folder_id === null || body.folder_id === undefined) {
      folderId = null;
    } else {
      const n = Number(body.folder_id);
      if (!Number.isInteger(n) || n < 1) {
        res.status(400).json({ error: "folder_id must be a positive integer or null" });
        return;
      }
      folderId = n;
    }

    if (!Array.isArray(body.ordered_ids)) {
      res.status(400).json({ error: "ordered_ids must be an array" });
      return;
    }

    const orderedIds = body.ordered_ids.map((value) => Number(value));
    if (orderedIds.some((id) => !Number.isInteger(id) || id < 1)) {
      res.status(400).json({ error: "ordered_ids must contain positive integers" });
      return;
    }

    const problems = await reorderProblemsInContainer(folderId, orderedIds);
    res.json({ problems });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to reorder problems",
    });
  }
});

app.get("/api/problems/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }
    const problem = await getProblem(id);
    if (!problem) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.json(problem);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to get problem",
    });
  }
});

app.post("/api/problems", async (req, res) => {
  try {
    const body = req.body as { title?: unknown; content?: unknown };
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    if (!title) {
      res.status(400).json({ error: "title is required" });
      return;
    }
    if (!content) {
      res.status(400).json({ error: "content (raw JSON) is required" });
      return;
    }

    // Validate JSON shape lightly so we only store parseable problems
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      res.status(400).json({ error: "content must be valid JSON" });
      return;
    }
    if (!parsed || typeof parsed !== "object") {
      res.status(400).json({ error: "content must be a JSON object" });
      return;
    }

    const saved = await saveProblem(title, content);
    res.status(201).json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to save problem",
    });
  }
});

app.put("/api/problems/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }

    const body = req.body as { title?: unknown; content?: unknown };
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    if (!title) {
      res.status(400).json({ error: "title is required" });
      return;
    }
    if (!content) {
      res.status(400).json({ error: "content (raw JSON) is required" });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      res.status(400).json({ error: "content must be valid JSON" });
      return;
    }
    if (!parsed || typeof parsed !== "object") {
      res.status(400).json({ error: "content must be a JSON object" });
      return;
    }

    const saved = await updateProblem(id, title, content);
    if (!saved) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to update problem",
    });
  }
});

app.delete("/api/problems/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }
    const deleted = await deleteProblem(id);
    if (!deleted) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to delete problem",
    });
  }
});

app.patch("/api/problems/:id/started", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }

    const saved = await setProblemStarted(id);
    if (!saved) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to mark started",
    });
  }
});

app.patch("/api/problems/:id/completion", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Invalid problem id" });
      return;
    }

    const body = req.body as { completion_ms?: unknown };
    const completionMs =
      typeof body.completion_ms === "number"
        ? body.completion_ms
        : Number(body.completion_ms);
    if (!Number.isFinite(completionMs) || completionMs < 0) {
      res.status(400).json({ error: "completion_ms must be a non-negative number" });
      return;
    }

    const saved = await setProblemCompletion(id, completionMs);
    if (!saved) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error:
        err instanceof Error ? err.message : "Failed to save completion",
    });
  }
});

const hasWebDist = existsSync(join(webDistDir, "index.html"));
if (hasWebDist) {
  app.use(express.static(webDistDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) {
      next();
      return;
    }
    res.sendFile(join(webDistDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`dojo-code API on http://localhost:${PORT}`);
  console.log(`problem history db: ${DB_PATH}`);
  if (hasWebDist) {
    console.log(`serving UI from web/dist`);
  } else {
    console.log(
      `web/dist missing — run "npm run build", or use "npm run dev" (Vite on :5173)`
    );
  }
});
