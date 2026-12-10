import type { FileOut } from '../../../../shared/contract/library.ts';

/** The small real parts a screen can add under its tools. */
export type Extra = 'faces' | 'treehints' | 'places' | 'research';

export interface ToolBoardSpec {
  title: string;
  sub: string;
  /** The tool numbers this screen is about. A tool the person's role may not open is left out. */
  tools: readonly number[];
  /** Shows the person's own files of these kinds under the tools, so the screen has real content. */
  kinds?: readonly FileOut['kind'][];
  filesTitle?: string;
  extra?: Extra;
}

/** The Individual screens that are made of tools: one entry per canvas board. Each shows its tools with their honest state, and the person's real files where files are the subject. */
export const TOOL_BOARDS: Record<string, ToolBoardSpec> = {
  'S4-38': {
    title: 'Sort a shoebox',
    sub: 'Drop a mixed pile of scans. Sorting them by what they are needs a reading engine; adding them works now.',
    tools: [10],
    kinds: ['paper', 'photo', 'text'],
    filesTitle: 'Papers and photos in your space',
  },
  'S4-39': {
    title: 'Album pages and photo backs',
    sub: 'Cut an album page into single photos, and keep the writing on the back with its photo.',
    tools: [12, 13],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-54': {
    title: 'Faces in your photos and films',
    sub: 'Find the same person across photos and films. Always your choice, always with permission.',
    tools: [77, 91],
    extra: 'faces',
  },
  'S4-55': {
    title: 'Your family tree',
    sub: 'Everyone in one tree, with the record behind every link and hints for what to check next.',
    tools: [81, 80, 79],
    extra: 'treehints',
  },
  'S4-28': {
    title: 'Places',
    sub: 'Every place from your records. The map itself is not drawn yet.',
    tools: [58, 63, 70, 100],
    extra: 'places',
  },
  'S4-29': {
    title: 'Research board',
    sub: 'What to do next. Your own notes work now; finding conflicts and gaps needs a reading engine.',
    tools: [86, 88, 105, 104],
    extra: 'research',
  },
  'S4-30': {
    title: 'Make a story',
    sub: 'Pick a story. We draft it from your own files and show where every line came from, once the writing engine is connected.',
    tools: [107, 108, 117, 110, 116, 118, 119, 109],
  },
};
