import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

export interface PageHeaderProps {
  title: string;
  /** One plain line under the title. */
  sub?: ReactNode;
  /** Where the page sits, above the title (links back up, for example Family tree / Anne Walsh). */
  crumbs?: ReactNode;
  /** Buttons or links on the right (Add photos, a credits chip). */
  actions?: ReactNode;
}

/** The top of a screen: the one h1 (the page moves focus to it when it opens), a line under it, and the actions on the right. */
export function PageHeader({ title, sub, crumbs, actions }: PageHeaderProps): ReactNode {
  return (
    <header className={styles.head}>
      <div className={styles.text}>
        {crumbs ? <div className={styles.crumbs}>{crumbs}</div> : null}
        <h1 id="page-title" tabIndex={-1} className={styles.h1}>
          {title}
        </h1>
        {sub ? <div className={styles.sub}>{sub}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
