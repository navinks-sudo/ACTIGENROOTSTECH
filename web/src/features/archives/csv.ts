import { FIELD_LABELS, type RecordFields } from '../../../../shared/contract/archive.ts';

/** One cell. A cell that starts with = + - @ is read by a spreadsheet as a formula, so it gets a quote mark in front (finding: CSV injection). */
export const csvCell = (v: string): string => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;

/** The catalogue as a CSV file: one line of headings, then one line per record. */
export function catalogueCsv(rows: readonly RecordFields[]): string {
  const head = FIELD_LABELS.map(([, label]) => csvCell(label)).join(',');
  const lines = rows.map((r) => FIELD_LABELS.map(([key]) => csvCell(r[key])).join(','));
  return `${[head, ...lines].join('\r\n')}\r\n`;
}

/** Hands the browser a file to save. No page change, no network. */
export function saveText(name: string, text: string, type = 'text/csv'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[^\w .-]+/g, '_');
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
