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
  /**
   * True once an attempt has begun (timer started).
   * Remains true after completion. Derived from started_at.
   */
  started: boolean;
  /** ISO timestamp when the attempt first started; null if not started. */
  started_at: string | null;
  /** Elapsed attempt time in ms when first all-green; null if not completed. */
  completion_ms: number | null;
  /** Folder id, or null when at library root. */
  folder_id: number | null;
  /** Position within its current container (root or folder). */
  sort_order: number;
};

export type Folder = {
  id: number;
  name: string;
  created_at: string;
  sort_order: number;
};

export type DeleteFolderMode = "delete-challenges" | "move-to-root";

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
      started_at TEXT,
      completion_ms INTEGER,
      folder_id INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0
    )
  `);
  if (!tableHasColumn(database, "problems", "started_at")) {
    database.run("ALTER TABLE problems ADD COLUMN started_at TEXT");
  }
  if (!tableHasColumn(database, "problems", "completion_ms")) {
    database.run("ALTER TABLE problems ADD COLUMN completion_ms INTEGER");
  }
  if (!tableHasColumn(database, "problems", "folder_id")) {
    database.run("ALTER TABLE problems ADD COLUMN folder_id INTEGER");
  }
  if (!tableHasColumn(database, "problems", "sort_order")) {
    database.run(
      "ALTER TABLE problems ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0"
    );
    normalizeProblemSortOrder(database);
  }
  // Challenges already completed before started_at existed count as started.
  database.run(
    `UPDATE problems
     SET started_at = COALESCE(started_at, created_at)
     WHERE completion_ms IS NOT NULL AND started_at IS NULL`
  );
}

function containerKey(folderId: number | null): string {
  return folderId == null ? "root" : `folder:${folderId}`;
}

function normalizeProblemSortOrder(database: Database): void {
  const result = database.exec(
    "SELECT id, folder_id FROM problems ORDER BY datetime(created_at) DESC, id DESC"
  );
  if (!result.length) return;

  const folderIdIndex = result[0].columns.indexOf("folder_id");
  const idIndex = result[0].columns.indexOf("id");
  const nextOrder = new Map<string, number>();

  for (const row of result[0].values) {
    const folderId = parseFolderId(row[folderIdIndex]);
    const key = containerKey(folderId);
    const order = nextOrder.get(key) ?? 0;
    database.run("UPDATE problems SET sort_order = ? WHERE id = ?", [
      order,
      Number(row[idIndex]),
    ]);
    nextOrder.set(key, order + 1);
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

function parseStartedAt(value: unknown): string | null {
  if (value == null || value === "") return null;
  const s = String(value).trim();
  return s ? s : null;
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
  return deleteFolderWithMode(database, id, "move-to-root");
}

async function deleteFolderWithMode(
  database: Database,
  id: number,
  mode: DeleteFolderMode
): Promise<boolean> {
  const folder = await getFolder(id);
  if (!folder) return false;

  if (mode === "delete-challenges") {
    database.run("DELETE FROM problems WHERE folder_id = ?", [id]);
  } else {
    // Move challenges back to root before deleting the folder, preserving their
    // relative order by appending them to the end of the root list.
    const movedStmt = database.prepare(
      "SELECT id FROM problems WHERE folder_id = ? ORDER BY sort_order ASC, id ASC"
    );
    movedStmt.bind([id]);
    const movedIds: number[] = [];
    while (movedStmt.step()) {
      movedIds.push(Number(movedStmt.getAsObject().id));
    }
    movedStmt.free();

    let nextRootOrder = await getNextProblemSortOrder(database, null);
    movedIds.forEach((problemId) => {
      database.run(
        "UPDATE problems SET folder_id = NULL, sort_order = ? WHERE id = ?",
        [nextRootOrder, problemId]
      );
      nextRootOrder += 1;
    });
  }

  database.run("DELETE FROM folders WHERE id = ?", [id]);
  const changes = database.getRowsModified();
  await persist();
  return changes > 0;
}

export async function deleteFolderByMode(
  id: number,
  mode: DeleteFolderMode
): Promise<boolean> {
  const database = await getDb();
  return deleteFolderWithMode(database, id, mode);
}

export async function reorderFolders(orderedIds: number[]): Promise<Folder[]> {
  const database = await getDb();
  if (!orderedIds.length) {
    return listFolders();
  }

  const seen = new Set<number>();
  const uniqueIds = orderedIds.filter((id) => {
    if (!Number.isInteger(id) || id < 1 || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (uniqueIds.length !== orderedIds.length) {
    throw new Error("ordered_ids must contain unique positive integers");
  }

  const stmt = database.prepare(
    "SELECT id FROM folders ORDER BY sort_order ASC, datetime(created_at) ASC, id ASC"
  );
  const currentIds: number[] = [];
  while (stmt.step()) {
    currentIds.push(Number(stmt.getAsObject().id));
  }
  stmt.free();

  if (currentIds.length !== uniqueIds.length) {
    throw new Error("ordered_ids must include every folder");
  }
  if (currentIds.some((currentId) => !seen.has(currentId))) {
    throw new Error("ordered_ids must match the saved folders");
  }

  uniqueIds.forEach((folderId, index) => {
    database.run("UPDATE folders SET sort_order = ? WHERE id = ?", [
      index,
      folderId,
    ]);
  });

  await persist();
  return listFolders();
}

function summaryFromRecord(
  record: Record<string, unknown>
): SavedProblemSummary {
  const content = String(record.content ?? "");
  const startedAt = parseStartedAt(record.started_at);
  return {
    id: Number(record.id),
    title: String(record.title),
    created_at: String(record.created_at),
    test_case_count: countTestCases(content),
    started: startedAt != null,
    started_at: startedAt,
    completion_ms: parseCompletionMs(record.completion_ms),
    folder_id: parseFolderId(record.folder_id),
    sort_order: Number(record.sort_order ?? 0),
  };
}

export async function listProblems(): Promise<SavedProblemSummary[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT id, title, content, created_at, started_at, completion_ms, folder_id, sort_order
     FROM problems
     ORDER BY
       CASE WHEN folder_id IS NULL THEN 0 ELSE 1 END ASC,
       COALESCE(folder_id, 0) ASC,
       sort_order ASC,
       id ASC`
  );
  if (!result.length) return [];

  const { columns, values } = result[0];
  return values.map((row) => {
    const record: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      record[col] = row[i];
    });
    return summaryFromRecord(record);
  });
}

async function getNextProblemSortOrder(
  database: Database,
  folderId: number | null
): Promise<number> {
  const stmt = database.prepare(
    `SELECT COALESCE(MAX(sort_order), -1) AS max_order
     FROM problems
     WHERE (? IS NULL AND folder_id IS NULL) OR folder_id = ?`
  );
  stmt.bind([folderId, folderId]);
  const maxOrder = stmt.step() ? Number(stmt.getAsObject().max_order ?? -1) : -1;
  stmt.free();
  return maxOrder + 1;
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

  const nextOrder = await getNextProblemSortOrder(database, folderId);
  database.run("UPDATE problems SET folder_id = ?, sort_order = ? WHERE id = ?", [
    folderId,
    nextOrder,
    id,
  ]);
  await persist();

  const list = await listProblems();
  return list.find((p) => p.id === id) ?? null;
}

export async function reorderProblemsInContainer(
  folderId: number | null,
  orderedIds: number[]
): Promise<SavedProblemSummary[]> {
  const database = await getDb();
  if (!orderedIds.length) {
    return listProblems();
  }

  const seen = new Set<number>();
  const uniqueIds = orderedIds.filter((id) => {
    if (!Number.isInteger(id) || id < 1 || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (uniqueIds.length !== orderedIds.length) {
    throw new Error("ordered_ids must contain unique positive integers");
  }

  const stmt = database.prepare(
    `SELECT id
     FROM problems
     WHERE (? IS NULL AND folder_id IS NULL) OR folder_id = ?
     ORDER BY sort_order ASC, id ASC`
  );
  stmt.bind([folderId, folderId]);
  const currentIds: number[] = [];
  while (stmt.step()) {
    currentIds.push(Number(stmt.getAsObject().id));
  }
  stmt.free();

  if (currentIds.length !== uniqueIds.length) {
    throw new Error("ordered_ids must include every problem in the target container");
  }
  if (currentIds.some((id) => !seen.has(id))) {
    throw new Error("ordered_ids must match the target container");
  }

  uniqueIds.forEach((problemId, index) => {
    database.run("UPDATE problems SET sort_order = ? WHERE id = ?", [
      index,
      problemId,
    ]);
  });

  await persist();
  return listProblems();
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
  const nextOrder = await getNextProblemSortOrder(database, null);
  database.run(
    "INSERT INTO problems (title, content, sort_order) VALUES (?, ?, ?)",
    [title, content, nextOrder]
  );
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
 * Mark attempt as started (first timer/start). Idempotent.
 * Returns the problem summary, or null if missing.
 */
export async function setProblemStarted(
  id: number
): Promise<SavedProblemSummary | null> {
  const database = await getDb();
  const exists = database.prepare("SELECT id FROM problems WHERE id = ?");
  exists.bind([id]);
  if (!exists.step()) {
    exists.free();
    return null;
  }
  exists.free();

  database.run(
    `UPDATE problems
     SET started_at = datetime('now')
     WHERE id = ? AND started_at IS NULL`,
    [id]
  );
  await persist();

  const list = await listProblems();
  return list.find((p) => p.id === id) ?? null;
}

/**
 * Persist first completion time (ms). No-op if already completed.
 * Also ensures started_at is set. Returns summary fields for dashboard/UI.
 */
export async function setProblemCompletion(
  id: number,
  completionMs: number
): Promise<{
  id: number;
  started: boolean;
  started_at: string | null;
  completion_ms: number;
} | null> {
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
    `UPDATE problems
     SET
       completion_ms = CASE WHEN completion_ms IS NULL THEN ? ELSE completion_ms END,
       started_at = CASE WHEN started_at IS NULL THEN datetime('now') ELSE started_at END
     WHERE id = ?`,
    [ms, id]
  );
  await persist();

  const stmt = database.prepare(
    "SELECT started_at, completion_ms FROM problems WHERE id = ?"
  );
  stmt.bind([id]);
  if (!stmt.step()) {
    stmt.free();
    return null;
  }
  const row = stmt.getAsObject();
  stmt.free();
  const startedAt = parseStartedAt(row.started_at);
  const current = parseCompletionMs(row.completion_ms);
  if (current == null) return null;
  return {
    id,
    started: startedAt != null,
    started_at: startedAt,
    completion_ms: current,
  };
}
