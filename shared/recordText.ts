// Plain-text helpers for one record (a file with typed page text). Shared by the server (exports) and the browser (Words tab, Copy source note),
// so a line number and a source note mean the same thing in both places.

export interface TextLine {
  /** The line's place in the page text, counted from 1, blank lines included. Stays the same when blank lines are hidden. */
  n: number;
  text: string;
}
/** The lines of one page that have words on them. */
export const splitLines = (text: string): TextLine[] => text.split(/\r?\n/).flatMap((t, i) => (t.trim() ? [{ n: i + 1, text: t }] : []));

/** The text with line `n` replaced. A fix never adds or removes lines: line breaks in the fix become spaces. */
export function replaceLine(text: string, n: number, fixed: string): string {
  const lines = text.split('\n');
  if (n < 1 || n > lines.length) return text;
  lines[n - 1] = fixed.replace(/[\r\n]+/g, ' ').trim();
  return lines.join('\n');
}

export interface Piece {
  text: string;
  /** True for a word the person (or a reader) marked as not sure, written [?like this?]. */
  unsure: boolean;
}
const UNSURE = /\[\?([^\][?]{1,80})\?\]/g;
/** One line cut into plain pieces and marked words. The marks themselves are left out of the pieces. */
export function pieces(line: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of line.matchAll(UNSURE)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index), unsure: false });
    out.push({ text: m[1] ?? '', unsure: true });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at), unsure: false });
  return out;
}
/** How many marked words a page has. */
export const unsureCount = (text: string): number => [...text.matchAll(UNSURE)].length;

export interface CiteFile {
  name: string;
  kind: 'paper' | 'photo' | 'tape' | 'film' | 'text';
  created: string;
  note: string;
}
const KIND_WORD = { paper: 'paper', text: 'text file', photo: 'photo', tape: 'recording', film: 'film' } as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 8 December 2026, the same in every browser and on the server (no locale). */
export function longDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''} ${d.getUTCFullYear()}`;
}
/** The source note for a file, made only from its real details. It says what the file is and where it is kept, never what it shows. */
export function sourceNote(f: CiteFile, space: string): string {
  const day = longDate(f.created);
  const own = f.note.trim();
  return [
    `${f.name}. A ${KIND_WORD[f.kind]}${day ? ` added on ${day}` : ' added'} to ${space} (ACTIGEN).`,
    'The original file is kept unchanged.',
    own ? `Note: ${own}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
