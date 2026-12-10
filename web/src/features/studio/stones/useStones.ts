import { library, type FileOut } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';

export type StoneState = 'not-read' | 'needs-check' | 'checked';
export interface Stone {
  file: FileOut;
  state: StoneState;
  /** What a person typed or checked on page 1, line by line. */
  text: string;
}
export const STONE_WORD: Record<StoneState, string> = { 'not-read': 'Not read', 'needs-check': 'Needs check', checked: 'Checked' };

/** The photographs of one project, each with the state of the words typed for it. Reads at most 60 so the page opens fast. */
export async function loadStones(project: string): Promise<{ stones: Stone[]; total: number }> {
  const list = await call(library.files, { collection: project, kind: 'photo', limit: 60, offset: 0 });
  const stones = await Promise.all(
    list.files.map(async (file): Promise<Stone> => {
      const row = (await call(library.file, {}, { id: file.id })).pages.find((p) => p.page === 1);
      const text = row?.text.trim() ?? '';
      return { file, text, state: !text ? 'not-read' : row?.state === 'checked' ? 'checked' : 'needs-check' };
    }),
  );
  return { stones, total: list.total };
}
