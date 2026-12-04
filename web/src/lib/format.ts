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
