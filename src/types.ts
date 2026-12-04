export type Difficulty = "Easy" | "Medium" | "Hard" | "Custom";

export interface Example {
  input: string;
  output: string;
  explanation?: string;
}

export interface TestCase {
  input: string;
  expected_output: string;
}

export interface StarterCode {
  typescript: string;
}

export interface Problem {
  title: string;
  difficulty: Difficulty;
  description: string;
  constraints: string[];
  examples: Example[];
  test_cases: TestCase[];
  starter_code: StarterCode;
  function_signature: string;
  notes?: string;
}

export interface RunRequest {
  code: string;
  problem: Problem;
}

export interface TestCaseResult {
  index: number;
  input: string;
  expected_output: string;
  actual_output: string;
  passed: boolean;
  timed_out: boolean;
  error?: string;
  diff?: string;
}

export interface RunResponse {
  passed: number;
  failed: number;
  total: number;
  results: TestCaseResult[];
}
