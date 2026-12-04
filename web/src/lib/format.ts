/** Format sql.js UTC ("YYYY-MM-DD HH:MM:SS") or ISO for pt-BR display. */
export function formatTimestamp(isoOrSqlite: string): string {
  const normalized = String(isoOrSqlite).includes("T")
    ? isoOrSqlite
    : `${String(isoOrSqlite).replace(" ", "T")}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(isoOrSqlite);
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
