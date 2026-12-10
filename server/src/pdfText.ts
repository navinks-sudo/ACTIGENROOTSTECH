import { inflateSync } from 'node:zlib';

/**
 * The words a PDF already carries in its own text layer, page by page, in the order the pages appear (the same order the
 * page count at upload uses). No model is called. A page gives '' when it has no text this reader can trust.
 * shortcut: reads plain-object PDFs with uncompressed or Flate content and literal (...) strings only; pages kept in object
 * streams, hex strings and fonts with their own letter maps give '' (so the page goes to a person), upgrade with a full PDF parser.
 */
export function pdfPageTexts(buf: Buffer): string[] {
  const src = buf.toString('latin1');
  const objects = new Map<string, string>();
  const pages: string[] = [];
  for (const m of src.matchAll(/(\d+)\s+0\s+obj\b([\s\S]*?)\bendobj/g)) {
    const body = m[2] ?? '';
    objects.set(m[1] ?? '', body);
    if (/\/Type\s*\/Page(?![s\w])/.test(body)) pages.push(body);
  }
  return pages.map((page) => {
    const contents = /\/Contents\s*(\[[^\]]*\]|\d+\s+0\s+R)/.exec(page)?.[1] ?? '';
    const parts = [...contents.matchAll(/(\d+)\s+0\s+R/g)].map((r) => streamOf(objects.get(r[1] ?? '') ?? ''));
    if (parts.some((p) => p === null)) return '';
    const text = textOf(parts.join('\n'));
    return trustworthy(text) ? text : '';
  });
}

function streamOf(obj: string): string | null {
  const at = /stream\r?\n/.exec(obj);
  if (!at) return null;
  const dict = obj.slice(0, at.index);
  const raw = obj.slice(at.index + at[0].length, obj.lastIndexOf('endstream'));
  if (!/\/Filter/.test(dict)) return raw;
  if (!/\/Filter\s*(\/FlateDecode|\[\s*\/FlateDecode\s*\])/.test(dict)) return null;
  try {
    return inflateSync(Buffer.from(raw, 'latin1')).toString('latin1');
  } catch {
    return null;
  }
}

const ESC = new Map([
  ['n', '\n'],
  ['r', '\r'],
  ['t', '\t'],
  ['b', ''],
  ['f', ''],
]);

/** Walks a content stream and keeps the strings shown by Tj, TJ, ' and ". A new line starts at each line move and text block end. */
function textOf(s: string): string {
  let out = '';
  let pending: string[] = [];
  let i = 0;
  const literal = (): string => {
    let depth = 1;
    let v = '';
    i++;
    while (i < s.length && depth > 0) {
      const ch = s[i] ?? '';
      if (ch === '\\') {
        const n = s[i + 1] ?? '';
        const oct = /^[0-7]{1,3}/.exec(s.slice(i + 1, i + 4))?.[0];
        if (oct) {
          v += String.fromCharCode(parseInt(oct, 8));
          i += 1 + oct.length;
          continue;
        }
        v += ESC.get(n) ?? n;
        i += 2;
        continue;
      }
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (depth > 0) v += ch;
      i++;
    }
    return v;
  };
  while (i < s.length) {
    const ch = s[i] ?? '';
    if (ch === '(') {
      pending.push(literal());
      continue;
    }
    if (ch === '%') {
      while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++;
      continue;
    }
    if (ch === '<' && s[i + 1] !== '<') {
      // a hex string: glyph numbers, not letters this reader can trust; it still counts as shown text, so mark it
      const end = s.indexOf('>', i);
      pending.push('\u0000');
      i = end < 0 ? s.length : end + 1;
      continue;
    }
    if (ch === '-' || ch === '.' || (ch >= '0' && ch <= '9')) {
      const num = /^-?\d*\.?\d+/.exec(s.slice(i, i + 20))?.[0] ?? ch;
      if (Number(num) < -200) pending.push(' '); // a wide gap inside a TJ array is a space between words
      i += num.length;
      continue;
    }
    if (/[A-Za-z'"*]/.test(ch)) {
      const op = /^[A-Za-z'"*]+/.exec(s.slice(i, i + 8))?.[0] ?? ch;
      i += op.length;
      if (op === 'ID') {
        // inline picture data until EI: never text
        const end = s.indexOf('EI', i);
        i = end < 0 ? s.length : end + 2;
        pending = [];
        continue;
      }
      if (op === "'" || op === '"' || op === 'T*' || op === 'Td' || op === 'TD' || op === 'ET') out += out.endsWith('\n') ? '' : '\n';
      if (op === 'Tj' || op === 'TJ' || op === "'" || op === '"') out += pending.filter((p) => p !== ' ' || op === 'TJ').join('');
      pending = [];
      continue;
    }
    i++;
  }
  return out
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter((l) => l !== '')
    .join('\n');
}

/** Most of it must be letters people write; hex glyph numbers or control bytes mean the letter map is the font's own. */
function trustworthy(t: string): boolean {
  if (t === '' || t.includes('\u0000')) return false;
  const good = t.replace(/[^\p{L}\p{N}\p{P}\p{Zs}\n$+<=>^`|~]/gu, '').length;
  return good / t.length >= 0.9;
}
