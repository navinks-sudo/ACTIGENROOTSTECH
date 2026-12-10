import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

export interface PageHeaderProps {
  title: string;
  sub?: string;
  /** Buttons or links on the right (Add photos, a credits chip). */
  actions?: ReactNode;
}

/** The top of a screen: the one h1 (the page moves focus to it when it opens), a line under it, and the actions on the right. */
export function PageHeader({ title, sub, actions }: PageHeaderProps): ReactNode {
  return (
    <header className={styles.head}>
      <div>
        <h1 id="page-title" tabIndex={-1} className={styles.h1}>
          {title}
        </h1>
        {sub ? <p className={styles.sub}>{sub}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
