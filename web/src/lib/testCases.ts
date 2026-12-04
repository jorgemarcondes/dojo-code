import type { TestCase } from "@shared/types";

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
