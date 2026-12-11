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
