// The plain logic behind the Person screen: no React, so it can be tested on its own. Everything here works from what the server sent;
// nothing is made up. Names the server hid (a person who may be alive) stay hidden: this only arranges what it was given.
import type { z } from 'zod';
import type { FileOut } from '../../../../shared/contract/library.ts';
import type { EventOut, LinkOut, PersonOut } from '../../../../shared/contract/people.ts';
import type { TreeLink, TreeNode } from '../../motion/TreeDraw.tsx';

export type Ev = z.infer<typeof EventOut>;
export type Link = z.infer<typeof LinkOut>;

export const KIND_WORD: Record<FileOut['kind'], string> = {
  paper: 'Paper',
  text: 'Paper',
  photo: 'Photo',
  tape: 'Recording',
  film: 'Film',
};
/** Papers, photos, recordings and films, in the order the stats row shows them. */
export const STAT_KINDS = [
  { id: 'papers', word: 'Papers', kinds: ['paper', 'text'] },
  { id: 'photos', word: 'Photos', kinds: ['photo'] },
  { id: 'recordings', word: 'Recordings', kinds: ['tape'] },
  { id: 'films', word: 'Films', kinds: ['film'] },
] as const;

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;
export const yearOf = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
/** "1868 to 1941", "born 1958", or nothing. A hidden person has no dates (the server already took them out). */
export function lifespan(p: Pick<PersonOut, 'born' | 'died' | 'masked'>): string {
  if (p.masked) return '';
  if (p.born && p.died) return `${p.born} to ${p.died}`;
  if (p.born) return `Born ${p.born}`;
  if (p.died) return `Died ${p.died}`;
  return '';
}

/** The files this person's events point at, once each, with the full file record (kind, picture, living flag). Empty when this role cannot list files. */
export function linkedFiles(names: readonly { id: string; name: string }[], all: readonly FileOut[] | null): FileOut[] {
  const byId = new Map((all ?? []).map((f) => [f.id, f]));
  return names.flatMap((n) => byId.get(n.id) ?? []);
}
export const statCounts = (files: readonly FileOut[]): { id: string; word: string; n: number }[] =>
  STAT_KINDS.map((s) => ({ id: s.id, word: s.word, n: files.filter((f) => s.kinds.some((k) => k === f.kind)).length }));
/** The first photo linked to the person: their picture at the top of the page. */
export const portraitOf = (files: readonly FileOut[]): FileOut | null =>
  files.find((f) => f.kind === 'photo' && f.mime.startsWith('image/')) ?? null;
export const recordingsOf = (files: readonly FileOut[]): FileOut[] => files.filter((f) => f.kind === 'tape' && f.mime.startsWith('audio/'));

export interface LifeItem extends Ev {
  /** The file the event came from, or null for an event someone typed in. */
  source: { id: string; name: string; kind: FileOut['kind'] | null } | null;
}
/** Events in date order, each with where it came from. An event whose file this role cannot list still shows the file's name. */
export function lifeItems(
  events: readonly Ev[],
  names: readonly { id: string; name: string }[],
  all: readonly FileOut[] | null,
): LifeItem[] {
  const kinds = new Map((all ?? []).map((f) => [f.id, f.kind]));
  const nameOf = new Map(names.map((n) => [n.id, n.name]));
  return [...events]
    .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title))
    .map((e) => ({
      ...e,
      source: e.fileId ? { id: e.fileId, name: nameOf.get(e.fileId) ?? 'A file', kind: kinds.get(e.fileId) ?? null } : null,
    }));
}

export interface PlaceStop {
  place: string;
  from: number;
  to: number;
  count: number;
}
/** The places in the order of the first date each was mentioned. The same place twice is one stop. */
export function placeStops(events: readonly Ev[]): PlaceStop[] {
  const stops: PlaceStop[] = [];
  for (const e of [...events].sort((a, b) => a.year - b.year)) {
    const place = e.place.trim();
    if (!place) continue;
    const at = stops.find((s) => s.place.toLowerCase() === place.toLowerCase());
    if (at) {
      at.to = Math.max(at.to, e.year);
      at.count += 1;
    } else stops.push({ place, from: e.year, to: e.year, count: 1 });
  }
  return stops;
}

export interface Disagreement {
  what: 'born' | 'died';
  text: string;
}
/** Where the person's own details and their events say different years for the same thing. A real check on real data, nothing more. */
export function disagreements(p: Pick<PersonOut, 'born' | 'died' | 'masked'>, events: readonly Ev[]): Disagreement[] {
  if (p.masked) return [];
  const out: Disagreement[] = [];
  for (const [what, field, word] of [
    ['born', p.born, 'Born'],
    ['died', p.died, 'Died'],
  ] as const) {
    const years = [...new Set(events.filter((e) => e.title.toLowerCase().startsWith(word.toLowerCase())).map((e) => e.year))];
    const own = yearOf(field);
    const other = years.filter((y) => y !== own);
    // Nothing to say when the details have a year and every event agrees, or when there is one year and nothing to compare it with.
    if (own === null ? years.length < 2 : other.length === 0) continue;
    out.push({
      what,
      text:
        own !== null
          ? `The details say ${what} ${own}, but ${other.length === 1 ? 'an event says' : 'events say'} ${what} ${other.join(' and ')}.`
          : `Events say ${what} ${years.join(' and ')}.`,
    });
  }
  return out;
}

export type Relation = 'Parent' | 'Partner' | 'Child' | 'Brother or sister';
export interface Relative {
  person: PersonOut;
  relation: Relation;
  /** The link to remove it, when there is one (a brother or sister has none: it comes from a shared parent). */
  linkId: string | null;
  suggested: boolean;
}
/** The people around one person from the whole tree: parents, partners, children, and brothers and sisters (people who share a parent). */
export function relativesOf(id: string, people: readonly PersonOut[], links: readonly Link[]): Relative[] {
  const by = new Map(people.map((p) => [p.id, p]));
  const out: Relative[] = [];
  const add = (pid: string, relation: Relation, l: Link | null): void => {
    const person = by.get(pid);
    if (person && !out.some((r) => r.person.id === pid && r.relation === relation))
      out.push({ person, relation, linkId: l?.id ?? null, suggested: l?.state === 'suggested' });
  };
  const parents = links.filter((l) => l.kind === 'parent' && l.toId === id);
  for (const l of parents) add(l.fromId, 'Parent', l);
  for (const l of links.filter((x) => x.kind === 'partner' && (x.fromId === id || x.toId === id)))
    add(l.fromId === id ? l.toId : l.fromId, 'Partner', l);
  for (const l of links.filter((x) => x.kind === 'parent' && x.fromId === id)) add(l.toId, 'Child', l);
  for (const pl of parents)
    for (const l of links.filter((x) => x.kind === 'parent' && x.fromId === pl.fromId && x.toId !== id))
      add(l.toId, 'Brother or sister', null);
  return out;
}

const ROW_CAP = 3;
/** A small tree for the person: grandparents, parents, the person with partners, then children. Each row is cut to a few names so it stays readable; `more` counts the rest. */
export function smallTree(
  focus: string,
  people: readonly PersonOut[],
  links: readonly Link[],
): { nodes: TreeNode[]; links: TreeLink[]; more: number } {
  const by = new Map(people.map((p) => [p.id, p]));
  const parentsOf = (id: string): string[] => links.filter((l) => l.kind === 'parent' && l.toId === id).map((l) => l.fromId);
  const childrenOf = (id: string): string[] => links.filter((l) => l.kind === 'parent' && l.fromId === id).map((l) => l.toId);
  const partnersOf = (id: string): string[] =>
    links.filter((l) => l.kind === 'partner' && (l.fromId === id || l.toId === id)).map((l) => (l.fromId === id ? l.toId : l.fromId));
  const uniq = (a: string[]): string[] => [...new Set(a)].filter((x) => by.has(x));
  const parents = uniq(parentsOf(focus));
  const rows: string[][] = [uniq(parents.flatMap(parentsOf)), parents, [focus, ...uniq(partnersOf(focus))], uniq(childrenOf(focus))].filter(
    (r) => r.length > 0,
  );
  let more = 0;
  const shown = rows.map((r) => {
    more += Math.max(0, r.length - ROW_CAP);
    // The person themselves always stays in their row.
    return r.includes(focus) ? [focus, ...r.filter((x) => x !== focus).slice(0, ROW_CAP - 1)] : r.slice(0, ROW_CAP);
  });
  const ids = new Set(shown.flat());
  const nodes: TreeNode[] = shown.flatMap((r, ri) =>
    r.map((id, i) => ({
      id,
      label: firstName(by.get(id)?.name ?? ''),
      x: ((i + 1) / (r.length + 1)) * 100,
      y: shown.length === 1 ? 50 : 8 + (ri / (shown.length - 1)) * 84,
    })),
  );
  const out: TreeLink[] = [];
  for (const l of links) {
    if (!ids.has(l.fromId) || !ids.has(l.toId)) continue;
    // A parent line runs from the parent down to the child; a partner line joins two people in one row.
    out.push({ from: l.fromId, to: l.toId });
  }
  return { nodes, links: out, more };
}

/** The ticked records as a short sentence for the toast and the note. */
export const countWord = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
