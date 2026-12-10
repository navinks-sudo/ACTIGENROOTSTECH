import type { ReactNode } from 'react';
import { TreeDraw } from '../../../motion/index.ts';
import type { TreeBlock } from '../types.ts';
import styles from '../Sample.module.css';

export function TreeView({ b }: { b: TreeBlock }): ReactNode {
  return (
    <div className={styles.stack}>
      <TreeDraw nodes={b.people} links={b.links} label={b.label} />
      {b.note ? <p className={styles.small}>{b.note}</p> : null}
    </div>
  );
}
