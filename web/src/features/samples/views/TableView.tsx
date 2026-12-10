import type { ReactNode } from 'react';
import { VisuallyHidden } from '../../../ui/index.ts';
import type { TableBlock } from '../types.ts';
import { Figure } from './parts.tsx';
import styles from '../Sample.module.css';

export function TableView({ b }: { b: TableBlock }): ReactNode {
  const flagged = new Set((b.unsure ?? []).map(([r, c]) => `${r}:${c}`));
  const table = (
    <div className={styles.scroll} role="region" aria-label={b.heading ?? 'Table'} tabIndex={0}>
      <table className={styles.table}>
        {b.caption ? <caption>{b.caption}</caption> : null}
        <thead>
          <tr>
            {b.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} data-unsure={flagged.has(`${r}:${c}`)}>
                  {cell}
                  {flagged.has(`${r}:${c}`) ? <VisuallyHidden> (unsure)</VisuallyHidden> : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return b.picture ? (
    <div className={styles.two}>
      <Figure id={b.picture} />
      {table}
    </div>
  ) : (
    table
  );
}
