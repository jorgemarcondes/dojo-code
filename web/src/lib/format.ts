/** Format sql.js UTC ("YYYY-MM-DD HH:MM:SS") or ISO for locale display. */
export function formatTimestamp(
  isoOrSqlite: string,
  locale: string = "en"
): string {
  const normalized = String(isoOrSqlite).includes("T")
    ? isoOrSqlite
    : `${String(isoOrSqlite).replace(" ", "T")}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(isoOrSqlite);
  const tag = locale === "pt" ? "pt-BR" : "en-US";
  return d.toLocaleString(tag, { dateStyle: "short", timeStyle: "short" });
}

/** Format elapsed milliseconds as mm:ss or h:mm:ss. */
export function formatElapsed(ms: number): string {
  const totalSec = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (h > 0) {
    return `${h}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}
