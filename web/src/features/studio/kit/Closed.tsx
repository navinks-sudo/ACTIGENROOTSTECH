import type { ReactNode } from 'react';
import styles from './kit.module.css';

/** A page that is not part of this person's role says so in plain words. The server refuses the same request; this only says it kindly. */
export function Closed({ who }: { who: string }): ReactNode {
  return (
    <div className={styles.problem} role="alert">
      <h1 tabIndex={-1}>This page is not open to you.</h1>
      <p>It is for {who}. Ask an Admin if you need it.</p>
    </div>
  );
}
