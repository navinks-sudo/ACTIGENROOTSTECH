// A tiny HTML reader for the canvas files (build-time only). Not used by the running app.
export interface Node {
  tag: string;
  cls: string[];
  attrs: Record<string, string>;
  kids: Node[];
  text: string;
  parent: Node | null;
}
const VOID = new Set([
  'img',
  'br',
  'input',
  'hr',
  'meta',
  'link',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'use',
  'source',
]);
const decode = (s: string): string =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&rsquo;/g, '\u2019');
export function parse(html: string): Node {
  const body = html
    .slice(html.indexOf('<body'))
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '');
  const root: Node = { tag: 'root', cls: [], attrs: {}, kids: [], text: '', parent: null };
  let cur = root;
  const re = /<(\/?)([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;
  for (const m of body.matchAll(re)) {
    if (m[4] !== undefined) {
      cur.text += decode(m[4]);
      continue;
    }
    const closing = m[1] === '/';
    const tag = (m[2] ?? '').toLowerCase();
    if (closing) {
      let n: Node | null = cur;
      while (n && n.tag !== tag) n = n.parent;
      if (n?.parent) cur = n.parent;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (m[3] ?? '').matchAll(/([a-zA-Z-]+)(?:=("[^"]*"|'[^']*'|[^\s>]+))?/g))
      attrs[a[1] ?? ''] = (a[2] ?? '').replace(/^["']|["']$/g, '');
    const node: Node = { tag, cls: (attrs.class ?? '').split(/\s+/).filter(Boolean), attrs, kids: [], text: '', parent: cur };
    cur.kids.push(node);
    if (!VOID.has(tag) && !(m[3] ?? '').endsWith('/')) cur = node;
  }
  return root;
}
export const textOf = (n: Node): string => (n.text + n.kids.map(textOf).join(' ')).replace(/\s+/g, ' ').trim();
export function* walk(n: Node): Generator<Node> {
  yield n;
  for (const k of n.kids) yield* walk(k);
}
export const find = (n: Node, pred: (x: Node) => boolean): Node | undefined => {
  for (const x of walk(n)) if (pred(x)) return x;
  return undefined;
};
export const findAll = (n: Node, pred: (x: Node) => boolean): Node[] => [...walk(n)].filter(pred);
