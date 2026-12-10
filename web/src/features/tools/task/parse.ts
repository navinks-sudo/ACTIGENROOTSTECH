// Reads the drawing of a Task card (a small tree of tags with the canvas's class words) into typed parts. Each part is one of a small named set
// of kinds (see Kind). The reading never fails: a tag, word or style it does not know is left out and named in `problems`, which web/test/tools.test.ts
// requires to be empty for all 161 boards, so a board cannot lose anything it draws without a test going red.
import { ICONS, type IconName } from '../../../canvasIcons.ts';
import { assetUrl, isAsset, readStyle, type Vars } from './style.ts';

/** The words a board uses to say how something looks. Every one has a rule in Task.module.css. */
export const WORDS = [
  'ai',
  'avatar',
  'b',
  'badge',
  'ban',
  'btn',
  'card',
  'chipf',
  'chk',
  'cmp',
  'col',
  'd4',
  'dis',
  'err',
  'fld',
  'flat',
  'Full',
  'g',
  'g2',
  'h5',
  'hd',
  'Hidden',
  'ic',
  'inp',
  'info',
  'kv',
  'lab',
  'l',
  'Limited',
  'mono',
  'mut',
  'nowrap',
  'num',
  'ok',
  'on',
  'p',
  'pbar',
  'pc',
  'ph',
  'rad',
  'rl',
  'row',
  'rq',
  'rsn',
  'seg',
  'sl',
  'sm',
  'sp',
  'stat',
  'tbl',
  'tg',
  'v',
  'View',
  'warn',
  'wrap',
  'xs',
  'Request',
] as const;
export type Word = (typeof WORDS)[number];
const WORD_SET: ReadonlySet<string> = new Set(WORDS);
const isWord = (w: string): w is Word => WORD_SET.has(w);

/** The kinds of part a Task card is made of. */
export type Kind =
  | 'box' // plain layout and text: a row, a column, a line of words
  | 'glyph' // a small icon from the ACTIGEN icon set
  | 'drawing' // a drawn graphic that is not an icon (a waveform, a frame)
  | 'picture' // a sample picture
  | 'action' // a button or link as the design draws it (shown, not working: nothing here is connected yet)
  | 'toggle' // an on/off switch
  | 'check' // a tick box or round choice
  | 'choice' // one of a few, side by side
  | 'chip' // a filter chip, on or off
  | 'badge' // a small coloured label
  | 'role' // a role chip (Owner, Member ...)
  | 'level' // what a role may do here (Full, Limited, View only ...)
  | 'field' // a label above a box
  | 'input' // the box of a field
  | 'pair' // a name and its value on one line
  | 'banner' // a coloured strip with an icon and a sentence
  | 'note' // a small reason line with an icon
  | 'meter' // a progress bar
  | 'slider' // a slider with its handle
  | 'avatar' // a round picture or initials
  | 'compare' // a before and after frame
  | 'panel' // a card inside the card
  | 'table'; // a table

const TAGS = [
  'a',
  'b',
  'br',
  'div',
  'i',
  'label',
  'mark',
  'p',
  'span',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'h1',
  'h2',
  'h3',
  'em',
  's',
  'u',
] as const;
export type Tag = (typeof TAGS)[number];
const TAG_SET: ReadonlySet<string> = new Set(TAGS);
const isTag = (t: string): t is Tag => TAG_SET.has(t);

export type SvgTag = 'path' | 'rect' | 'circle' | 'polyline' | 'polygon' | 'text' | 'g' | 'defs' | 'line' | 'ellipse';
const SVG_TAGS: ReadonlySet<string> = new Set(['path', 'rect', 'circle', 'polyline', 'polygon', 'text', 'g', 'defs', 'line', 'ellipse']);
const isSvgTag = (t: string): t is SvgTag => SVG_TAGS.has(t);
/** The attributes a drawing may carry. Written as the browser wants them (camel case where it needs it). */
const SVG_ATTRS: Readonly<Record<string, string>> = {
  d: 'd',
  x: 'x',
  y: 'y',
  rx: 'rx',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  x1: 'x1',
  x2: 'x2',
  y1: 'y1',
  y2: 'y2',
  width: 'width',
  height: 'height',
  points: 'points',
  fill: 'fill',
  stroke: 'stroke',
  opacity: 'opacity',
  offset: 'offset',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'text-anchor': 'textAnchor',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-family': 'fontFamily',
  'letter-spacing': 'letterSpacing',
};

export interface Shape {
  tag: SvgTag;
  attrs: Record<string, string>;
  vars: Vars;
  kids: (Shape | string)[];
}
export interface Common {
  /** The words of the board, in the order it wrote them. */
  words: Word[];
  vars: Vars;
}
export interface Elem extends Common {
  kind: Exclude<Kind, 'glyph' | 'drawing' | 'picture'>;
  tag: Tag;
  /** Switched on (a chosen chip, a switch that is on, a ticked box). */
  on: boolean;
  colSpan: number | null;
  kids: TaskNode[];
}
export interface Glyph extends Common {
  kind: 'glyph';
  name: IconName;
  size: number;
  weight: number;
}
export interface Drawing extends Common {
  kind: 'drawing';
  viewBox: string;
  /** A length as written: 120, or 100%. */
  width: string | null;
  height: string | null;
  shapes: Shape[];
}
export interface Picture extends Common {
  kind: 'picture';
  /** A file name in the sample pictures. */
  src: string;
  alt: string;
}
export type TaskNode = string | Elem | Glyph | Drawing | Picture;

export interface Reading {
  nodes: TaskNode[];
  problems: string[];
}

export interface Raw {
  t: string;
  a?: Record<string, string>;
  c?: unknown[];
}
export const isRaw = (n: unknown): n is Raw => typeof n === 'object' && n !== null && 't' in n && typeof n.t === 'string';

const canon = (shapes: readonly (readonly [string, Record<string, string>])[]): string =>
  shapes
    .map(
      ([t, a]) =>
        `${t}:${Object.entries(a)
          .sort(([p], [q]) => p.localeCompare(q))
          .map(([k, v]) => `${k}=${v}`)
          .join(',')}`,
    )
    .join(';');
const isIcon = (name: string): name is IconName => name in ICONS;
const ICON_BY_SHAPE = new Map<string, IconName>();
for (const [name, shapes] of Object.entries(ICONS)) if (isIcon(name)) ICON_BY_SHAPE.set(canon(shapes), name);

function kindOf(tag: Tag, words: readonly Word[]): Elem['kind'] {
  const has = (w: Word): boolean => words.includes(w);
  if (tag === 'table') return 'table';
  if (tag === 'a' && has('btn')) return 'action';
  if (has('tg')) return 'toggle';
  if (has('chk') || has('rad')) return 'check';
  if (has('seg')) return 'choice';
  if (has('chipf')) return 'chip';
  if (has('badge')) return 'badge';
  if (has('rl')) return 'role';
  if (has('pc')) return 'level';
  if (has('fld')) return 'field';
  if (has('inp')) return 'input';
  if (has('kv')) return 'pair';
  if (has('ban')) return 'banner';
  if (has('rsn')) return 'note';
  if (has('pbar')) return 'meter';
  if (has('sl')) return 'slider';
  if (has('avatar')) return 'avatar';
  if (has('cmp')) return 'compare';
  if (has('card')) return 'panel';
  return 'box';
}

/** A size that is a plain number or a percentage; anything else is left out. */
const length = (v: string | undefined): string | null => (v && /^\d+(\.\d+)?%?$/.test(v) ? v : null);

export function readTask(nodes: readonly unknown[]): Reading {
  const problems: string[] = [];
  const common = (el: Raw, where: string): Common => {
    const words: Word[] = [];
    for (const w of (el.a?.class ?? '').split(/\s+/).filter(Boolean)) {
      if (isWord(w)) words.push(w);
      else problems.push(`${where}: unknown word "${w}"`);
    }
    const { vars, dropped } = readStyle(el.a?.style ?? '');
    for (const d of dropped) problems.push(`${where}: style "${d}" not kept`);
    return { words, vars };
  };
  const shapes = (list: readonly unknown[], where: string): (Shape | string)[] =>
    list.flatMap((n): (Shape | string)[] => {
      if (typeof n === 'string') return [n];
      if (!isRaw(n) || !isSvgTag(n.t)) {
        problems.push(`${where}: unknown drawing tag`);
        return [];
      }
      const attrs: Record<string, string> = {};
      for (const [k, v] of Object.entries(n.a ?? {})) {
        const name = SVG_ATTRS[k];
        if (name) attrs[name] = v;
        else if (k !== 'style' && k !== 'class') problems.push(`${where}: unknown drawing attribute "${k}"`);
      }
      const { vars, dropped } = readStyle(n.a?.style ?? '');
      for (const d of dropped) problems.push(`${where}: style "${d}" not kept`);
      return [{ tag: n.t, attrs, vars, kids: shapes(n.c ?? [], where) }];
    });
  const one = (n: unknown, where: string): TaskNode[] => {
    if (typeof n === 'string') return [n];
    if (!isRaw(n)) return [];
    if (n.t === 'svg') {
      const base = common(n, where);
      const parts = (n.c ?? []).filter(isRaw).map((x) => [x.t, x.a ?? {}] as const);
      const attrs = (x: Record<string, string>): Record<string, string> =>
        Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'style'));
      const name = ICON_BY_SHAPE.get(canon(parts.map(([t, a]) => [t, attrs(a)] as const)));
      const size = Number(n.a?.width ?? 0) || 16;
      if (name && n.a?.viewBox === '0 0 24 24')
        return [{ kind: 'glyph', ...base, name, size, weight: Number(n.a?.['stroke-width'] ?? 1.75) }];
      return [
        {
          kind: 'drawing',
          ...base,
          viewBox: n.a?.viewBox ?? '',
          width: length(n.a?.width),
          height: length(n.a?.height),
          shapes: shapes(n.c ?? [], where).filter((s): s is Shape => typeof s !== 'string'),
        },
      ];
    }
    if (n.t === 'img') {
      const src = n.a?.src ?? '';
      if (!isAsset(src)) {
        problems.push(`${where}: a picture that is not a sample picture`);
        return [];
      }
      return [{ kind: 'picture', ...common(n, where), src, alt: n.a?.alt ?? '' }];
    }
    if (!isTag(n.t)) {
      problems.push(`${where}: unknown tag "${n.t}"`);
      return [];
    }
    const base = common(n, where);
    return [
      {
        kind: kindOf(n.t, base.words),
        tag: n.t,
        ...base,
        on: base.words.includes('on'),
        colSpan: n.a?.colspan ? Number(n.a.colspan) || null : null,
        kids: (n.c ?? []).flatMap((c, i) => one(c, `${where}/${n.t}${i}`)),
      },
    ];
  };
  return { nodes: nodes.flatMap((n, i) => one(n, `${i}`)), problems };
}

/** All the words in a reading, in reading order: the text a person would read. */
const shapeWords = (s: Shape | string): string => (typeof s === 'string' ? s : s.kids.map(shapeWords).join(''));
export function wordsOf(n: TaskNode): string {
  if (typeof n === 'string') return n;
  if (n.kind === 'drawing') return n.shapes.map(shapeWords).join('');
  if (n.kind === 'glyph' || n.kind === 'picture') return '';
  return n.kids.map(wordsOf).join('');
}
export { assetUrl };
