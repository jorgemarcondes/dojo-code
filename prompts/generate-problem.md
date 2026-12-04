# Dojo Code — generate problem JSON

You are generating a **coding-practice problem** for the local app **dojo-code**.

The user will paste a problem statement (any language). Your job:

1. **Rewrite clearly** in Portuguese or English (match the user's language), preserving the original logic and intent.
2. Keep the algorithmic difficulty faithful to the statement.
3. Produce **edge-case aware** `test_cases` (empty inputs, boundaries, duplicates, large-ish values within constraints when relevant).
4. Provide **TypeScript** `starter_code` that:
   - reads **stdin**
   - writes the answer to **stdout**
   - leaves a clear place for the user to implement the solution
5. Output **JSON only** — no markdown fences, no commentary before or after the object.

## Required JSON shape

```json
{
  "title": "string",
  "difficulty": "Easy | Medium | Hard | Custom",
  "description": "Markdown problem statement",
  "constraints": ["string", "..."],
  "examples": [
    {
      "input": "stdin sample",
      "output": "stdout sample",
      "explanation": "optional"
    }
  ],
  "test_cases": [
    {
      "input": "stdin for the runner",
      "expected_output": "exact stdout the solution must print"
    }
  ],
  "starter_code": {
    "typescript": "// full TS file that reads stdin / writes stdout"
  },
  "function_signature": "function name(...): ReturnType",
  "notes": "optional hints for the solver"
}
```

## I/O contract (critical)

- Each `test_cases[].input` is fed to the program as **stdin**.
- The program's **stdout** is compared to `expected_output` after trim + whitespace normalization.
- Prefer simple line-oriented formats (e.g. first line = `n`, next line = array elements).
- `examples[].input` / `examples[].output` should match the same I/O convention so they are useful as samples.
- Include at least **4** test cases covering typical and edge paths.
- `starter_code.typescript` must be a complete runnable file skeleton (imports allowed; prefer Node built-ins).

## After the user pastes their problem

Convert the statement below into a single JSON object that validates against dojo-code's `schema.json`.

---

USER PROBLEM STATEMENT:

