import type { ReactNode } from 'react';
import { PAGE_STATE_WORDS, WORKING_STATES, type PageState } from '../../../../../shared/contract/studio.ts';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import styles from './batches.module.css';

const TONE: Record<PageState, ChipTone> = {
  uploaded: 'neutral',
  checking: 'teal',
  splitting: 'teal',
  evaluating: 'teal',
  restoring: 'teal',
  reading: 'teal',
  extracting: 'teal',
  validating: 'teal',
  needs_review: 'amber',
  ready: 'teal',
  approved: 'ok',
  exported: 'ok',
  failed: 'red',
  rejected: 'red',
  cancelled: 'neutral',
};
export const isWorking = (s: PageState): boolean => WORKING_STATES.includes(s);

/** Where one page stands, in plain words. A page being worked on has a small pulsing dot (still when motion is reduced). */
export function PageChip({ state }: { state: PageState }): ReactNode {
  return (
    <Chip tone={TONE[state]}>
      {isWorking(state) && state !== 'uploaded' ? <span className={styles.pulse} aria-hidden="true" /> : null}
      {PAGE_STATE_WORDS[state]}
    </Chip>
  );
}
