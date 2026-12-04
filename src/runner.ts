import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Problem, RunResponse, TestCaseResult } from "./types.js";

const TIMEOUT_MS = 3000;

/** CSI / OSC / single-char ANSI escapes (e.g. chalk, util.inspect colors). */
const ANSI_ESCAPE_RE =
  /\u001B(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001B]*(?:\u0007|\u001B\\)|[@-Z\\-_])|\u009B[[0-?]*[ -/]*[@-~]/g;

/** Remove ANSI color/control sequences so UI diffs stay plain text. */
export function stripAnsi(value: string): string {
  return value.replace(ANSI_ESCAPE_RE, "");
}

/** Trim and collapse internal whitespace for stable stdout comparison. */
export function normalizeOutput(value: string): string {
  return stripAnsi(value).trim().replace(/\s+/g, " ");
}

export function makeDiff(expected: string, actual: string): string {
  const cleanExpected = stripAnsi(expected);
  const cleanActual = stripAnsi(actual);
  return [
    "--- expected",
    cleanExpected.length ? cleanExpected : "(empty)",
    "+++ actual",
    cleanActual.length ? cleanActual : "(empty)",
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
        env: {
          ...process.env,
          NODE_NO_WARNINGS: "1",
          // Prevent chalk / util.inspect / libraries from coloring piped stdout.
          FORCE_COLOR: "0",
          NO_COLOR: "1",
        },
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

    const finish = (exitCode: number | null, errMessage?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout: stripAnsi(stdout),
        stderr: stripAnsi(stderr || errMessage || ""),
        timedOut,
        exitCode,
      });
    };

    child.on("error", (err) => {
      finish(null, err.message);
    });

    child.on("close", (code) => {
      finish(code);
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
      const input = stripAnsi(tc.input);
      const expected = stripAnsi(tc.expected_output);
      const run = await runOnce(codePath, tc.input, TIMEOUT_MS);
      const actual = run.stdout;

      if (run.timedOut) {
        failed += 1;
        results.push({
          index: i,
          input,
          expected_output: expected,
          actual_output: actual,
          passed: false,
          timed_out: true,
          error: `Timeout after ${TIMEOUT_MS}ms`,
          diff: makeDiff(expected, actual),
        });
        continue;
      }

      if (run.exitCode !== 0) {
        failed += 1;
        results.push({
          index: i,
          input,
          expected_output: expected,
          actual_output: actual,
          passed: false,
          timed_out: false,
          error: run.stderr.trim() || `Process exited with code ${run.exitCode}`,
          diff: makeDiff(expected, actual),
        });
        continue;
      }

      const expectedNorm = normalizeOutput(expected);
      const actualNorm = normalizeOutput(actual);
      const ok = expectedNorm === actualNorm;

      if (ok) {
        passed += 1;
        results.push({
          index: i,
          input,
          expected_output: expected,
          actual_output: actual,
          passed: true,
          timed_out: false,
        });
      } else {
        failed += 1;
        results.push({
          index: i,
          input,
          expected_output: expected,
          actual_output: actual,
          passed: false,
          timed_out: false,
          diff: makeDiff(expected, actual),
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
