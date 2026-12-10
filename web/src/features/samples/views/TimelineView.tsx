import type { ReactNode } from 'react';
import { TimelineScrub } from '../../../motion/index.ts';
import type { TimelineBlock } from '../types.ts';
import { SourceChip, SureChip } from './parts.tsx';
import styles from '../Sample.module.css';

export function TimelineView({ b }: { b: TimelineBlock }): ReactNode {
  const label = b.heading ?? 'Timeline';
  return (
    <div className={styles.stack}>
      <TimelineScrub
        label={`${label}. ${b.items.map((i) => `${i.year}: ${i.label}`).join('. ')}`}
        events={b.items.map((it, i) => ({ id: String(i), label: it.label, year: it.year }))}
      />
      <ol className={styles.events}>
        {b.items.map((it, i) => (
          <li key={i}>
            <b className={styles.year}>{it.year}</b>
            <span className={styles.stack}>
              <span className={styles.title}>{it.label}</span>
              <span className={styles.small}>{it.detail}</span>
              <span className={styles.chips}>
                {it.sure ? <SureChip sure={it.sure} /> : null}
                {it.source ? <SourceChip>{it.source}</SourceChip> : null}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {b.gaps?.length ? (
        <ul className={styles.gaps} aria-label="Gaps with no record">
          {b.gaps.map((g) => (
            <li key={g.from}>
              <p className={styles.title}>
                {g.from} to {g.to}: nothing on record
              </p>
              <p className={styles.small}>{g.hint}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
