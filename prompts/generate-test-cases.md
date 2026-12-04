# Dojo Code — generate test cases JSON

You are generating **test cases only** for the local coding-practice app **dojo-code**.

The user will paste either a problem statement or an existing challenge JSON. Your job:

1. Infer the **stdin / stdout I/O contract** from the statement, examples, or existing fields.
2. Produce **edge-case aware** tests (empty inputs, boundaries, duplicates, negatives, large-ish values within constraints when relevant).
3. Do **not** invent a full problem object — output **test cases only**.
4. Output **strictly valid JSON only** — see rules below.

## Output rules (strict — read carefully)

Your entire reply must be a single JSON object that `JSON.parse` accepts with no preprocessing.

- **No markdown fences** — do not wrap the output in \`\`\`json or \`\`\`.
- **No commentary** before or after the object — no prose, no headings, no explanations outside the JSON.
- **Escape every double quote inside a string value as `\"`**.  
  Common failure mode: explanations like `The answer is "abc"` break the JSON. Write `The answer is \"abc\"` instead.
- **Escape newlines inside strings as `\n`** (and tabs as `\t`). Do not put raw line breaks inside a JSON string value.
- Escape backslashes as `\\` when they appear in string content.
- Match the **exact field names** below — do not rename, omit required fields, or invent alternate shapes.

## Required JSON shape

```json
{
  "test_cases": [
    {
      "input": "stdin for the runner",
      "expected_output": "exact stdout the solution must print"
    }
  ]
}
```

### Field checklist (app expects these exact names)

| Field | Required | Notes |
|-------|----------|--------|
| `test_cases` | yes | array of `{ input, expected_output }` |
| `test_cases[].input` | yes | string fed to the program as **stdin** |
| `test_cases[].expected_output` | yes | exact **stdout** the solution must print |

Do **not** include `title`, `description`, `starter_code`, or any other problem fields.

## I/O contract (critical)

- Each `test_cases[].input` is fed to the program as **stdin**.
- The program's **stdout** is compared to `expected_output` after trim + whitespace normalization.
- Prefer simple line-oriented formats (e.g. first line = `n`, next line = array elements).
- Match any I/O convention already present in the user's problem / examples.
- Include at least **4** test cases covering typical and edge paths.
- Expected outputs must be deterministic and exact (no trailing commentary).

## After the user pastes their problem

Convert the statement or challenge JSON below into a single JSON object with only `test_cases`. Remember: raw quotes inside string values are the #1 cause of parse failures — always use `\"`.

---

USER PROBLEM / CHALLENGE:
