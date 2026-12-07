# dojo-code

![dojo-code ninja](web/public/ninja.svg)

Local LeetCode-style coding dojo: create TypeScript challenges, solve them in a split workspace, and run tests entirely on your machine. Ninja branding, dark theme, and EN/PT UI.

## What you get

- **Challenges** — create from a problem statement + AI JSON, open from the sidebar library, LeetCode-style statement + CodeMirror editor.
- **Folders** — create folders, collapse/expand, drag-and-drop challenges between folders (confirm on move). Reorder folders and items inside the folder settings modal.
- **Editor** — TypeScript editor with debounced autosave on saved challenges.
- **Tests** — **Run tests** against the challenge’s cases (local Express runner). Optional personal drafts in `sandbox/` (`npm run sandbox -- sandbox/foo.ts`; drafts gitignored).
- **Challenge settings** — rename/delete; attempt **timer**; completion time shown in the sidebar after a first all-green run with the timer started.
- **Prefs** — dark/light theme and language **EN** / **PT** from the profile menu (`sessionStorage`).

Persistence: **sql.js** SQLite at `data/problems.db` (gitignored). Schema: [`schema.json`](./schema.json).

## Quick start

Node.js 18+ (20+ recommended), npm 9+.

```bash
npm install
npm run dev
```

Sandbox drafts (Node types via `sandbox/tsconfig.json`; `@types/node` + `tsx` are devDependencies):

```bash
npm run sandbox -- sandbox/your_file.ts
```

Opens the Vite UI at [http://localhost:5173](http://localhost:5173) with the Express API on `:3000` (Vite proxies `/api`). If `3000` is taken:

```bash
PORT=3001 npm run dev
```

Production-style:

```bash
npm run build
npm start
```

Then open [http://localhost:3000](http://localhost:3000) (or your `PORT`).

| Script | Purpose |
| --- | --- |
| `npm run dev` | API + UI together |
| `npm run dev:server` | API only |
| `npm run dev:web` | UI only |
| `npm run build` | Build UI → `web/dist` |
| `npm start` | Serve API (+ `web/dist` when built) |
| `npm run sandbox -- sandbox/foo.ts` | Run a sandbox `.ts` file with `tsx` |
| `npm run typecheck` | `tsc --noEmit` (server + web) |

## Layout (short)

```
dojo-code/
├── src/          # Express API, sql.js store, local test runner
├── web/          # Vite + React UI (public/ninja.svg)
├── prompts/      # AI prompt templates
├── examples/     # sample challenge JSON
├── sandbox/      # personal drafts (gitignored; tracked README + tsconfig)
└── data/         # problems.db (gitignored)
```

Execution is 100% local. Review any AI-generated JSON/code before running it.
