import type { ReactNode } from 'react';
import type { SuggestionsBlock } from '../types.ts';
import { Figure, Picture, SourceChip, SureChip } from './parts.tsx';
import styles from '../Sample.module.css';

export function SuggestionsView({ b }: { b: SuggestionsBlock }): ReactNode {
  const list = (
    <div className={styles.stack}>
      <ul className={styles.cards} aria-label={b.heading ?? 'Suggestions'}>
        {b.items.map((s, i) => (
          <li key={i} className={styles.card}>
            {s.picture ? <Picture id={s.picture} className={styles.thumb} /> : null}
            <div className={styles.stack}>
              <p className={styles.title}>{s.title}</p>
              <p className={styles.small}>Why: {s.reason}</p>
              <span className={styles.chips}>
                {s.sure ? <SureChip sure={s.sure} /> : null}
                {s.source ? <SourceChip>{s.source}</SourceChip> : null}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.small}>A suggestion is never a fact until you say so.</p>
    </div>
  );
  return b.picture ? (
    <div className={styles.two}>
      <Figure id={b.picture} />
      {list}
    </div>
  ) : (
    list
  );
}
