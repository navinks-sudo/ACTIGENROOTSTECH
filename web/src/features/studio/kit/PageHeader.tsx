import type { ReactNode } from 'react';
import styles from './kit.module.css';

/** The top of a Studio page: the one heading, a plain sentence under it, and the buttons that belong to the whole page. */
export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }): ReactNode {
  return (
    <header className={styles.head}>
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        {sub ? <p className={styles.sub}>{sub}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
