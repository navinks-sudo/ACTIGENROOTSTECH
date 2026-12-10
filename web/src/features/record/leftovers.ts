import type { Piece } from '../../../../shared/recordText.ts';

// Plain helpers for the record page: the word being spoken, the times in a transcript, the rows of a census table, and what a person typed to change a photo.

export interface Part extends Piece {
  /** True for the word being spoken right now. */
  on: boolean;
}
/** One line's pieces with the characters from `start` to `end` of the spoken text marked as the word being spoken. Marked ([?like this?]) words keep their mark. */
export function markWord(ps: readonly Piece[], start: number, end: number): Part[] {
  const out: Part[] = [];
  let at = 0;
  for (const p of ps) {
    const from = at;
    const to = at + p.text.length;
    at = to;
    const a = Math.min(Math.max(start, from), to);
    const b = Math.min(Math.max(end, from), to);
    const cuts: [number, number, boolean][] = [
      [from, a, false],
      [a, b, true],
      [b, to, false],
    ];
    for (const [x, y, on] of cuts) if (y > x) out.push({ text: p.text.slice(x - from, y - from), unsure: p.unsure, on });
  }
  return out;
}
/** Where the spoken word ends. Some browsers do not say how long it is: then it ends at the next space. */
export function wordEnd(text: string, start: number, length?: number): number {
  if (length && length > 0) return start + length;
  const rest = text.slice(start).search(/\s/);
  return rest < 0 ? text.length : start + rest;
}

const TIME = /^\s*[[(]?(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)[\])]?\s*[-–—:]?\s*/;
export interface Timed {
  /** Seconds from the start. */
  at: number;
  /** The line without its time. */
  rest: string;
}
/** A time at the start of a line, like 0:45, [1:02] or 1:02:09, in seconds; null when the line has none. */
export function lineTime(text: string): Timed | null {
  const m = TIME.exec(text);
  if (!m) return null;
  return { at: Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]), rest: text.slice(m[0].length) };
}
/** The line a recording is at now: the one with the latest time that has already come, or -1 before the first. */
export function lineAt(stamps: readonly (number | null)[], now: number): number {
  let best = -1;
  let at = -1;
  stamps.forEach((s, i) => {
    if (s !== null && s <= now && s >= at) {
      best = i;
      at = s;
    }
  });
  return best;
}

export const CENSUS_COLUMNS = [
  'Line',
  'Name',
  'Relation',
  'Sex',
  'Born',
  'Age',
  'Marital',
  'Birthplace',
  'Father born',
  'Mother born',
  'Work',
] as const;
export interface CensusRow {
  page: number;
  cells: string[];
}
/**
 * The table people typed: one line for each person, with a | between the columns. A heading line is left out. Short lines are filled with blanks.
 * shortcut: the columns are fixed to the eleven above and extra cells are dropped; a census with other columns needs its own column list.
 */
export function censusRows(pages: readonly { page: number; text: string }[]): CensusRow[] {
  return pages.flatMap((p) =>
    p.text
      .split(/\r?\n/)
      .filter((l) => l.includes('|'))
      .map((l) => l.split('|').map((c) => c.trim()))
      .filter((c) => !/^(line|no\.?|name)$/i.test(c[0] ?? '') || c.length < 2)
      .map((c) => ({ page: p.page, cells: CENSUS_COLUMNS.map((_h, i) => c[i] ?? '') })),
  );
}

export type Command = 'undo' | 'flip' | 'spots' | 'brighter' | 'date' | 'cutout' | 'name' | 'unknown';
const RULES: readonly (readonly [Command, RegExp])[] = [
  ['undo', /\b(undo|original|go back|start again|reset)\b/],
  ['flip', /\b(flip|mirror|reverse)\b/],
  ['spots', /\b(spots?|scratch(es)?|dust|crease|tear|damage|repair|restore)\b/],
  ['brighter', /\b(bright(er)?|lighter|yellow|warm|fad(ed|e|ing)|dark|colou?rs?)\b/],
  ['date', /\b(when|date|year|taken)\b/],
  ['cutout', /\b(cut.?out|background|profile)\b/],
  ['name', /\b(this is|who|name|called)\b/],
];
/** What the person asked for, from the words they typed. */
export function commandFor(words: string): Command {
  const t = words.toLowerCase();
  return RULES.find(([, re]) => re.test(t))?.[0] ?? 'unknown';
}
