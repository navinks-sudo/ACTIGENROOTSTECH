import type { ReactNode } from 'react';
import type { TextBlock } from '../types.ts';
import { Figure, marked, SureChip, SourceChip } from './parts.tsx';
import styles from '../Sample.module.css';

export function TextView({ b }: { b: TextBlock }): ReactNode {
  const body = (
    <div className={styles.stack}>
      {b.summary ? <p className={styles.lead}>{b.summary}</p> : null}
      {b.lines?.length ? (
        <ol className={styles.lines} aria-label={b.heading ?? 'Reading'}>
          {b.lines.map((l, i) => (
            <li key={i}>
              <span>{marked(l.text, l.unsure?.[0])}</span>
              {l.unsure ? (
                <span className={styles.small}>
                  {' '}
                  Unsure about “{l.unsure[0]}”. Other possibilities: {l.unsure.slice(1).join(', ')}.
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {b.facts?.length ? (
        <dl className={styles.facts}>
          {b.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>
                <span>{f.value}</span>
                <span className={styles.chips}>
                  <SureChip sure={f.sure} />
                  {f.source ? <SourceChip>{f.source}</SourceChip> : null}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {b.notes?.length ? (
        <dl className={styles.facts}>
          {b.notes.map((n) => (
            <div key={n.term}>
              <dt>{n.term}</dt>
              <dd>{n.meaning}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
  return b.picture ? (
    <div className={styles.two}>
      <Figure id={b.picture} />
      {body}
    </div>
  ) : (
    body
  );
}
