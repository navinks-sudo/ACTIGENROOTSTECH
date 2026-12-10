import type { ReactNode } from 'react';
import { CountUp } from '../../../motion/CountUp.tsx';
import { SpotlightCard } from '../../../motion/SpotlightCard.tsx';
import styles from './layout.module.css';

export interface Stat {
  id: string;
  value: number;
  label: string;
  /** How the number is written (default: a whole number). */
  format?: (n: number) => string;
  /** A small picture under the label (a Sparkline, a ring). */
  art?: ReactNode;
}

/** A row of numbers that count up when they arrive. Every number comes from the records of the workspace. */
export function StatTiles({ items, label }: { items: readonly Stat[]; label: string }): ReactNode {
  return (
    <ul className={styles.stats} aria-label={label}>
      {items.map((s) => (
        <li key={s.id}>
          <SpotlightCard className={styles.card}>
            <div className={styles.tile}>
              <span className={styles.tileValue}>
                <CountUp value={s.value} {...(s.format ? { format: s.format } : {})} />
              </span>
              <span className={styles.tileLabel}>{s.label}</span>
              {s.art ? <span className={styles.tileArt}>{s.art}</span> : null}
            </div>
          </SpotlightCard>
        </li>
      ))}
    </ul>
  );
}
