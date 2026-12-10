import type { ReactNode } from 'react';
import { Chip } from '../../../ui/Chip.tsx';
import styles from './catalogue.module.css';

export const TAG_TONE = { Ready: 'ok', Preview: 'amber', Later: 'neutral' } as const;

/** The three words the board uses for how finished a feature is, and what each means. */
export function Legend(): ReactNode {
  return (
    <ul className={styles.legend} aria-label="What the state words mean">
      <li>
        <Chip tone="ok">Ready</Chip> works on your own files
      </li>
      <li>
        <Chip tone="amber">Preview</Chip> part works, or the result is a sample
      </li>
      <li>
        <Chip>Later</Chip> planned and drawn so we agree it, not built
      </li>
    </ul>
  );
}
