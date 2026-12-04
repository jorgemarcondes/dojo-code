# dojo-code

Local coding-practice dojo: paste a problem statement, generate structured JSON with an external AI, write a TypeScript solution, and run tests entirely on your machine.

## Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** 9+

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Workflow

1. Paste a problem statement in the UI.
2. Click **Gerar JSON** — copies `prompts/generate-problem.md` (plus your statement) to the clipboard.
3. Paste that prompt into an external AI and ask for JSON only.
4. Paste the AI JSON into the UI and click **Renderizar problema**.
5. Edit the TypeScript starter (stdin → stdout).
6. Click **Rodar testes** — the local Express server writes a temp file and runs each `test_cases` entry via `child_process` (3s timeout per case).

You can also click **Carregar exemplo Two Sum** to try the bundled `examples/two-sum.json` without an AI.

## Problem JSON schema

See [`schema.json`](./schema.json). Required fields:

| Field | Description |
| --- | --- |
| `title` | Problem title |
| `difficulty` | `Easy` \| `Medium` \| `Hard` \| `Custom` |
| `description` | Markdown statement |
| `constraints` | Array of strings |
| `examples` | `{ input, output, explanation? }[]` |
| `test_cases` | `{ input, expected_output }[]` (stdin / stdout) |
| `starter_code.typescript` | Full TS file skeleton |
| `function_signature` | Suggested signature |
| `notes` | Optional |

Stdout is compared after **trim** and **whitespace normalization** (collapse runs of whitespace to a single space).

## Project layout

```
dojo-code/
├── README.md
├── LICENSE
├── package.json
├── tsconfig.json
├── schema.json
├── prompts/generate-problem.md
├── examples/two-sum.json
├── src/
│   ├── server.ts    # Express + static web + /api/run
│   ├── runner.ts    # local child_process test runner
│   └── types.ts
└── web/
    ├── index.html
    ├── app.js
    └── style.css
```

## Safety / responsibility

- Execution is **100% local** (`tsx` via Node `child_process` on a temp file). There is no remote judge.
- You are responsible for any problem content or code produced by an external AI.
- Do not paste untrusted JSON/code into a shared machine without reviewing it first.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start server with file watch (`tsx watch`) |
| `npm start` | Start server once |
| `npm run typecheck` | `tsc --noEmit` |
