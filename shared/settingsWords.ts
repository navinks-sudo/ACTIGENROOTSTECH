// Project settings from plain words, for the set-up chat: "Parish registers in Latin and English; we need name, date, parish and register
// number; dates between 1850 and 1920; start by itself". It works by simple word rules, so it runs with no AI engine and never invents:
// anything it did not recognise is left for the form. The result is a draft; the person saves it.
import { DOC_TYPES, LANGUAGE_NAMES, Lang, type ProjectSettings, type Rule, type TagDef } from './contract/projects.ts';

const DOC_WORDS: Record<(typeof DOC_TYPES)[number], RegExp> = {
  baptism: /\bbaptis(m|ms|mal)\b|\bchristening/,
  birth: /\bbirths?\b/,
  marriage: /\bmarriages?\b|\bweddings?\b/,
  death: /\bdeaths?\b|\bburials?\b/,
  census: /\bcensus(es)?\b/,
  will: /\bwills?\b|\btestaments?\b/,
  deed: /\bdeeds?\b|\bconveyances?\b/,
  letter: /\bletters?\b|\bcorrespondence\b/,
  register: /\bregisters?\b/,
  certificate: /\bcertificates?\b/,
  newspaper: /\bnewspapers?\b|\bclippings?\b/,
  other: /$^/,
};

/** What kind of value a tag holds, from its name. */
export function tagType(name: string): TagDef['type'] {
  const n = name.toLowerCase();
  if (/\b(date|year|born|died|baptised|married|buried|when)\b/.test(n)) return 'date';
  if (/\b(number|no|age|amount|count|page|folio|entry|total|fee)\b/.test(n)) return 'number';
  if (/\b(place|parish|town|village|county|district|address|city|country|where)\b/.test(n)) return 'place';
  if (/\b(name|person|father|mother|witness|priest|vicar|husband|wife|child|son|daughter|owner|sender|recipient|by)\b/.test(n))
    return 'person';
  return 'text';
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** The items of a spoken list: "name, date, parish and register number". */
const listOf = (s: string): string[] =>
  s
    .split(/,|;|\band\b|\bplus\b|&/)
    .map((x) =>
      x
        .replace(/\b(the|a|an|each|every|its|their)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((x) => x.length >= 2 && x.length <= 40);

export interface Understood {
  settings: ProjectSettings;
  /** What was changed, in plain words, one line each. */
  said: string[];
}

/** Applies a description to the current settings. Unrecognised words change nothing. */
export function understand(text: string, current: ProjectSettings): Understood {
  const t = ` ${text.toLowerCase().replace(/[“”"]/g, ' ')} `;
  let s: ProjectSettings = { ...current, languages: [...current.languages], tags: [...current.tags], rules: [...current.rules] };
  const said: string[] = [];
  const names = Lang.options.map((c) => [c, LANGUAGE_NAMES[c]] as const);

  // ---- translate into X ----
  for (const [code, name] of names) {
    if (new RegExp(`\\b(translat\\w*|in)\\s+(it\\s+)?(in)?to\\s+${name.toLowerCase()}\\b`).test(t)) {
      s.target_language = code;
      said.push(`Translate into ${name}.`);
    }
  }
  // ---- languages on the pages ----
  const langs = names.filter(([code, name]) => new RegExp(`\\b${name.toLowerCase()}\\b`).test(t) && code !== s.target_language);
  const newLangs = langs.map(([c]) => c).filter((c) => !s.languages.includes(c));
  if (newLangs.length) {
    s.languages = [...s.languages, ...newLangs].slice(0, 10);
    said.push(`Languages on the pages: ${newLangs.map((c) => LANGUAGE_NAMES[c]).join(', ')}.`);
  }
  // ---- kinds of record ----
  const kinds = DOC_TYPES.filter((d) => DOC_WORDS[d].test(t) && !s.doc_types.includes(d));
  if (kinds.length) {
    s.doc_types = [...s.doc_types, ...kinds];
    said.push(`Kinds of record: ${kinds.join(', ')}.`);
  }
  // ---- tags to fill in: "we need / capture / record / extract / fields: a, b and c" ----
  const ask =
    /\b(?:need|needs|capture|record|extract|fields?|tags?|fill in|want|columns?)\b(?:\s+(?:are|is|to be|the|for|of|on each page))*\s*:?\s+([^.;\n]+)/.exec(
      t,
    );
  if (ask?.[1]) {
    const added: string[] = [];
    for (const raw of listOf(ask[1])) {
      if (/^(start|translate|dates?\s+between|no\s)/.test(raw)) continue;
      const name = cap(raw);
      if (s.tags.some((x) => x.name.toLowerCase() === name.toLowerCase()) || s.tags.length >= 30) continue;
      s.tags.push({ name, type: tagType(name), required: false });
      added.push(name);
    }
    if (added.length) said.push(`Tags to fill in: ${added.join(', ')}.`);
  }
  // ---- remove a tag ----
  for (const m of t.matchAll(/\b(?:remove|drop|delete|no need for)\s+(?:the\s+)?(?:tag\s+)?([a-z][a-z ]{1,38}?)(?=[.,;]|\s+and\b|\s*$)/g)) {
    const gone = (m[1] ?? '').trim();
    const tag = s.tags.find((x) => x.name.toLowerCase() === gone);
    if (!tag) continue;
    s.tags = s.tags.filter((x) => x !== tag);
    s.rules = s.rules.filter((r) => r.tag !== tag.name);
    said.push(`Removed the tag ${tag.name}.`);
  }
  // ---- required ----
  const must = /\b(?:must have|required:?|always need)\s+([^.;\n]+)/.exec(t) ?? /\b([a-z ,]+?)\s+(?:is|are)\s+required\b/.exec(t);
  if (must?.[1])
    for (const raw of listOf(must[1])) {
      const tag = s.tags.find((x) => x.name.toLowerCase() === raw);
      if (!tag) continue;
      s.tags = s.tags.map((x) => (x === tag ? { ...x, required: true } : x));
      if (!s.rules.some((r) => r.tag === tag.name && r.kind === 'required')) s.rules.push({ tag: tag.name, kind: 'required' });
      said.push(`${tag.name} must be filled in.`);
    }
  // ---- dates between ----
  const between = /\b(?:dates?|years?)\s+(?:are\s+|run\s+)?(?:between|from)\s+(\d{4})\s+(?:and|to|-)\s+(\d{4})\b/.exec(t);
  const dateTags = s.tags.filter((x) => x.type === 'date');
  if (between?.[1] && between[2] && dateTags.length) {
    const [from, to] = [between[1], between[2]].sort();
    const rules: Rule[] = dateTags.map((d) => ({ tag: d.name, kind: 'date_between', from: from ?? '', to: to ?? '' }));
    s.rules = [...s.rules.filter((r) => !(r.kind === 'date_between' && dateTags.some((d) => d.name === r.tag))), ...rules];
    said.push(`Dates must be between ${from} and ${to}.`);
  }
  if (/\bnot (?:after|later than) today\b|\bno future dates\b/.test(t) && dateTags.length) {
    for (const d of dateTags)
      if (!s.rules.some((r) => r.tag === d.name && r.kind === 'not_after_today')) s.rules.push({ tag: d.name, kind: 'not_after_today' });
    said.push('Dates cannot be after today.');
  }
  // ---- "<tag> is N digits" ----
  for (const m of t.matchAll(/\b([a-z][a-z ]{1,38}?)\s+(?:is|are|has|have)\s+(\d{1,2})\s+digits?\b/g)) {
    const tag = s.tags.find((x) => x.name.toLowerCase() === (m[1] ?? '').trim());
    const n = Number(m[2]);
    if (!tag || n < 1 || n > 20) continue;
    s.rules = [
      ...s.rules.filter((r) => !(r.tag === tag.name && r.kind === 'matches')),
      { tag: tag.name, kind: 'matches', parts: [{ part: 'digits', min: n, max: n }] },
    ];
    said.push(`${tag.name} looks like ${n} digits.`);
  }
  // ---- start by itself ----
  if (/\b(?:don'?t|do not|never)\s+start\b|\bstart (?:it )?by hand\b|\bmanually\b/.test(t)) {
    s.auto_start = false;
    said.push('Files wait for someone to start them.');
  } else if (/\b(?:start|run|process)\w*\s+(?:by itself|automatically|on (?:its|their) own|as soon as)/.test(t)) {
    s = { ...s, auto_start: true };
    said.push('Start by itself when files arrive.');
  }
  return { settings: s, said };
}
