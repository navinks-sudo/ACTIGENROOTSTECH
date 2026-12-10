import type { PatternPart, Rule, TagDef } from './contract/projects.ts';

// Checks one tag value against the project's rules. Used by the server on every save and by the screen to describe a pattern.

const DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
/** The first and last day a written date can mean ("1901" is 1901-01-01 to 1901-12-31), or null when it is not a date. */
export function dateSpan(v: string): { min: string; max: string } | null {
  const m = DATE.exec(v.trim());
  if (!m) return null;
  const [, y = '', mo, d] = m;
  const month = Number(mo ?? '1');
  const day = Number(d ?? '1');
  if (month < 1 || month > 12) return null;
  const last = new Date(Date.UTC(Number(y), month, 0)).getUTCDate();
  if (day < 1 || day > last) return null;
  if (d) return { min: `${y}-${mo}-${d}`, max: `${y}-${mo}-${d}` };
  if (mo) return { min: `${y}-${mo}-01`, max: `${y}-${mo}-${String(last).padStart(2, '0')}` };
  return { min: `${y}-01-01`, max: `${y}-12-31` };
}

const count = (p: { min: number; max: number }, one: string, many: string): string =>
  p.min === p.max ? `${p.min} ${p.min === 1 ? one : many}` : `${p.min} to ${p.max} ${many}`;
/** "4 digits, then "/", then 1 to 3 letters". */
export const patternWords = (parts: readonly PatternPart[]): string =>
  parts
    .map((p) => (p.part === 'digits' ? count(p, 'digit', 'digits') : p.part === 'letters' ? count(p, 'letter', 'letters') : `"${p.text}"`))
    .join(', then ');
export function patternMatches(parts: readonly PatternPart[], v: string): boolean {
  const src = parts
    .map((p) =>
      p.part === 'digits'
        ? `\\d{${p.min},${p.max}}`
        : p.part === 'letters'
          ? `\\p{L}{${p.min},${p.max}}`
          : p.text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'),
    )
    .join('');
  return new RegExp(`^${src}$`, 'u').test(v);
}

/** Plain words for every rule this value breaks. `today` is YYYY-MM-DD. An empty value only breaks "must be filled in". */
export function checkValue(def: TagDef, rules: readonly Rule[], value: string, today: string): string[] {
  const v = value.trim();
  const mine = rules.filter((r) => r.tag.toLowerCase() === def.name.toLowerCase());
  if (!v) return def.required || mine.some((r) => r.kind === 'required') ? ['Missing: this tag must be filled in.'] : [];
  const out: string[] = [];
  const span = def.type === 'date' ? dateSpan(v) : null;
  if (def.type === 'date' && !span) out.push('This is not a date. Write a year like 1901, or a full date like 1901-04-12.');
  if (def.type === 'number' && !/^-?\d+(\.\d+)?$/.test(v)) out.push('This is not a number.');
  for (const r of mine) {
    if (r.kind === 'not_after_today' && span && span.min > today) out.push('This date is after today.');
    if (r.kind === 'date_between' && span) {
      const from = dateSpan(r.from);
      const to = dateSpan(r.to);
      if (from && to && (span.max < from.min || span.min > to.max)) out.push(`This date must be between ${r.from} and ${r.to}.`);
    }
    if (r.kind === 'one_of' && !r.values.some((x) => x.toLowerCase() === v.toLowerCase()))
      out.push(`This must be one of: ${r.values.join(', ')}.`);
    if (r.kind === 'matches' && !patternMatches(r.parts, v)) out.push(`This must look like ${patternWords(r.parts)}.`);
  }
  return out;
}

/** One rule in plain words, for the settings screen. */
export function ruleWords(r: Rule): string {
  if (r.kind === 'required') return `${r.tag} must be filled in`;
  if (r.kind === 'not_after_today') return `${r.tag} cannot be after today`;
  if (r.kind === 'date_between') return `${r.tag} is between ${r.from} and ${r.to}`;
  if (r.kind === 'one_of') return `${r.tag} is one of: ${r.values.join(', ')}`;
  return `${r.tag} looks like ${patternWords(r.parts)}`;
}
