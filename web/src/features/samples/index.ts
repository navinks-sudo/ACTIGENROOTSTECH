// The only file other features may import from. The tool page mounts <SampleResult no={n} /> under its Task card.
export { SampleResult, SAMPLE_NOTE } from './SampleResult.tsx';
export { CATEGORIES, SAMPLE_COUNT, sampleFor, type Category } from './records/index.ts';
export type { Block, BlockKind, SampleData } from './types.ts';
