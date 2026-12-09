// Draws a canvas board (sample data: a small tree of tags) with the canvas's own classes. Only known tags and attributes are drawn,
// and no attribute can run a script, so the data cannot do anything but look like the board.
import { createContext, createElement, Fragment, useContext, useEffect, type CSSProperties, type ReactNode } from 'react';

type El = { t: string; a?: Record<string, string>; c?: unknown[] };
const isEl = (n: unknown): n is El => typeof n === 'object' && n !== null && 't' in n && typeof n.t === 'string';

const TAGS = new Set(
  'div span img a h1 h2 h3 p svg path rect mark circle i b hr table thead tbody tr th td label polyline polygon br text u defs marker linearGradient stop g em s colgroup col pre'.split(
    ' ',
  ),
);
const VOID = new Set(['img', 'br', 'hr', 'col']);
const PLAIN = new Set(
  'class style src alt width height viewBox fill stroke d x y rx cx cy r title colspan id points offset opacity role orient markerWidth markerHeight refX refY markerUnits'.split(
    ' ',
  ),
);
const SVG_CAMEL = new Set(['viewBox', 'markerWidth', 'markerHeight', 'refX', 'refY', 'markerUnits']);
const kebab = new Set(
  'stroke-width stroke-linecap stroke-linejoin stroke-dasharray text-anchor stop-color stop-opacity font-family font-weight font-size letter-spacing marker-end aria-hidden aria-label data-blk'.split(
    ' ',
  ),
);
const ASSET = /^[A-Za-z0-9_-]{1,60}\.(webp|png|jpg)$/;
const assetUrl = (n: string): string => `/api/sample-assets/${n}`;

export function parseStyle(css: string): CSSProperties {
  const out: Record<string, string> = {};
  let depth = 0;
  let cur = '';
  const parts: string[] = [];
  for (const ch of css) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ';' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  for (const p of parts) {
    const at = p.indexOf(':');
    if (at < 1) continue;
    const k = p.slice(0, at).trim();
    let v = p.slice(at + 1).trim();
    if (/expression\(|javascript:|@import/i.test(v)) continue;
    if (v.includes('url(')) {
      // only the sample pictures can be drawn as backgrounds
      let ok = true;
      v = v.replace(/url\(([^)]*)\)/g, (_m, u: string) => {
        const name = u.replace(/['"]/g, '').trim();
        if (!ASSET.test(name)) ok = false;
        return `url(${assetUrl(name)})`;
      });
      if (!ok) continue;
    }
    out[
      k.startsWith('--')
        ? k
        : k.replace(/^-(\w)/, (_m, c: string) => c.toUpperCase()).replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())
    ] = v;
  }
  return out;
}

export function props(tag: string, a: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(a)) {
    if (!(PLAIN.has(k) || kebab.has(k))) continue;
    if (k === 'class') out.className = v;
    else if (k === 'style') out.style = parseStyle(v);
    else if (k === 'colspan') out.colSpan = Number(v) || 1;
    else if (k === 'src') {
      if (tag === 'img' && ASSET.test(v)) out.src = assetUrl(v);
    } else if (SVG_CAMEL.has(k) || k.startsWith('aria-') || k.startsWith('data-')) out[k] = v;
    else out[k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())] = v;
  }
  return out;
}

/** A board with live parts: before a tag is drawn, `patch` may take its place (a real field, a real button, rows from the database). */
export type Patch = (el: El, path: string) => ReactNode | undefined;
export const textOf = (n: unknown): string => (typeof n === 'string' ? n : isEl(n) ? (n.c ?? []).map(textOf).join('') : '');
export const hasCls = (n: unknown, c: string): boolean => isEl(n) && (n.a?.class ?? '').split(/\s+/).includes(c);
export const kids = (n: unknown): El[] => (isEl(n) ? (n.c ?? []).filter(isEl) : []);
export { isEl };
export type { El };

export function Tree({ nodes, patch, base = '' }: { nodes: unknown[]; patch?: Patch; base?: string }): ReactNode {
  return <>{nodes.map((n, i) => draw(n, i, patch, `${base}/${i}`))}</>;
}
/** Draws one element of a board (by default, exactly as the board has it). */
export function Node({ el, patch, path = '' }: { el: unknown; patch?: Patch; path?: string }): ReactNode {
  return draw(el, 0, patch, path);
}
function draw(n: unknown, key: number, patch: Patch | undefined, path: string): ReactNode {
  if (typeof n === 'string') return n;
  if (!isEl(n) || !TAGS.has(n.t)) return null;
  const swapped = patch?.(n, path);
  if (swapped !== undefined) return <Fragment key={key}>{swapped}</Fragment>;
  const p = { ...props(n.t, n.a ?? {}), key };
  if (VOID.has(n.t)) return createElement(n.t, p);
  return createElement(n.t, p, ...(n.c ?? []).map((c, i) => draw(c, i, patch, `${path}/${i}`)));
}

// ---- how a board sets the page around it (the menu entry that shows as selected, the page area's own padding) ----
export interface Frame {
  navOn: string;
  mainClass: string;
  mainStyle: string;
}
export const NO_FRAME: Frame = { navOn: '', mainClass: '', mainStyle: '' };
export const FrameCtx = createContext<{ frame: Frame; set: (f: Frame) => void }>({ frame: NO_FRAME, set: () => undefined });
/** A board tells the menu and the page area how it wants them, and puts them back when it goes away. */
export function useFrame(f: Frame): void {
  const { set } = useContext(FrameCtx);
  const { navOn, mainClass, mainStyle } = f;
  useEffect(() => {
    set({ navOn, mainClass, mainStyle });
    return () => set(NO_FRAME);
  }, [navOn, mainClass, mainStyle, set]);
}
