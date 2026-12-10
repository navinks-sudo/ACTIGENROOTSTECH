// What a feature page says, worked out from the feature ledger and the role matrix (real data), and from the board for what only the board holds
// (the drawing of the Task card, the sample words of the example cards). Pure functions, so web/test/tools.test.ts can check all 161 pages.
import type { Board } from '../../../../shared/contract/boards.ts';
import type { FeatureDetail } from '../../../../shared/contract/features.ts';
import type { Level } from '../../../../shared/schema.ts';
import type { IconName } from '../../canvasIcons.ts';
import { isRaw, readTask, wordsOf, type Elem, type Raw, type TaskNode, type Word } from './task/parse.ts';

// ---------- the people ----------
export const ROLE_KEYS = ['Admin', 'Operator', 'Checker', 'Viewer', 'Guest', 'Support'] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];
export const isRoleKey = (s: string): s is RoleKey => ROLE_KEYS.some((k) => k === s);
/** What each role is called on a family account. */
export const FAMILY_NAMES: Readonly<Record<RoleKey, string>> = {
  Admin: 'Owner',
  Operator: 'Member',
  Checker: 'Checker',
  Viewer: 'Viewer',
  Guest: 'Venue guest',
  Support: 'Platform support',
};
/** The four roles of a family that the "Viewing as" line offers. */
export const SHOWN_ROLES: readonly RoleKey[] = ['Admin', 'Operator', 'Checker', 'Viewer'];
/** The letter in a role's round badge: the first letter of the role's own name, which is not always the first letter of what a family calls it. */
export const roleLetter = (key: RoleKey): string => key.slice(0, 1);
export const roleKeyOf = (name: string): RoleKey | undefined => ROLE_KEYS.find((k) => FAMILY_NAMES[k] === name.trim());

/** The ledger writes Admin and Operator; a family reads Owner and Member. */
export const familyWords = (text: string): string =>
  text
    .replace(/\bAdmins\b/g, 'Owners')
    .replace(/\bAdmin\b/g, 'Owner')
    .replace(/\ban Operator\b/g, 'a Member')
    .replace(/\bOperators\b/g, 'Members')
    .replace(/\bOperator\b/g, 'Member');

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.slice(0, 1).toUpperCase())
    .join('');

// ---------- levels ----------
interface LevelLook {
  word: Word;
  icon: IconName;
}
export const LEVEL_LOOK: Readonly<Record<Level, LevelLook>> = {
  Full: { word: 'Full', icon: 'check' },
  Limited: { word: 'Limited', icon: 'sliders' },
  'View only': { word: 'View', icon: 'eye' },
  'Request approval': { word: 'Request', icon: 'clock' },
  Hidden: { word: 'Hidden', icon: 'eyeoff' },
};

// ---------- the ledger's words for the status ----------
export type Tag = FeatureDetail['feature']['tag'];
export const TAG_TONE: Readonly<Record<Tag, 'ok' | 'warn' | ''>> = { Ready: 'ok', Preview: 'warn', Later: '' };
/** The words the design uses next to the date of the design review: Ready is Full, Preview is Partly. */
export const ARCH_WORD: Readonly<Record<Tag, string>> = { Ready: 'Full', Preview: 'Partly', Later: 'Later' };
export const LEGEND: readonly { tag: Tag; says: string }[] = [
  { tag: 'Ready', says: 'works on your own files' },
  { tag: 'Preview', says: 'part works, or the result is a sample' },
  { tag: 'Later', says: 'planned and drawn so we agree it, not built' },
];
export const SAMPLE_PICTURES_NOTE = 'Pictures are public-domain samples; before pictures are made on screen to show the idea.';

// ---------- the cards made from real data ----------
export interface WhoRow {
  key: RoleKey;
  name: string;
  level: Level;
  detail: string;
  /** Where the cell comes from; empty for a proposed default. */
  source: string;
}
export const whoRows = (cells: FeatureDetail['cells']): WhoRow[] =>
  ROLE_KEYS.flatMap((key) => {
    const c = cells.find((x) => x.role === key);
    return c
      ? [{ key, name: FAMILY_NAMES[key], level: c.level, detail: familyWords(c.detail), source: c.src === 'proposed' ? '' : c.src }]
      : [];
  });
/** The parts of the feature page the model reads: small, so a test can give them without a whole page. */
export interface Head {
  feature: Pick<FeatureDetail['feature'], 'no' | 'module' | 'tag' | 'classLabel'>;
}
export const whoIntro = (d: Head): string =>
  `Feature ${d.feature.no}, ${d.feature.classLabel.toLowerCase()}. The server checks every one of these.`;
export const WHO_NOTE =
  '[S3-03], [demo], [arch] mark cells that come from an existing design source. The rest are defaults for the owner to confirm.';
export const RECORDED_REASON = 'Checked on the server by the gateway and again by the database. Hiding a button is never the only guard.';
export const recorded = (d: Pick<FeatureDetail, 'cls'>): { approves: string; recorded: string; private: string } => ({
  approves: familyWords(d.cls.approver),
  recorded: d.cls.audited,
  private: familyWords(d.cls.privateRule),
});

/** What the "Viewing as" line says about the example cards below it. */
export function compareWith(has: { restricted: boolean; denied: boolean }): string {
  if (has.restricted && has.denied) return 'Compare with the restricted view and the denied state below.';
  if (has.restricted) return 'Compare with the restricted view below.';
  if (has.denied) return 'Compare with the denied state below.';
  return '';
}

// ---------- the board ----------
export type CardLetter = 'M' | 'R' | 'W' | 'A' | 'U' | 'D' | 'Dn';
const isLetter = (s: string | undefined): s is CardLetter =>
  s === 'M' || s === 'R' || s === 'W' || s === 'A' || s === 'U' || s === 'D' || s === 'Dn';

export interface ToolBoard {
  navOn: string;
  mainClass: string;
  mainStyle: string;
  /** The two columns of the grid, each as the letters of its cards in the order the board has them. */
  columns: readonly [readonly CardLetter[], readonly CardLetter[]];
  /** The example cards, read into parts. W and U are made from real data and are not here. */
  cards: Partial<Record<Exclude<CardLetter, 'W' | 'U'>, Elem>>;
  /** True when the denied state is a card of its own under the grid. */
  deniedBelow: boolean;
  /** What the board adds after the module and the date of the build note. */
  noteTail: string;
}

const textOf = (n: unknown): string => (typeof n === 'string' ? n : isRaw(n) ? (n.c ?? []).map(textOf).join('') : '');
const letterOf = (n: unknown): CardLetter | undefined => {
  const l = isRaw(n) ? n.a?.['data-blk'] : undefined;
  return isLetter(l) ? l : undefined;
};

export function readBoard(b: Board): ToolBoard {
  const main: unknown[] = b.main;
  const grid = main.find((n): n is Raw => isRaw(n) && /grid-template-columns:\s*1\.5fr 1fr/.test(n.a?.style ?? ''));
  const col = (i: number): CardLetter[] => {
    const c = grid?.c?.[i];
    return isRaw(c) ? (c.c ?? []).flatMap((x) => letterOf(x) ?? []) : [];
  };
  const cards: ToolBoard['cards'] = {};
  const take = (n: unknown): void => {
    const l = letterOf(n);
    if (!l || l === 'W' || l === 'U') return;
    const first = readTask([n]).nodes[0];
    if (first && typeof first !== 'string' && first.kind === 'panel') cards[l] = first;
  };
  for (const n of main) take(n);
  for (const i of [0, 1]) {
    const c = grid?.c?.[i];
    if (isRaw(c)) (c.c ?? []).forEach(take);
  }
  const note = textOf(main.find((n) => isRaw(n) && /\bxs\b/.test(n.a?.class ?? '') && /\bmono\b/.test(n.a?.class ?? '')));
  const tail = /^Build note: .+? · 28 Dec \S+(.*)$/.exec(note)?.[1] ?? '';
  return {
    navOn: b.navOn,
    mainClass: b.mainClass,
    mainStyle: b.mainStyle,
    columns: [col(0), col(1)],
    cards,
    deniedBelow: main.some((n) => letterOf(n) === 'D'),
    noteTail: tail,
  };
}

export const buildNote = (d: Head, tail: string): string => `Build note: ${d.feature.module} · 28 Dec ${ARCH_WORD[d.feature.tag]}${tail}`;

// ---------- the example cards: the level on the card is the role matrix's ----------
const isElem = (n: TaskNode | undefined): n is Elem =>
  n !== undefined && typeof n !== 'string' && n.kind !== 'glyph' && n.kind !== 'drawing' && n.kind !== 'picture';

/** The role the card is drawn for (its round chip in the top row), if the board names one. */
export function cardRole(card: Elem): RoleKey | undefined {
  const row = card.kids[0];
  if (!isElem(row)) return undefined;
  const chip = row.kids.find((k): k is Elem => isElem(k) && k.kind === 'role');
  return chip ? roleKeyOf(wordsOf(chip).slice(1)) : undefined;
}

/** Puts the role matrix's level on the card's top row in place of the one the board drew. Anything that is not a card with a role and a level is left alone. */
export function withLevel(card: Elem, cells: FeatureDetail['cells']): Elem {
  const key = cardRole(card);
  const level = cells.find((c) => c.role === key)?.level;
  const row = card.kids[0];
  if (!level || !isElem(row)) return card;
  const look = LEVEL_LOOK[level];
  const chip: Elem = {
    kind: 'level',
    tag: 'span',
    words: ['pc', look.word],
    vars: {},
    on: false,
    colSpan: null,
    kids: [{ kind: 'glyph', words: ['ic'], vars: {}, name: look.icon, size: 13, weight: 1.75 }, level],
  };
  return { ...card, kids: [{ ...row, kids: row.kids.map((k) => (isElem(k) && k.kind === 'level' ? chip : k)) }, ...card.kids.slice(1)] };
}
