import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

/** Local SQLite file for saved problems (gitignored). */
export const DB_PATH = join(root, "data", "problems.db");

export type SavedProblemSummary = {
  id: number;
  title: string;
  created_at: string;
  test_case_count: number;
  /** Elapsed attempt time in ms when first all-green; null if not completed. */
  completion_ms: number | null;
  /** Folder id, or null when at library root. */
  folder_id: number | null;
};

export type Folder = {
  id: number;
  name: string;
  created_at: string;
  sort_order: number;
};

function countTestCases(content: string): number {
  try {
    const parsed = JSON.parse(content) as { test_cases?: unknown };
    return Array.isArray(parsed?.test_cases) ? parsed.test_cases.length : 0;
  } catch {
    return 0;
  }
}

export type SavedProblem = {
  id: number;
  title: string;
  created_at: string;
  content: string;
};

let SQL: SqlJsStatic | null = null;
let db: Database | null = null;

async function getSql(): Promise<SqlJsStatic> {
  if (SQL) return SQL;
  const wasmPath = join(root, "node_modules", "sql.js", "dist", "sql-wasm.wasm");
  SQL = await initSqlJs({
    locateFile: (file) => {
      if (file.endsWith(".wasm")) return wasmPath;
      return join(root, "node_modules", "sql.js", "dist", file);
    },
  });
  return SQL;
}

async function persist(): Promise<void> {
  if (!db) return;
  await mkdir(dirname(DB_PATH), { recursive: true });
  const data = db.export();
  await writeFile(DB_PATH, Buffer.from(data));
}

function tableHasColumn(
  database: Database,
  table: string,
  column: string
): boolean {
  const result = database.exec(`PRAGMA table_info(${table})`);
  if (!result.length) return false;
  const nameIdx = result[0].columns.indexOf("name");
  if (nameIdx < 0) return false;
  return result[0].values.some((row) => String(row[nameIdx]) === column);
}

function ensureSchema(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sort_order INTEGER NOT NULL DEFAULT 0
    )
  `);
  database.run(`
    CREATE TABLE IF NOT EXISTS problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completion_ms INTEGER,
      folder_id INTEGER
    )
  `);
  if (!tableHasColumn(database, "problems", "completion_ms")) {
    database.run("ALTER TABLE problems ADD COLUMN completion_ms INTEGER");
  }
  if (!tableHasColumn(database, "problems", "folder_id")) {
    database.run("ALTER TABLE problems ADD COLUMN folder_id INTEGER");
  }
}

export async function getDb(): Promise<Database> {
  if (db) return db;

  const sql = await getSql();
  try {
    const file = await readFile(DB_PATH);
    db = new sql.Database(file);
  } catch {
    db = new sql.Database();
  }
  ensureSchema(db);
  await persist();
  return db;
}

function parseCompletionMs(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function parseFolderId(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function rowToFolder(record: Record<string, unknown>): Folder {
  return {
    id: Number(record.id),
    name: String(record.name),
    created_at: String(record.created_at),
    sort_order: Number(record.sort_order ?? 0),
  };
}

export async function listFolders(): Promise<Folder[]> {
  const database = await getDb();
  const result = database.exec(
    "SELECT id, name, created_at, sort_order FROM folders ORDER BY sort_order ASC, datetime(created_at) ASC, id ASC"
  );
  if (!result.length) return [];

  const { columns, values } = result[0];
  return values.map((row) => {
    const record: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      record[col] = row[i];
    });
    return rowToFolder(record);
  });
}

export async function getFolder(id: number): Promise<Folder | null> {
  const database = await getDb();
  const stmt = database.prepare(
    "SELECT id, name, created_at, sort_order FROM folders WHERE id = ?"
  );
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    return null;
  }
  const row = stmt.getAsObject() as Record<string, unknown>;
  stmt.free();
  return rowToFolder(row);
}

export async function createFolder(name: string): Promise<Folder> {
  const database = await getDb();
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Folder name is required");
  }

  const maxResult = database.exec(
    "SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM folders"
  );
  const nextOrder = Number(maxResult[0]?.values[0]?.[0] ?? -1) + 1;

  database.run("INSERT INTO folders (name, sort_order) VALUES (?, ?)", [
    trimmed,
    nextOrder,
  ]);
  const idRow = database.exec("SELECT last_insert_rowid() AS id");
  const id = Number(idRow[0]?.values[0]?.[0]);
  await persist();
  const folder = await getFolder(id);
  if (!folder) {
    throw new Error("Failed to read folder after insert");
  }
  return folder;
}

export async function updateFolder(
  id: number,
  name: string
): Promise<Folder | null> {
  const database = await getDb();
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Folder name is required");
  }
  database.run("UPDATE folders SET name = ? WHERE id = ?", [trimmed, id]);
  const changes = database.getRowsModified();
  if (!changes) return null;
  await persist();
  return getFolder(id);
}

export async function deleteFolder(id: number): Promise<boolean> {
  const database = await getDb();
  // Move challenges back to root before deleting the folder
  database.run("UPDATE problems SET folder_id = NULL WHERE folder_id = ?", [
    id,
  ]);
  database.run("DELETE FROM folders WHERE id = ?", [id]);
  const changes = database.getRowsModified();
  await persist();
  return changes > 0;
}

export async function listProblems(): Promise<SavedProblemSummary[]> {
  const database = await getDb();
  const result = database.exec(
    "SELECT id, title, content, created_at, completion_ms, folder_id FROM problems ORDER BY datetime(created_at) DESC, id DESC"
  );
  if (!result.length) return [];

  const { columns, values } = result[0];
  return values.map((row) => {
    const record: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      record[col] = row[i];
    });
    const content = String(record.content ?? "");
    return {
      id: Number(record.id),
      title: String(record.title),
      created_at: String(record.created_at),
      test_case_count: countTestCases(content),
      completion_ms: parseCompletionMs(record.completion_ms),
      folder_id: parseFolderId(record.folder_id),
    };
  });
}

export async function setProblemFolder(
  id: number,
  folderId: number | null
): Promise<SavedProblemSummary | null> {
  const database = await getDb();

  if (folderId != null) {
    const folder = await getFolder(folderId);
    if (!folder) return null;
  }

  const exists = database.prepare("SELECT id FROM problems WHERE id = ?");
  exists.bind([id]);
  if (!exists.step()) {
    exists.free();
    return null;
  }
  exists.free();

  database.run("UPDATE problems SET folder_id = ? WHERE id = ?", [
    folderId,
    id,
  ]);
  await persist();

  const list = await listProblems();
  return list.find((p) => p.id === id) ?? null;
}

export async function getProblem(id: number): Promise<SavedProblem | null> {
  const database = await getDb();
  const stmt = database.prepare(
    "SELECT id, title, content, created_at FROM problems WHERE id = ?"
  );
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    return null;
  }
  const row = stmt.getAsObject() as {
    id: number;
    title: string;
    content: string;
    created_at: string;
  };
  stmt.free();
  return {
    id: Number(row.id),
    title: String(row.title),
    content: String(row.content),
    created_at: String(row.created_at),
  };
}

export async function saveProblem(
  title: string,
  content: string
): Promise<SavedProblem> {
  const database = await getDb();
  database.run("INSERT INTO problems (title, content) VALUES (?, ?)", [
    title,
    content,
  ]);
  const idRow = database.exec("SELECT last_insert_rowid() AS id");
  const id = Number(idRow[0]?.values[0]?.[0]);
  await persist();
  const saved = await getProblem(id);
  if (!saved) {
    throw new Error("Failed to read saved problem after insert");
  }
  return saved;
}

export async function updateProblem(
  id: number,
  title: string,
  content: string
): Promise<SavedProblem | null> {
  const database = await getDb();
  database.run("UPDATE problems SET title = ?, content = ? WHERE id = ?", [
    title,
    content,
    id,
  ]);
  const changes = database.getRowsModified();
  if (!changes) return null;
  await persist();
  return getProblem(id);
}

export async function deleteProblem(id: number): Promise<boolean> {
  const database = await getDb();
  database.run("DELETE FROM problems WHERE id = ?", [id]);
  const changes = database.getRowsModified();
  await persist();
  return changes > 0;
}

/**
 * Persist first completion time (ms). No-op if already completed.
 * Returns current completion_ms after the call, or null if problem missing.
 */
export async function setProblemCompletion(
  id: number,
  completionMs: number
): Promise<{ id: number; completion_ms: number } | null> {
  const database = await getDb();
  const exists = database.prepare("SELECT id FROM problems WHERE id = ?");
  exists.bind([id]);
  if (!exists.step()) {
    exists.free();
    return null;
  }
  exists.free();

  const ms = Math.max(0, Math.floor(completionMs));
  database.run(
    "UPDATE problems SET completion_ms = ? WHERE id = ? AND completion_ms IS NULL",
    [ms, id]
  );
  await persist();

  const stmt = database.prepare(
    "SELECT completion_ms FROM problems WHERE id = ?"
  );
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    return null;
  }
  const current = parseCompletionMs(stmt.getAsObject().completion_ms);
  stmt.free();
  if (current == null) return null;
  return { id, completion_ms: current };
}
