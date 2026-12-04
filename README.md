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

1. Click **Criar desafio** (header) to open the **create modal** (statement → Gerar JSON → paste JSON → Salvar desafio).
2. On save (atomic): the desafio is added to **Minha biblioteca** and the app navigates to `/challenges/:id`, opening that desafio’s workspace immediately. If `test_cases` is empty, up to three cases come from the desafio’s own `examples` field (no bundled sample).
3. Click a desafio in the sidebar (or open `/challenges/:id`) → LeetCode-style split view: scrollable statement (left) + CodeMirror TypeScript editor (right). No generate/save controls on this screen. The sidebar highlights the challenge that matches the URL; browser back/forward updates the selection.
4. In the workspace, **Adicionar casos de teste** opens the existing generate/apply test-cases flow (modal). Paste AI `test_cases` JSON and apply (updates via `PUT` when already saved).
5. Click **Rodar testes** — local Express runs each case via `child_process` (3s timeout).

**Dashboard** shows challenge/test-case counts. Use the top-right **profile** menu for theme (`sessionStorage`) and language **EN** / **PT** (`sessionStorage`).

## Biblioteca de desafios

The left sidebar navigates **Dashboard** and **Minha biblioteca**:

1. Create/save a desafio (paste JSON, then **Salvar desafio**).
2. Later, open **Minha biblioteca** and use **Carregar** to put the saved JSON back into the editor.
3. **Excluir** removes an entry.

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
├── sandbox/              # personal drafts (gitignored; not shipped)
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

## Local sandbox drafts

`sandbox/` is a personal drafts folder at the repo root (gitignored; separate from `examples/`). Drop TypeScript files there and run them with the project’s existing `tsx` (already a `devDependency`):

```bash
npx tsx sandbox/foo.ts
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
