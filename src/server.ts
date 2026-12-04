import express from "express";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runTests } from "./runner.js";
import type { Problem, RunRequest } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const webDir = join(root, "web");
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
app.use(express.static(webDir));

app.get("/api/prompt", async (_req, res) => {
  try {
    const prompt = await readFile(
      join(promptsDir, "generate-problem.md"),
      "utf8"
    );
    res.type("text/plain").send(prompt);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to read prompt template" });
  }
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

app.listen(PORT, () => {
  console.log(`dojo-code listening on http://localhost:${PORT}`);
});
