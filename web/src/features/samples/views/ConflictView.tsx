import type { ReactNode } from 'react';
import type { ConflictBlock } from '../types.ts';
import styles from '../Sample.module.css';

export function ConflictView({ b }: { b: ConflictBlock }): ReactNode {
  const distinct = new Set(b.rows.map((r) => r.value)).size;
  return (
    <div className={styles.stack}>
      <p className={styles.title}>
        {b.question}{' '}
        <span className={styles.small}>
          {distinct > 1 ? `${b.rows.length} sources, ${distinct} different answers` : `${b.rows.length} sources agree`}
        </span>
      </p>
      <div className={styles.scroll} role="region" aria-label={b.question} tabIndex={0}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">What it says</th>
              <th scope="col">Gives</th>
              <th scope="col">Weight</th>
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r) => (
              <tr key={r.source} data-weight={r.weight}>
                <td>{r.source}</td>
                <td>{r.says}</td>
                <td>{r.value}</td>
                <td>{r.weight === 'stronger' ? 'Stronger evidence' : r.weight === 'weaker' ? 'Weaker evidence' : 'Not weighed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.verdict}>
        <p className={styles.small}>Suggested reading · you decide</p>
        <p className={styles.title}>
          Most likely: {b.assessment.lean} <span className={styles.small}>({b.assessment.how})</span>
        </p>
        <p>{b.assessment.why}</p>
      </div>
      {b.choices?.length ? (
        <div>
          <p className={styles.small}>In a real result you could choose:</p>
          <ul className={styles.plain}>
            {b.choices.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
