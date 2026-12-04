import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Problem, RunResponse, TestCaseResult } from "./types.js";

const TIMEOUT_MS = 3000;

/** Trim and collapse internal whitespace for stable stdout comparison. */
export function normalizeOutput(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function makeDiff(expected: string, actual: string): string {
  return [
    "--- expected",
    expected.length ? expected : "(empty)",
    "+++ actual",
    actual.length ? actual : "(empty)",
  ].join("\n");
}

function runOnce(
  codePath: string,
  input: string,
  timeoutMs: number
): Promise<{ stdout: string; stderr: string; timedOut: boolean; exitCode: number | null }> {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", codePath],
      {
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...process.env, NODE_NO_WARNINGS: "1" },
      }
    );

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: stderr || err.message,
        timedOut,
        exitCode: null,
      });
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout,
        stderr,
        timedOut,
        exitCode: code,
      });
    });

    child.stdin.write(input);
    child.stdin.end();
  });
}

export async function runTests(
  code: string,
  problem: Problem
): Promise<RunResponse> {
  const dir = await mkdtemp(join(tmpdir(), "dojo-code-"));
  const codePath = join(dir, "solution.ts");

  try {
    await writeFile(codePath, code, "utf8");

    const results: TestCaseResult[] = [];
    let passed = 0;
    let failed = 0;

    for (let i = 0; i < problem.test_cases.length; i++) {
      const tc = problem.test_cases[i];
      const run = await runOnce(codePath, tc.input, TIMEOUT_MS);

      if (run.timedOut) {
        failed += 1;
        results.push({
          index: i,
          input: tc.input,
          expected_output: tc.expected_output,
          actual_output: run.stdout,
          passed: false,
          timed_out: true,
          error: `Timeout after ${TIMEOUT_MS}ms`,
          diff: makeDiff(tc.expected_output, run.stdout),
        });
        continue;
      }

      if (run.exitCode !== 0) {
        failed += 1;
        results.push({
          index: i,
          input: tc.input,
          expected_output: tc.expected_output,
          actual_output: run.stdout,
          passed: false,
          timed_out: false,
          error: run.stderr.trim() || `Process exited with code ${run.exitCode}`,
          diff: makeDiff(tc.expected_output, run.stdout),
        });
        continue;
      }

      const expectedNorm = normalizeOutput(tc.expected_output);
      const actualNorm = normalizeOutput(run.stdout);
      const ok = expectedNorm === actualNorm;

      if (ok) {
        passed += 1;
        results.push({
          index: i,
          input: tc.input,
          expected_output: tc.expected_output,
          actual_output: run.stdout,
          passed: true,
          timed_out: false,
        });
      } else {
        failed += 1;
        results.push({
          index: i,
          input: tc.input,
          expected_output: tc.expected_output,
          actual_output: run.stdout,
          passed: false,
          timed_out: false,
          diff: makeDiff(tc.expected_output, run.stdout),
        });
      }
    }

    return {
      passed,
      failed,
      total: problem.test_cases.length,
      results,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
