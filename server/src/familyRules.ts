// The written rules that turn a reading result, a typed list or spoken words into suggested people, links and events.
// Only what is stated is suggested: a link nobody wrote or said is not made, and nothing is guessed (a missing surname stays missing).
import type { RecordIn, Seen, Segment, SuggestedEvent, SuggestedLink, SuggestedPerson } from '../../shared/contract/family.ts';
import { normName } from '../../shared/names.ts';

export interface Understood {
  persons: Omit<SuggestedPerson, 'matches'>[];
  links: SuggestedLink[];
  events: SuggestedEvent[];
  unclear: string[];
  needsSpeaker: boolean;
}
export const SPEAKER = 'me';
const yearOf = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
const key = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_|_$/g, '');

// Field names a reading result may use for each part. The first one found wins.
const PARTS: Record<string, readonly string[]> = {
  child: ['child', 'name_of_child', 'baptised', 'infant', 'child_name'],
  father: ['father', 'father_name', 'name_of_father'],
  mother: ['mother', 'mother_name', 'name_of_mother'],
  groom: ['groom', 'husband', 'bridegroom'],
  bride: ['bride', 'wife'],
  deceased: ['deceased', 'name_of_deceased', 'deceased_name'],
  person: ['name', 'person', 'full_name'],
};
const DATE = ['date', 'event_date', 'baptism_date', 'birth_date', 'marriage_date', 'death_date', 'burial_date'];
const PLACE = ['place', 'parish', 'church', 'event_place'];
const TITLE: Record<string, string> = { baptism: 'Baptised', birth: 'Born', marriage: 'Married', death: 'Died', burial: 'Buried' };

/** People, the links the record states, and its event, from one reading result in Module 1's shape. */
export function fromRecord(rec: RecordIn, fileName: string): Understood {
  const fields = rec.fields.filter((f) => f.value.trim());
  const pick = (names: readonly string[]): RecordIn['fields'][number] | undefined =>
    names.map((n) => fields.find((f) => key(f.name) === n)).find(Boolean);
  const seen = (f: RecordIn['fields'][number] | undefined): Seen => ({
    fileId: rec.source.file_id,
    fileName,
    page: rec.source.page,
    box: f?.box ?? null,
    fromMs: null,
    toMs: null,
    quote: f ? `${f.name}: ${f.as_written ?? f.value}` : '',
  });
  const type = key(rec.doc_type);
  const date = pick(DATE);
  const place = pick(PLACE);
  const persons: Understood['persons'] = [];
  for (const [part, names] of Object.entries(PARTS)) {
    const f = pick(names);
    if (!f) continue;
    const isMain = part === 'child' || part === 'deceased' || part === 'person';
    persons.push({
      ref: part,
      name: f.value.trim(),
      born: isMain && type === 'birth' && date ? date.value : '',
      died: isMain && (type === 'death' || type === 'burial') && date ? date.value : '',
      part,
      seen: seen(f),
    });
  }
  const has = (ref: string): boolean => persons.some((p) => p.ref === ref);
  const links: SuggestedLink[] = [];
  for (const parent of ['father', 'mother'])
    if (has(parent) && has('child'))
      links.push({
        ref: `${parent}-child`,
        from: parent,
        to: 'child',
        kind: 'parent',
        uncertain: false,
        seen: seen(pick(PARTS[parent] ?? [])),
      });
  if (has('groom') && has('bride'))
    links.push({ ref: 'groom-bride', from: 'groom', to: 'bride', kind: 'partner', uncertain: false, seen: seen(pick(PARTS.groom ?? [])) });
  const events: SuggestedEvent[] = [];
  const year = date ? yearOf(date.value) : null;
  if (year !== null) {
    const who = type === 'marriage' ? ['groom', 'bride'] : [['child', 'deceased', 'person'].find(has) ?? ''];
    for (const p of who.filter(has))
      events.push({
        ref: `event-${p}`,
        person: p,
        title: TITLE[type] ?? rec.doc_type.trim(),
        year,
        date: date?.value ?? '',
        place: place?.value.trim() ?? '',
        seen: seen(date),
      });
  }
  const used = new Set([...Object.values(PARTS).flat(), ...DATE, ...PLACE]);
  const unclear = fields
    .filter((f) => !used.has(key(f.name)))
    .map((f) => `${f.name}: ${f.value} (not used: the rules do not know this field)`);
  return { persons, links, events, unclear, needsSpeaker: false };
}

const NAME = String.raw`((?:[A-Z][A-Za-z'\u2019-]+)(?:\s+[A-Z][A-Za-z'\u2019-]+){0,3})`;
const VERB = String.raw`(?:was|is|was called|is called|was named|is named)`;
// Who the relative is to the subject: "parent" means the relative is the subject's parent.
const RELATION: Record<string, { kind: 'parent' | 'partner'; relativeIs: 'parent' | 'child' | 'partner' }> = {
  mother: { kind: 'parent', relativeIs: 'parent' },
  mum: { kind: 'parent', relativeIs: 'parent' },
  mom: { kind: 'parent', relativeIs: 'parent' },
  father: { kind: 'parent', relativeIs: 'parent' },
  dad: { kind: 'parent', relativeIs: 'parent' },
  son: { kind: 'parent', relativeIs: 'child' },
  daughter: { kind: 'parent', relativeIs: 'child' },
  husband: { kind: 'partner', relativeIs: 'partner' },
  wife: { kind: 'partner', relativeIs: 'partner' },
};
const REL = Object.keys(RELATION).join('|');
const SENTENCE = new RegExp(
  String.raw`^(?:[Ss]he |[Hh]e |[Ii]t )?(?:\S+\s+){0,4}?(?:([Mm]y|[Hh]er|[Hh]is)|${NAME}'s) (${REL}) ${VERB} ${NAME}`,
);
const UNSURE = /\b(might|maybe|perhaps|possibly|probably|not sure|i think|could have)\b/i;
const OTHER_KIN = /\b(brother|sister|cousin|aunt|uncle|grandmother|grandfather|grandma|grandpa)\b/i;

const clock = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const clipCite = (s: Seen): string => (s.fromMs !== null && s.toMs !== null ? `at ${clock(s.fromMs)} to ${clock(s.toMs)}` : '');

/**
 * People and links from words someone said, sentence by sentence: "My mother was Ann Devlin. Her husband was John Devlin."
 * "My" is the speaker; "her" and "his" are the last person named. A sentence the rules cannot read goes to the unclear list for the person to type in.
 */
export function fromSpeech(segments: readonly Segment[], speakerName: string | null): Understood {
  const persons: Understood['persons'] = [];
  const links: SuggestedLink[] = [];
  const unclear: string[] = [];
  let needsSpeaker = false;
  let last: string | null = null;
  const refFor = (name: string, seen: Seen): string => {
    const n = normName(name);
    const had = persons.find((p) => p.ref !== SPEAKER && normName(p.name) === n);
    if (had) return had.ref;
    const ref = `p${persons.filter((p) => p.ref !== SPEAKER).length + 1}`;
    persons.push({ ref, name, born: '', died: '', part: 'named', seen });
    return ref;
  };
  const speaker = (): string => {
    if (!persons.some((p) => p.ref === SPEAKER))
      persons.unshift({ ref: SPEAKER, name: speakerName ?? '', born: '', died: '', part: 'the speaker', seen: null });
    if (speakerName === null) needsSpeaker = true;
    return SPEAKER;
  };
  for (const seg of segments)
    for (const sentence of seg.text
      .split(/(?<=[.!?])\s+/)
      .map((x) => x.trim())
      .filter(Boolean)) {
      const seen: Seen = { fileId: null, fileName: '', page: null, box: null, fromMs: seg.from_ms, toMs: seg.to_ms, quote: sentence };
      const m = SENTENCE.exec(sentence);
      const rel = m ? RELATION[(m[3] ?? '').toLowerCase()] : undefined;
      const relative = m?.[4];
      if (!m || !rel || !relative) {
        unclear.push(
          OTHER_KIN.test(sentence)
            ? `"${sentence}" (brothers, sisters and other relatives are linked through parents: add the parents instead)`
            : `"${sentence}"`,
        );
        continue;
      }
      const pronoun = m[1]?.toLowerCase();
      const subject = pronoun === 'my' ? speaker() : pronoun ? last : m[2] ? refFor(m[2], seen) : null;
      if (!subject) {
        unclear.push(`"${sentence}" (it is not clear who "${m[1] ?? ''}" is)`);
        continue;
      }
      const other = refFor(relative, seen);
      const [from, to] = rel.relativeIs === 'parent' ? [other, subject] : [subject, other];
      if (!links.some((l) => l.from === from && l.to === to && l.kind === rel.kind))
        links.push({ ref: `l${links.length + 1}`, from, to, kind: rel.kind, uncertain: UNSURE.test(sentence), seen });
      last = other;
    }
  return { persons, links, events: [], unclear, needsSpeaker };
}
