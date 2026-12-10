// Pure parts of the "Add to your tree" screens: reading a list (CSV) into typed people and links, and the person's choices before saving.
import type { ConfirmIn, Job } from '../../../../shared/contract/family.ts';
import { normName } from '../../../../shared/names.ts';

/** Splits CSV text into rows of cells. Quotes may hold commas, new lines and doubled quotes. */
export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? '';
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === ';') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export interface ListPerson {
  ref: string;
  name: string;
  born: string;
  died: string;
}
export interface ListLink {
  from: string;
  to: string;
  kind: 'parent' | 'partner';
}
export interface ParsedList {
  persons: ListPerson[];
  relationships: ListLink[];
  /** Plain sentences about rows that could not be used. Nothing is guessed. */
  problems: string[];
}
type Column = 'name' | 'born' | 'died' | 'father' | 'mother' | 'partner';

/**
 * A list of people with the columns name, born, died, father, mother, partner (in any order; only name is needed).
 * Father, mother and partner name another row of the same list, by the same name. A name that is not in the list is reported, not added.
 */
export function parseList(text: string): ParsedList {
  const [head, ...body] = csvRows(text.replace(/^\uFEFF/, ''));
  const problems: string[] = [];
  if (!head) return { persons: [], relationships: [], problems: ['The list is empty.'] };
  const col = new Map(head.map((h, i) => [h.toLowerCase().trim(), i]));
  if (!col.has('name'))
    return { persons: [], relationships: [], problems: ['The first row must name the columns, and one of them must be "name".'] };
  const cell = (r: string[], c: Column): string => {
    const i = col.get(c);
    return i === undefined ? '' : (r[i] ?? '').slice(0, 120);
  };
  const persons: ListPerson[] = [];
  const byName = new Map<string, string>();
  body.forEach((r, n) => {
    const name = cell(r, 'name');
    if (!name) return problems.push(`Row ${n + 2} has no name, so it was left out.`);
    const key = normName(name);
    if (byName.has(key)) return problems.push(`Row ${n + 2}: ${name} is in the list twice. The first one is used.`);
    const ref = `r${n + 2}`;
    byName.set(key, ref);
    persons.push({ ref, name, born: cell(r, 'born').slice(0, 40), died: cell(r, 'died').slice(0, 40) });
  });
  const relationships: ListLink[] = [];
  body.forEach((r, n) => {
    const me = byName.get(normName(cell(r, 'name')));
    if (!me || persons.find((p) => p.ref === me)?.ref !== `r${n + 2}`) return;
    for (const c of ['father', 'mother', 'partner'] as const) {
      const other = cell(r, c);
      if (!other) continue;
      const ref = byName.get(normName(other));
      if (!ref) {
        problems.push(`Row ${n + 2}: the ${c} "${other}" is not in the list, so that link was left out. Add them as a row of their own.`);
        continue;
      }
      if (ref === me) continue;
      const link: ListLink = c === 'partner' ? { from: me, to: ref, kind: 'partner' } : { from: ref, to: me, kind: 'parent' };
      const twice = relationships.some(
        (l) =>
          l.kind === link.kind &&
          ((l.from === link.from && l.to === link.to) || (link.kind === 'partner' && l.from === link.to && l.to === link.from)),
      );
      if (!twice) relationships.push(link);
    }
  });
  if (persons.length > 500) problems.push('Only the first 500 people are used. Split the list to add more.');
  return { persons: persons.slice(0, 500), relationships, problems };
}

export type PersonChoice = 'new' | 'same' | 'reject' | '';
export interface Choices {
  persons: Record<string, { choice: PersonChoice; personId: string; name: string; born: string; died: string }>;
  links: Record<string, boolean>;
  events: Record<string, boolean>;
}
/** Where a person starts: accepted as new when nobody in the tree looks like them, otherwise undecided so the person is asked which one. */
export function startChoices(job: Job): Choices {
  return {
    persons: Object.fromEntries(
      job.persons.map((p) => {
        const chosenSpeaker = p.matches.length === 1 && p.matches[0]?.score === 1;
        return [
          p.ref,
          {
            choice: chosenSpeaker ? 'same' : p.matches.length ? '' : 'new',
            personId: chosenSpeaker ? (p.matches[0]?.personId ?? '') : '',
            name: p.name,
            born: p.born,
            died: p.died,
          },
        ];
      }),
    ),
    // a link said with "might" or "maybe" is not ticked until the person ticks it
    links: Object.fromEntries(job.links.map((l) => [l.ref, !l.uncertain])),
    events: Object.fromEntries(job.events.map((e) => [e.ref, true])),
  };
}
/** What still needs an answer before saving, in plain words. Empty when it can be saved. */
export function stillToDo(job: Job, c: Choices): string[] {
  const out: string[] = [];
  for (const p of job.persons) {
    const x = c.persons[p.ref];
    if (!x || x.choice === '') out.push(`Say whether ${p.name || 'the speaker'} is someone already in your tree, or someone new.`);
    else if (x.choice === 'same' && !x.personId) out.push(`Choose who ${p.name || 'the speaker'} is.`);
    else if (x.choice === 'new' && !x.name.trim())
      out.push(p.ref === 'me' ? 'Say who is speaking: type their name or choose them.' : 'A person needs a name.');
  }
  return out;
}
/** The answer sent to the server: only what the person decided. Corrections are sent only when something changed. */
export function toConfirm(job: Job, c: Choices): ConfirmIn {
  return {
    persons: job.persons.map((p) => {
      const x = c.persons[p.ref];
      const action = x?.choice === 'same' || x?.choice === 'new' ? x.choice : 'reject';
      return {
        ref: p.ref,
        action,
        ...(action === 'same' && x?.personId ? { personId: x.personId } : {}),
        ...(x && x.name.trim() && x.name !== p.name ? { name: x.name.trim() } : {}),
        ...(x && x.born !== p.born ? { born: x.born } : {}),
        ...(x && x.died !== p.died ? { died: x.died } : {}),
      };
    }),
    links: job.links.map((l) => ({ ref: l.ref, accept: c.links[l.ref] === true })),
    events: job.events.map((e) => ({ ref: e.ref, accept: c.events[e.ref] === true })),
  };
}
/** "at 0:41 to 0:55" for a stretch of a recording. */
export const clip = (from: number | null, to: number | null): string => {
  const t = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  return from === null ? '' : to === null ? `at ${t(from)}` : `at ${t(from)} to ${t(to)}`;
};
