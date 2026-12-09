// Made-up numbers and names for the kit page. Nothing here is real; the page says so.
import type { PipelineStep, Row, TileWallProps, TreeLink, TreeNode } from '../../motion/index.ts';

export const MONTHS: readonly Row[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'].map((label, i) => ({
  label,
  value: [12, 18, 15, 27, 31, 26, 40, 46][i] ?? 0,
}));
export const TYPES: readonly Row[] = [
  { label: 'Letters', value: 34 },
  { label: 'Photos', value: 58 },
  { label: 'Films', value: 7 },
  { label: 'Tapes', value: 12 },
  { label: 'Registers', value: 21 },
];
export const PEAKS: readonly number[] = Array.from({ length: 64 }, (_v, i) => 0.15 + 0.8 * Math.abs(Math.sin(i / 5) * Math.cos(i / 11)));
export const EVENTS = [
  { id: 'a', label: 'Born in Cork', year: 1921 },
  { id: 'b', label: 'Emigrates', year: 1946 },
  { id: 'c', label: 'Marries', year: 1951 },
  { id: 'd', label: 'First child', year: 1953 },
  { id: 'e', label: 'Moves house', year: 1968 },
] as const;
export const TREE_NODES: readonly TreeNode[] = [
  { id: 'g1', label: 'Margaret Walsh', x: 25, y: 12 },
  { id: 'g2', label: 'Tomas Walsh', x: 75, y: 12 },
  { id: 'p1', label: 'Liam Walsh', x: 30, y: 50 },
  { id: 'p2', label: 'Ruth Walsh', x: 70, y: 50 },
  { id: 'c1', label: 'Aoife', x: 18, y: 88 },
  { id: 'c2', label: 'Dara', x: 50, y: 88 },
  { id: 'c3', label: 'Niall', x: 82, y: 88 },
];
export const TREE_LINKS: readonly TreeLink[] = [
  { from: 'g1', to: 'p1' },
  { from: 'g2', to: 'p1' },
  { from: 'g1', to: 'p2' },
  { from: 'g2', to: 'p2' },
  { from: 'p1', to: 'c1' },
  { from: 'p1', to: 'c2' },
  { from: 'p2', to: 'c3' },
];
const PICS = ['wedding', 'picnic1946', 'sisters', 'home1946', 'mother', 'postcard', 'elder', 'donegal'];
export const FRAMES: readonly string[] = PICS.map((n) => `/landing/${n}.webp`);
export const TILES: TileWallProps['tiles'] = [
  ...PICS.map((n) => ({ id: n, label: `Sample photo ${n}`, src: `/landing/${n}.webp` })),
  { id: 'ph1', label: 'Walsh letters' },
  { id: 'ph2', label: 'Cork register' },
];
export const STEPS: readonly PipelineStep[] = [
  { id: 'r', label: 'Reading', state: 'done', detail: 'Sample: 12 pages' },
  { id: 'e', label: 'Restoring', state: 'running', detail: 'Sample: page 5 of 12' },
  { id: 'o', label: 'Organising', state: 'waiting' },
];
export const STEPS_OFF: readonly PipelineStep[] = [
  { id: 'r', label: 'Reading', state: 'notConnected', detail: 'Reading is not switched on in this build.' },
  { id: 'e', label: 'Restoring', state: 'notConnected', detail: 'Restoring is not switched on in this build.' },
  { id: 'o', label: 'Organising', state: 'skipped' },
];
export const STEPS_FAILED: readonly PipelineStep[] = [
  { id: 'r', label: 'Reading', state: 'done' },
  { id: 'e', label: 'Restoring', state: 'failed', detail: 'This file could not be opened.' },
  { id: 'o', label: 'Organising', state: 'waiting' },
];
