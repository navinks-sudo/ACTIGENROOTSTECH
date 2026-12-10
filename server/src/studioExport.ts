import { longDate, splitLines } from '../../shared/recordText.ts';
import { addRows, pdfFromRows, type Row } from './recordExport.ts';

// Takes one project out as a spreadsheet or a PDF of its typed pages. Nothing here reads the database: it only turns words into bytes,
// so it can be tested on its own. (The zip of a project is written by the route, which streams the original files.)

const BOM = String.fromCharCode(0xfeff);
/** A cell that starts with = + - or @ would run as a formula when the file is opened in a spreadsheet, so it gets a quote in front. */
const cell = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** The byte order mark makes Excel read the file as UTF-8, so names with accents stay whole. */
export const csvTable = (head: readonly string[], rows: readonly (string | number)[][]): string =>
  `${BOM}${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

export interface BookFile {
  name: string;
  pages: { page: number; text: string; state: 'draft' | 'checked' }[];
}
const stateWord = (s: 'draft' | 'checked'): string => (s === 'checked' ? 'checked by a second person' : 'draft');
/** The words people typed, file by file and page by page. No picture of any page is in it. */
export function typedPagesPdf(o: {
  title: string;
  space: string;
  madeOn: string;
  files: readonly BookFile[];
  withoutWords: number;
}): Buffer {
  const rows: Row[] = [];
  addRows(rows, o.title, 18, true, 0);
  addRows(rows, `${o.space}. Typed pages, made ${longDate(o.madeOn)}.`, 10, false, 4);
  addRows(rows, 'This file holds the words people typed for each page. It does not hold the picture of any page.', 10, false, 4);
  const withWords = o.files.filter((f) => f.pages.length > 0);
  if (withWords.length === 0) addRows(rows, 'No page in this project has typed words yet.', 11, false, 16);
  for (const f of withWords) {
    addRows(rows, f.name, 14, true, 20);
    for (const p of f.pages) {
      addRows(rows, `Page ${p.page} (${stateWord(p.state)})`, 12, true, 10);
      for (const l of splitLines(p.text)) addRows(rows, `${l.n}. ${l.text}`, 11, false, 5);
    }
  }
  if (o.withoutWords > 0)
    addRows(
      rows,
      `${o.withoutWords} ${o.withoutWords === 1 ? 'file has' : 'files have'} no typed words yet and ${o.withoutWords === 1 ? 'is' : 'are'} not listed.`,
      10,
      false,
      20,
    );
  return pdfFromRows(rows);
}
