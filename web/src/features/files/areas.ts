import type { FileOut } from '../../../../shared/contract/library.ts';
import type { View } from '../../ui/collection.ts';

export type AreaId = 'documents' | 'photos' | 'videos' | 'audio';
export interface ListArea {
  title: string;
  kinds: readonly FileOut['kind'][];
  one: string;
  many: string;
  add: string;
  none: string;
  /** The view a first-time visitor sees: pictures first for pictures, cards for the rest. */
  view: View;
}

export const listAreas: Record<AreaId, ListArea> = {
  documents: {
    title: 'Documents',
    kinds: ['paper', 'text'],
    one: 'document',
    many: 'documents',
    add: 'Add documents',
    none: 'No documents yet. Add a letter, a scan or a PDF.',
    view: 'grid',
  },
  photos: {
    title: 'Photos & albums',
    kinds: ['photo'],
    one: 'photo',
    many: 'photos',
    add: 'Add photos',
    none: 'No photos yet. Add the first one.',
    view: 'thumbs',
  },
  videos: {
    title: 'Videos',
    kinds: ['film'],
    one: 'film',
    many: 'films',
    add: 'Add films',
    none: 'No films yet. Add a home movie or a reel.',
    view: 'grid',
  },
  audio: {
    title: 'Audio',
    kinds: ['tape'],
    one: 'recording',
    many: 'recordings',
    add: 'Add recordings',
    none: 'No recordings yet. Add a tape or a voice.',
    view: 'grid',
  },
};

export const sizeText = (n: number): string =>
  n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
export const dateText = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
