/**
 * Best-effort fix for common AI-generated JSON issues:
 * markdown fences, junk outside the outermost object/array, and
 * unescaped double quotes inside string values.
 */
export function sanitizeAiJson(text: string): string {
  let s = String(text).trim();

  // Strip markdown fences (```json ... ``` or ``` ... ```)
  const fence = s.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```\s*$/i);
  if (fence) {
    s = fence[1].trim();
  } else if (s.startsWith("```")) {
    s = s
      .replace(/^```(?:json)?\s*\r?\n?/i, "")
      .replace(/\r?\n?```\s*$/i, "")
      .trim();
  }

  // Keep only the outermost {...} or [...] if there is leading/trailing junk
  const firstObj = s.indexOf("{");
  const firstArr = s.indexOf("[");
  let start = -1;
  let endChar = "";
  if (firstObj === -1 && firstArr === -1) {
    // nothing to extract
  } else if (firstObj === -1 || (firstArr !== -1 && firstArr < firstObj)) {
    start = firstArr;
    endChar = "]";
  } else {
    start = firstObj;
    endChar = "}";
  }
  if (start !== -1) {
    const last = s.lastIndexOf(endChar);
    if (last > start) {
      s = s.slice(start, last + 1);
    }
  }

  // Escape bare " inside string values when they are not structural closers
  let out = "";
  let inString = false;
  let escapeNext = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];

    if (escapeNext) {
      out += ch;
      escapeNext = false;
      continue;
    }

    if (ch === "\\" && inString) {
      out += ch;
      escapeNext = true;
      continue;
    }

    if (ch === '"') {
      if (!inString) {
        inString = true;
        out += ch;
        continue;
      }

      // Inside a string: is this the real closer, or a bare quote?
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      const next = j < s.length ? s[j] : "";
      // Structural continuation after a closing quote: , } ] : (or end)
      if (
        next === "" ||
        next === "," ||
        next === "}" ||
        next === "]" ||
        next === ":"
      ) {
        inString = false;
        out += ch;
      } else {
        // Likely a literal quote inside the value — escape it
        out += '\\"';
      }
      continue;
    }

    out += ch;
  }

  return out;
}

export function parseAiJson<T = unknown>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return JSON.parse(sanitizeAiJson(raw)) as T;
  }
}
