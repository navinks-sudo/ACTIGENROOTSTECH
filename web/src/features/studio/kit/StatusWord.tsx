import type { ReactNode } from 'react';
import { Chip } from '../../../ui/Chip.tsx';

export type Word = 'Working' | 'Preview' | 'Not connected';
const TONE = { Working: 'ok', Preview: 'amber', 'Not connected': 'neutral' } as const;

/** The three honest words for a part of a page: Working (real data and actions), Preview (a real screen with sample or read-only content) and Not connected (it needs something that is not switched on). */
export function StatusWord({ word }: { word: Word }): ReactNode {
  return <Chip tone={TONE[word]}>{word}</Chip>;
}
