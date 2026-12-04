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

Dev starts **both** the Express API (`:3000` by default) and the Vite React UI (`:5173`) via `concurrently`. Open [http://localhost:5173](http://localhost:5173) — Vite proxies `/api` to Express using the same `PORT` (or `API_URL` / `VITE_API_PROXY_TARGET` if set).

If port `3000` is already taken (for example by Cursor Helper), set `PORT` once for both processes:

```bash
PORT=3001 npm run dev
```

`concurrently` passes that env to Express and Vite, so the API listens on `3001` and the `/api` proxy targets it.

Production-style (API serves the built UI):

```bash
npm run build
npm start
```

Then open [http://localhost:3000](http://localhost:3000) (or whatever `PORT` you set).

## Workflow

1. Paste a problem statement in the UI.
2. Click **Gerar JSON** — copies `prompts/generate-problem.md` (plus your statement) to the clipboard.
3. Paste that prompt into an external AI and ask for JSON only.
4. Paste the AI JSON into the UI and click **Renderizar problema**.
5. (Optional) Click **Gerar testes (copiar prompt)** — copies `prompts/generate-test-cases.md` plus the current problem/statement. Paste the AI `test_cases` JSON and click **Aplicar casos de teste** to attach them (updates a saved history row via `PUT`, or asks to save if none yet).
6. Edit the TypeScript starter (stdin → stdout).
7. Click **Rodar testes** — the local Express server writes a temp file and runs each `test_cases` entry via `child_process` (3s timeout per case).

You can also click **Carregar exemplo Two Sum** to try the bundled `examples/two-sum.json` without an AI.

The problem view lists attached test cases (count + input/expected). The sidebar shows each saved problem’s test-case count.

Use **Tema claro / Tema escuro** to toggle class-based light/dark mode (preference stored in `localStorage`).

## Problem history

The left sidebar lists problems you save locally (always visible on page load):

1. Render a problem (paste JSON or load the example).
2. Click **Salvar no histórico**.
3. Later, use **Carregar** to put the saved JSON back into the editor and re-render it.
4. **Excluir** removes an entry.

Persistence uses **sql.js** (pure-JS SQLite) on the server. The database file is written to:

```text
data/problems.db
```

That path is gitignored (`*.db`, `data/`). No native SQLite compile step is required.

API:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/prompt` | Problem-generation prompt template |
| `GET` | `/api/prompt/test-cases` | Test-cases-only prompt template |
| `GET` | `/api/problems` | List saved problems (`id`, `title`, `created_at`, `test_case_count`) |
| `GET` | `/api/problems/:id` | Fetch one saved problem (includes `content`) |
| `POST` | `/api/problems` | Save `{ title, content }` |
| `PUT` | `/api/problems/:id` | Update saved `{ title, content }` |
| `DELETE` | `/api/problems/:id` | Delete a saved problem |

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
├── prompts/generate-test-cases.md
├── examples/two-sum.json
├── data/                 # local only (gitignored)
│   └── problems.db       # sql.js SQLite store
├── src/
│   ├── server.ts         # Express API (+ static web/dist in prod)
│   ├── problems-db.ts    # sql.js persistence for history
│   ├── runner.ts         # local child_process test runner
│   └── types.ts
└── web/                  # Vite + React + Tailwind UI
    ├── index.html
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx
    │   ├── index.css
    │   ├── components/
    │   ├── api/
    │   └── lib/
    └── dist/             # production build (gitignored)
```

## Safety / responsibility

- Execution is **100% local** (`tsx` via Node `child_process` on a temp file). There is no remote judge.
- You are responsible for any problem content or code produced by an external AI.
- Do not paste untrusted JSON/code into a shared machine without reviewing it first.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Express API + Vite UI together (`concurrently`; share `PORT` / `API_URL`) |
| `npm run dev:server` | Express API only (`tsx watch`; `PORT`, default `3000`) |
| `npm run dev:web` | Vite React UI only (proxies `/api` → `PORT` / `API_URL`, default `:3000`) |
| `npm run build` | Build UI into `web/dist` |
| `npm start` | Express once (serves `web/dist` when present) |
| `npm run typecheck` | `tsc --noEmit` for server + web |
