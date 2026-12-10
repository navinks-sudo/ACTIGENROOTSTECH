// Which sample pictures a result draws, so its credit lines can be listed.
import type { Block, PicId, SampleData } from './types.ts';

function ofBlock(b: Block): PicId[] {
  switch (b.kind) {
    case 'text':
    case 'table':
    case 'report':
    case 'suggestions':
      return [
        ...(b.picture ? [b.picture] : []),
        ...(b.kind === 'suggestions' ? b.items.flatMap((i) => (i.picture ? [i.picture] : [])) : []),
      ];
    case 'beforeAfter':
      return [b.before, ...(typeof b.after === 'string' ? [b.after] : [])];
    case 'faces':
      return [b.picture, ...(b.also ?? [])];
    case 'scenes':
      return [...b.frames];
    case 'sideBySide':
      return [...(b.left.picture ? [b.left.picture] : []), ...(b.right.picture ? [b.right.picture] : [])];
    default:
      return [];
  }
}

/** Every picture a sample draws, once each, in order of first use. */
export function usedPictures(s: SampleData): PicId[] {
  return [...new Set(s.blocks.flatMap(ofBlock))];
}
