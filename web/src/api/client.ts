import type { Problem, RunResponse } from "@shared/types";

export type SavedProblemSummary = {
  id: number;
  title: string;
  created_at: string;
  test_case_count?: number;
  /**
   * True once an attempt has begun (timer started).
   * Remains true after completion. Prefer this over inferring from started_at.
   */
  started?: boolean;
  /** ISO timestamp when the attempt first started; null/undefined if not started. */
  started_at?: string | null;
  /** Elapsed attempt time in ms when first all-green; null/undefined if not completed. */
  completion_ms?: number | null;
  /** Folder id, or null/undefined when at library root. */
  folder_id?: number | null;
  /** Position within its current container (root or folder). */
  sort_order?: number;
};

export type Folder = {
  id: number;
  name: string;
  created_at: string;
  sort_order: number;
};

export type DeleteFolderMode = "delete-challenges" | "move-to-root";

export type SavedProblem = SavedProblemSummary & {
  content: string;
};

async function readError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error) return data.error;
  } catch {
    /* ignore */
  }
  return `HTTP ${res.status}`;
}

export async function fetchPrompt(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export async function copyPromptWithContext(
  promptUrl: string,
  context: string
): Promise<void> {
  let prompt = await fetchPrompt(promptUrl);
  const body = context.trim();
  if (body) {
    prompt = `${prompt.trimEnd()}\n\n${body}\n`;
  }
  await navigator.clipboard.writeText(prompt);
}

export async function listFolders(): Promise<Folder[]> {
  const res = await fetch("/api/folders");
  const data = (await res.json()) as {
    folders?: Folder[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return Array.isArray(data.folders) ? data.folders : [];
}

export async function createFolder(name: string): Promise<Folder> {
  const res = await fetch("/api/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  const data = (await res.json()) as Folder & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function updateFolder(
  id: number,
  name: string
): Promise<Folder> {
  const res = await fetch(`/api/folders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  const data = (await res.json()) as Folder & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function deleteFolder(id: number): Promise<void> {
  const res = await fetch(`/api/folders/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "move-to-root" satisfies DeleteFolderMode }),
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(await readError(res));
  }
}

export async function deleteFolderWithMode(
  id: number,
  mode: DeleteFolderMode
): Promise<void> {
  const res = await fetch(`/api/folders/${id}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(await readError(res));
  }
}

export async function reorderFolders(orderedIds: number[]): Promise<Folder[]> {
  const res = await fetch("/api/folders/reorder", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ordered_ids: orderedIds }),
  });
  const data = (await res.json()) as {
    folders?: Folder[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return Array.isArray(data.folders) ? data.folders : [];
}

export async function listProblems(): Promise<SavedProblemSummary[]> {
  const res = await fetch("/api/problems");
  const data = (await res.json()) as {
    problems?: SavedProblemSummary[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return Array.isArray(data.problems) ? data.problems : [];
}

export async function moveProblemToFolder(
  id: number,
  folderId: number | null
): Promise<SavedProblemSummary> {
  const res = await fetch(`/api/problems/${id}/folder`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder_id: folderId }),
  });
  const data = (await res.json()) as SavedProblemSummary & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function reorderProblems(
  folderId: number | null,
  orderedIds: number[]
): Promise<SavedProblemSummary[]> {
  const res = await fetch("/api/problems/reorder", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder_id: folderId, ordered_ids: orderedIds }),
  });
  const data = (await res.json()) as {
    problems?: SavedProblemSummary[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return Array.isArray(data.problems) ? data.problems : [];
}

export async function getProblem(id: number): Promise<SavedProblem> {
  const res = await fetch(`/api/problems/${id}`);
  const data = (await res.json()) as SavedProblem & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function createProblem(
  title: string,
  content: string
): Promise<{ id: number }> {
  const res = await fetch("/api/problems", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, content }),
  });
  const data = (await res.json()) as { id?: number; error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return { id: Number(data.id) };
}

export async function updateProblem(
  id: number,
  title: string,
  content: string
): Promise<{ id: number }> {
  const res = await fetch(`/api/problems/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, content }),
  });
  const data = (await res.json()) as { id?: number; error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return { id: Number(data.id) };
}

export async function deleteProblem(id: number): Promise<void> {
  const res = await fetch(`/api/problems/${id}`, { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    throw new Error(await readError(res));
  }
}

export async function markProblemStarted(
  id: number
): Promise<SavedProblemSummary> {
  const res = await fetch(`/api/problems/${id}/started`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
  });
  const data = (await res.json()) as SavedProblemSummary & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function markProblemCompletion(
  id: number,
  completionMs: number
): Promise<{
  id: number;
  started: boolean;
  started_at: string | null;
  completion_ms: number;
}> {
  const res = await fetch(`/api/problems/${id}/completion`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completion_ms: completionMs }),
  });
  const data = (await res.json()) as {
    id?: number;
    started?: boolean;
    started_at?: string | null;
    completion_ms?: number;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  const startedAt =
    data.started_at == null || data.started_at === ""
      ? null
      : String(data.started_at);
  return {
    id: Number(data.id),
    started: data.started === true || startedAt != null,
    started_at: startedAt,
    completion_ms: Number(data.completion_ms),
  };
}

export async function runTests(
  code: string,
  problem: Problem
): Promise<RunResponse> {
  const res = await fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, problem }),
  });
  const data = (await res.json()) as RunResponse & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
