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
  throw new Error('JSON precisa de "test_cases" (array) ou um array de casos');
}

export function validateTestCases(cases: unknown[]): TestCase[] {
  if (!cases.length) {
    throw new Error("test_cases não pode ser vazio");
  }
  return cases.map((item, i) => {
    if (!item || typeof item !== "object") {
      throw new Error(`test_cases[${i}] deve ser um objeto`);
    }
    const row = item as { input?: unknown; expected_output?: unknown };
    if (typeof row.input !== "string") {
      throw new Error(`test_cases[${i}].input deve ser string`);
    }
    if (typeof row.expected_output !== "string") {
      throw new Error(`test_cases[${i}].expected_output deve ser string`);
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

/** Placeholder stdin/stdout pairs when the desafio has no examples yet. */
function seededPlaceholders(): TestCase[] {
  return [
    { input: "1\n", expected_output: "1" },
    { input: "2\n", expected_output: "2" },
    { input: "0\n", expected_output: "0" },
  ];
}

/**
 * Ensure a desafio has a few initial test cases when saving.
 * Keeps existing cases; otherwise maps examples → cases; otherwise seeds.
 */
export function ensureInitialTestCases(problem: Problem): {
  problem: Problem;
  seeded: boolean;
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
      seeded: false,
      count: existing.length,
    };
  }

  const fromEx = fromExamples(problem.examples);
  const next = fromEx.length > 0 ? fromEx : seededPlaceholders();
  return {
    problem: { ...problem, test_cases: next },
    seeded: true,
    count: next.length,
  };
}
