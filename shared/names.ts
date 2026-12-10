// Spelling rules for names, shared by the duplicate finder and the "is this someone already in the tree?" check.
// Plain rules, no engine: Walsh, Welsh and Walshe sound the same, so they are compared.

/** Lower case, no accents, letters, digits and single spaces only. */
export const normName = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const surnameOf = (name: string): string => name.trim().split(/\s+/).pop() ?? '';
export const givenOf = (name: string): string => name.trim().split(/\s+/)[0] ?? '';

const CODE: Record<string, string> = { b: '1', f: '1', p: '1', v: '1', d: '3', t: '3', l: '4', m: '5', n: '5', r: '6' };
for (const c of 'cgjkqsxz') CODE[c] = '2';
/** The usual four-character sound key (Soundex): letters that sound alike get the same key. */
export function soundex(word: string): string {
  const w = normName(word).replace(/[^a-z]/g, '');
  const first = w[0];
  if (!first) return '';
  let out = first.toUpperCase();
  let last = CODE[first] ?? '';
  for (const ch of w.slice(1)) {
    const code = CODE[ch] ?? '';
    if (code && code !== last) out += code;
    // h and w do not separate two letters with the same code; vowels do
    if (ch !== 'h' && ch !== 'w') last = code;
    if (out.length === 4) break;
  }
  return out.padEnd(4, '0');
}

/** True when the two words differ by at most one letter added, dropped or changed. */
export function oneLetterApart(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

/** Given names alike: the same, one letter apart, or one is only the other's initial. */
export function givenAlike(a: string, b: string): boolean {
  const x = normName(givenOf(a)).replace(/ /g, '');
  const y = normName(givenOf(b)).replace(/ /g, '');
  if (!x || !y) return false;
  return x === y || ((x.length === 1 || y.length === 1) && x[0] === y[0]) || oneLetterApart(x, y);
}

/** Why two names may be the same person, in plain words. Empty when they do not look alike. */
export function nameReasons(a: string, b: string): string[] {
  const na = normName(a);
  const nb = normName(b);
  if (!na || !nb) return [];
  if (na === nb) return ['Same name'];
  if (oneLetterApart(na, nb)) return ['Almost the same spelling'];
  const sa = normName(surnameOf(a));
  const sb = normName(surnameOf(b));
  if (sa !== sb && soundex(sa) === soundex(sb) && givenAlike(a, b)) return ['Surname spelt differently but sounds the same'];
  return [];
}
