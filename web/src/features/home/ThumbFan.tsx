import type { ReactNode } from 'react';
import styles from './AreaTiles.module.css';

export interface Thumb {
  id: string;
  name: string;
}

/** A row of small pictures from the person's own files. While the card around it (marked data-icon-scope) is hovered or focused they fan out. */
export function ThumbFan({ list }: { list: readonly Thumb[] }): ReactNode {
  if (list.length === 0) return null;
  return (
    <div className={styles.fan} aria-hidden="true">
      {list.map((x) => (
        <img key={x.id} src={`/api/files/${x.id}/content`} alt="" width={48} height={44} loading="lazy" draggable={false} />
      ))}
    </div>
  );
}
