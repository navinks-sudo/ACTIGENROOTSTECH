import type { ReactNode } from 'react';
import styles from './kit.module.css';

export interface Column<T> {
  id: string;
  head: string;
  cell: (row: T) => ReactNode;
  /** Numbers line up on the right. */
  end?: boolean;
}
/** A plain table of rows. The rows are a plain array with a key and the columns are data, so the shared Grid / Thumbnails / Table switch can take over later without changing the screen. */
export function Table<T>({
  rows,
  rowKey,
  columns,
  caption,
}: {
  rows: readonly T[];
  rowKey: (row: T) => string;
  columns: readonly Column<T>[];
  caption: string;
}): ReactNode {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.cap}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col" data-end={c.end || undefined}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.id} data-end={c.end || undefined}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
