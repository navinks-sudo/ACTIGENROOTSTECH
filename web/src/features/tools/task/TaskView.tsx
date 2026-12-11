// Draws a Task card from its typed parts. Every kind has its own small component; none of them writes a style attribute except the custom
// properties from `varsOf`. The card is data: what it shows comes from the board of the feature, not from code written for that feature.
import { createElement, type CSSProperties, type ReactNode } from 'react';
import { ICONS, type IconName } from '../../../canvasIcons.ts';
import { cx } from '../../../ui/cx.ts';
import { assetUrl, type Drawing, type Elem, type Glyph, type Picture, type Shape, type TaskNode, type Word } from './parse.ts';
import { varsOf, type Vars } from './style.ts';
import { columnOnPhone, stacksOnPhoneGrid, wrapsOnPhone } from './phone.ts';
import styles from './Task.module.css';

const CLASSES = (words: readonly Word[]): (string | undefined)[] => words.map((w) => styles[w]);
const camel = (k: string): string => k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());
const VOID: ReadonlySet<string> = new Set(['br']);

interface Look {
  className: string;
  'data-v'?: string;
  'data-stack'?: string;
  'data-wrap'?: string;
  'data-column'?: string;
  tabIndex?: number;
  style?: CSSProperties;
  'aria-current'?: boolean;
  'aria-hidden'?: boolean;
  colSpan?: number;
}
/** The words and values every part carries. */
function look(words: readonly Word[], vars: Vars): Look {
  const { style, data } = varsOf(vars);
  return {
    className: cx(styles.el, ...CLASSES(words)),
    'data-v': data,
    style,
  };
}

export function TaskView({ nodes }: { nodes: readonly TaskNode[] }): ReactNode {
  return nodes.map((n, i) => <Part key={i} node={n} />);
}

function Part({ node, hide = false }: { node: TaskNode; hide?: boolean }): ReactNode {
  if (typeof node === 'string') return node;
  switch (node.kind) {
    case 'glyph':
      return <GlyphPart g={node} />;
    case 'drawing':
      return <DrawingPart d={node} />;
    case 'picture':
      return <PicturePart p={node} />;
    case 'toggle':
      return <Toggle el={node} />;
    case 'check':
      return <Check el={node} />;
    case 'action':
      return <Action el={node} />;
    default:
      return <Plain el={node} hide={hide} />;
  }
}

/** Layout, text, and every part that is only a shape with words in it. */
function Plain({ el, hide }: { el: Elem; hide: boolean }): ReactNode {
  // A part the design marks as chosen says so to a screen reader, as well as by its colour.
  const chosen = el.on && (el.kind === 'chip' || el.kind === 'role' || el.kind === 'box') ? { 'aria-current': true } : {};
  // A label that belongs to no field is plain text.
  const tag = el.tag === 'label' ? 'span' : el.tag;
  const extra = el.tag === 'label' ? [styles.lbl] : [];
  // A table can be wider than a phone: it scrolls sideways, so it must be reachable by keyboard.
  const scrolls: Partial<Look> = el.tag === 'table' ? { tabIndex: 0 } : {};
  const phone: Partial<Look> = {
    ...(wrapsOnPhone(el) ? { 'data-wrap': '' } : {}),
    ...(columnOnPhone(el) ? { 'data-column': '' } : {}),
    ...(stacksOnPhoneGrid(el) ? { 'data-stack': '' } : {}),
  };
  const p: Look = {
    ...look(el.words, el.vars),
    ...chosen,
    ...scrolls,
    ...phone,
    ...(el.colSpan ? { colSpan: el.colSpan } : {}),
    ...(hide ? { 'aria-hidden': true } : {}),
  };
  const props: Look = { ...p, className: cx(p.className, ...extra) };
  if (VOID.has(tag)) return createElement(tag, props);
  // The letter in a round role chip is decoration: the role's name is written next to it.
  const letter = (k: TaskNode): boolean => el.kind === 'role' && typeof k !== 'string' && 'tag' in k && k.tag === 'i';
  return createElement(tag, props, ...el.kids.map((k, i) => <Part key={i} node={k} hide={letter(k)} />));
}

/** Not working yet: the design shows it, so it is drawn, and it is a plain span so nothing offers to be pressed. */
function Action({ el }: { el: Elem }): ReactNode {
  return (
    <span {...look(el.words, el.vars)}>
      <TaskView nodes={el.kids} />
    </span>
  );
}

function Toggle({ el }: { el: Elem }): ReactNode {
  return <span {...look(el.words, el.vars)} role="img" aria-label={el.on ? 'On' : 'Off'} />;
}

function Check({ el }: { el: Elem }): ReactNode {
  return (
    <span {...look(el.words, el.vars)} role="img" aria-label={el.on ? 'Ticked' : 'Not ticked'}>
      <TaskView nodes={el.kids} />
    </span>
  );
}

/** An icon from the ACTIGEN set, by name (the same drawing the icon set has: 24 grid, round caps). */
export function GlyphIcon({
  name,
  size,
  weight = 1.75,
  words = ['ic'],
  vars = {},
}: {
  name: IconName;
  size: number;
  weight?: number;
  words?: readonly Word[];
  vars?: Vars;
}): ReactNode {
  return (
    <svg
      {...look(words, vars)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(ICONS[name] ?? []).map(([tag, attrs], i) =>
        createElement(tag, { key: i, ...Object.fromEntries(Object.entries(attrs).map(([k, v]) => [camel(k), v])) }),
      )}
    </svg>
  );
}

function GlyphPart({ g }: { g: Glyph }): ReactNode {
  return <GlyphIcon name={g.name} size={g.size} weight={g.weight} words={g.words} vars={g.vars} />;
}

function ShapePart({ s }: { s: Shape }): ReactNode {
  const { style, data } = varsOf(s.vars);
  return createElement(
    s.tag,
    { ...s.attrs, 'data-v': data, style, className: styles.el },
    ...s.kids.map((k, i) => (typeof k === 'string' ? k : <ShapePart key={i} s={k} />)),
  );
}

/** A graphic the design draws that is not an icon: a waveform, a frame. Hidden from screen readers; the words round it say what it shows. */
function DrawingPart({ d }: { d: Drawing }): ReactNode {
  return (
    <svg
      {...look(d.words, d.vars)}
      viewBox={d.viewBox || undefined}
      width={d.width ?? undefined}
      height={d.height ?? undefined}
      aria-hidden="true"
    >
      {d.shapes.map((s, i) => (
        <ShapePart key={i} s={s} />
      ))}
    </svg>
  );
}

function PicturePart({ p }: { p: Picture }): ReactNode {
  return <img {...look(p.words, p.vars)} src={assetUrl(p.src)} alt={p.alt} />;
}
