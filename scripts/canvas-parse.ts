// Reads one canvas board (an HTML file from the ACTIGEN screens canvas) into a small tree of plain data.
// Used only by the importer; the app never reads the canvas folder.

export type Node = string | { t: string; a?: Record<string, string>; c?: Node[] };

const VOID = new Set(['img', 'br', 'hr', 'col', 'input', 'meta', 'link']);
const ENT: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  middot: '\u00b7',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  rarr: '\u2192',
  larr: '\u2190',
  times: '\u00d7',
  check: '\u2713',
};
export const decode = (s: string): string =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e.startsWith('#x')) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith('#')) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return ENT[e] ?? m;
  });

const TOKEN = new RegExp(
  '<!--[\\s\\S]*?-->|<\\/([a-zA-Z][a-zA-Z0-9]*)\\s*>|<([a-zA-Z][a-zA-Z0-9]*)((?:\\s+[^\\s=>\\/]+(?:\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+))?)*)\\s*(\\/?)>|([^<]+)',
  'g',
);
const ATTR = /\s+([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

export function parse(html: string): Node[] {
  const root: { t: string; c: Node[] } = { t: '#root', c: [] };
  const stack = [root];
  for (const m of html.matchAll(TOKEN)) {
    const top = stack[stack.length - 1];
    if (!top) break;
    if (m[0].startsWith('<!--')) continue;
    if (m[5] !== undefined) {
      top.c.push(decode(m[5]));
    } else if (m[1]) {
      const name = m[1];
      let i = stack.length - 1;
      while (i > 0 && stack[i]?.t !== name) i--;
      if (i > 0) stack.length = i;
    } else if (m[2]) {
      const t = m[2];
      const a: Record<string, string> = {};
      for (const at of (m[3] ?? '').matchAll(ATTR)) a[at[1] ?? ''] = decode(at[2] ?? at[3] ?? at[4] ?? '');
      const node: { t: string; a?: Record<string, string>; c: Node[] } = { t, c: [] };
      if (Object.keys(a).length) node.a = a;
      top.c.push(node);
      if (!m[4] && !VOID.has(t)) stack.push(node);
    }
  }
  return root.c;
}

export const isEl = (n: Node | undefined): n is { t: string; a?: Record<string, string>; c?: Node[] } => typeof n === 'object';
export const hasClass = (n: Node | undefined, c: string): boolean => isEl(n) && (n.a?.class ?? '').split(/\s+/).includes(c);
export function find(n: Node[], pred: (e: Exclude<Node, string>) => boolean): Exclude<Node, string> | undefined {
  for (const x of n) {
    if (!isEl(x)) continue;
    if (pred(x)) return x;
    const r = find(x.c ?? [], pred);
    if (r) return r;
  }
  return undefined;
}
export function text(n: Node | undefined): string {
  if (n === undefined) return '';
  if (typeof n === 'string') return n;
  return (n.c ?? []).map(text).join('');
}
