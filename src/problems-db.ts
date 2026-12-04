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

function ensureSchema(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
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

export async function listProblems(): Promise<SavedProblemSummary[]> {
  const database = await getDb();
  const result = database.exec(
    "SELECT id, title, content, created_at FROM problems ORDER BY datetime(created_at) DESC, id DESC"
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
    };
  });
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
