/** Keeps a spreadsheet from running a typed-in value as a formula: a cell that starts with = + - or @ gets a quote mark in front. */
const safe = (v: string): string => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const cell = (v: string | number): string => `"${safe(String(v)).replaceAll('"', '""')}"`;
export const toCsv = (rows: readonly (readonly (string | number)[])[]): string => rows.map((r) => r.map(cell).join(',')).join('\r\n');

/** Saves some text as a file on this computer. Nothing is sent anywhere. */
export function saveText(name: string, text: string, type = 'text/csv'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
