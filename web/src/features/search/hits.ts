import type { z } from 'zod';
import type { SearchOut } from '../../../../shared/contract/people.ts';
import type { IconName } from '../../ui/Icon.tsx';

export type HitKind = 'person' | 'file' | 'page' | 'event';
export interface Hit {
  key: string;
  kind: HitKind;
  title: string;
  /** Where the words were found, in plain words. */
  why: string;
  /** Where opening the result goes. */
  to: string;
  icon: IconName;
  /** The id of a photo file, when the result is a photo (it has a picture of its own). */
  photoId: string | null;
}
export const KIND_WORD: Record<HitKind, string> = { person: 'Person', file: 'File', page: 'Page', event: 'Event' };
export const KIND_PLURAL: Record<HitKind, string> = { person: 'People', file: 'Files', page: 'Pages', event: 'Events' };
const FILE_ICON: Record<string, IconName> = { paper: 'file', text: 'file', photo: 'image', tape: 'mic', film: 'video' };
const FILE_WORD: Record<string, string> = { paper: 'a paper', text: 'a text', photo: 'a photo', tape: 'a recording', film: 'a film' };

/** The four lists the server sends, as one list of results. Nothing is added: every result is something the server found. */
export function toHits(r: z.infer<typeof SearchOut>): Hit[] {
  return [
    ...r.people.map<Hit>((p) => ({
      key: `p-${p.id}`,
      kind: 'person',
      title: p.name,
      why:
        p.why === 'name'
          ? `Matches the name${p.born ? `, born ${p.born}` : ''}`
          : `Matches another spelling${p.born ? `, born ${p.born}` : ''}`,
      to: `/app/people/${p.id}`,
      icon: 'user',
      photoId: null,
    })),
    ...r.files.map<Hit>((f) => ({
      key: `f-${f.id}`,
      kind: 'file',
      title: f.name,
      why: `Matches the name or note of ${FILE_WORD[f.kind] ?? 'a file'}`,
      to: `/app/files/${f.id}`,
      icon: FILE_ICON[f.kind] ?? 'file',
      photoId: f.kind === 'photo' ? f.id : null,
    })),
    ...r.pages.map<Hit>((p) => ({
      key: `g-${p.fileId}-${p.page}`,
      kind: 'page',
      title: `${p.fileName}, page ${p.page}`,
      why: p.snippet,
      to: `/app/files/${p.fileId}`,
      icon: 'file',
      photoId: null,
    })),
    ...r.events.map<Hit>((e) => ({
      key: `e-${e.id}`,
      kind: 'event',
      title: `${e.year}: ${e.title}`,
      why: `Event in the life of ${e.personName}`,
      to: `/app/people/${e.personId}`,
      icon: 'clock',
      photoId: null,
    })),
  ];
}

/** Several lists of results joined into one, without the same result twice. */
export function joinHits(lists: readonly Hit[][]): Hit[] {
  const seen = new Set<string>();
  return lists.flat().filter((h) => (seen.has(h.key) ? false : (seen.add(h.key), true)));
}

const SMALL = new Set(
  'a an and are as at be by did do does for from how i in is it me my of on or the to was were what when where which who why with about know show tell find'.split(
    ' ',
  ),
);
/** The words of a question that are worth looking for: not the small words, longest first, at most three. This matches letters, not meaning. */
export function keywords(question: string): string[] {
  const words = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .map((w) => w.replace(/^'+|'+$/g, '').replace(/'s$/, ''))
    .filter((w) => w.length >= 2 && !SMALL.has(w));
  return [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3);
}
