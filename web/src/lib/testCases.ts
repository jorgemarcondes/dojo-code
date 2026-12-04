import type { Example, Problem, TestCase } from "@shared/types";

export function extractTestCases(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (
    value &&
    typeof value === "object" &&
    Array.isArray((value as { test_cases?: unknown }).test_cases)
  ) {
    return (value as { test_cases: unknown[] }).test_cases;
  }
  throw new Error('JSON needs "test_cases" (array) or an array of cases');
}

export function validateTestCases(cases: unknown[]): TestCase[] {
  if (!cases.length) {
    throw new Error("test_cases cannot be empty");
  }
  return cases.map((item, i) => {
    if (!item || typeof item !== "object") {
      throw new Error(`test_cases[${i}] must be an object`);
    }
    const row = item as { input?: unknown; expected_output?: unknown };
    if (typeof row.input !== "string") {
      throw new Error(`test_cases[${i}].input must be a string`);
    }
    if (typeof row.expected_output !== "string") {
      throw new Error(`test_cases[${i}].expected_output must be a string`);
    }
    return { input: row.input, expected_output: row.expected_output };
  });
}

function fromExamples(examples: Example[] | undefined): TestCase[] {
  if (!Array.isArray(examples)) return [];
  return examples
    .filter(
      (ex) =>
        ex &&
        typeof ex.input === "string" &&
        typeof ex.output === "string" &&
        ex.input.trim() !== ""
    )
    .slice(0, 3)
    .map((ex) => ({
      input: ex.input,
      expected_output: ex.output,
    }));
}

/**
 * Normalize test_cases on save. Keeps existing cases; if empty, maps up to
 * three cases from the desafio's own `examples` field. Does not invent
 * placeholders or load any bundled sample desafio.
 */
export function ensureInitialTestCases(problem: Problem): {
  problem: Problem;
  seededFromExamples: boolean;
  count: number;
} {
  const existing = Array.isArray(problem.test_cases)
    ? problem.test_cases.filter(
        (tc) =>
          tc &&
          typeof tc.input === "string" &&
          typeof tc.expected_output === "string"
      )
    : [];

  if (existing.length > 0) {
    return {
      problem: { ...problem, test_cases: existing },
      seededFromExamples: false,
      count: existing.length,
    };
  }

  const fromEx = fromExamples(problem.examples);
  return {
    problem: { ...problem, test_cases: fromEx },
    seededFromExamples: fromEx.length > 0,
    count: fromEx.length,
  };
}
