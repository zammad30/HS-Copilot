const NEEDS_QUOTES = /[",\r\n]/;

function toCell(value: string): string {
  return NEEDS_QUOTES.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Rebuilds the CSV without the rows whose mapped description is empty, so the API (which rejects
 * them as `invalid_csv`) only ever sees usable rows. The header row and every other row keep
 * their cells exactly; only the quoting is re-applied.
 */
export function buildCleanedCsv(
  headers: string[],
  rows: string[][],
  descriptionIndex: number,
): string {
  const kept = rows.filter((row) => (row[descriptionIndex]?.trim() ?? "") !== "");
  return [headers, ...kept].map((row) => row.map(toCell).join(",")).join("\r\n") + "\r\n";
}
