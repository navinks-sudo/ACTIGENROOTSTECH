import type { FileOut } from '../../../../../shared/contract/library.ts';

export interface Tool {
  label: string;
  to: string;
}

/** The working tools for one file, the most likely first. Each opens a page that works on this file. */
export function toolsFor(f: Pick<FileOut, 'id' | 'kind'>): Tool[] {
  const at = (p: string): string => `/studio/files/${f.id}${p}`;
  if (f.kind === 'tape') return [{ label: 'Listen and type', to: `/studio/audio/${f.id}` }];
  if (f.kind === 'film') return [{ label: 'Watch', to: `/studio/video/${f.id}` }];
  const repair = { label: 'Repair', to: at('/edit') };
  const read = { label: 'Read', to: at('/read') };
  const rest = [
    { label: 'Checks', to: at('/checks') },
    { label: 'Before and after', to: at('/restoration') },
    { label: 'Measure', to: at('/measurements') },
  ];
  return f.kind === 'photo' ? [repair, read, ...rest] : [read, repair, ...rest];
}

/** The page that shows one file and what has been found about it. */
export const fileHome = (f: Pick<FileOut, 'id' | 'kind'>): string =>
  f.kind === 'tape' ? `/studio/audio/${f.id}` : f.kind === 'film' ? `/studio/video/${f.id}` : `/studio/files/${f.id}/read`;

/** A family account opens tools and files in its own app; an organisation or an archive in the Studio. */
export const familyHome = (f: Pick<FileOut, 'id'>): string => `/app/files/${f.id}`;
export const toolHref = (family: boolean, n: number, fileId?: string): string =>
  `${family ? '/app/tools' : '/studio/tools'}/${n}${fileId ? `?file=${fileId}` : ''}`;
