import type { CsvDelimiter } from "@/shared/lib/parseCsv";

// Both delimiters force quotes so the server detects the file's delimiter from its first line.
const NEEDS_QUOTES = /[",;\r\n]/;

function toCell(value: string): string {
  return NEEDS_QUOTES.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Rebuilds the CSV without the rows whose mapped description is empty, so the API (which rejects
 * them as `invalid_csv`) only ever sees usable rows. The header row and every other row keep
 * their cells exactly; only the quoting is re-applied, and the file's own delimiter is kept.
 */
export function buildCleanedCsv(
  headers: string[],
  rows: string[][],
  descriptionIndex: number,
  delimiter: CsvDelimiter = ",",
): string {
  const kept = rows.filter((row) => (row[descriptionIndex]?.trim() ?? "") !== "");
  return [headers, ...kept].map((row) => row.map(toCell).join(delimiter)).join("\r\n") + "\r\n";
}
