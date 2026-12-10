import type { ReactNode } from 'react';
import { Card } from '../../../ui/Card.tsx';
import { cx } from '../../../ui/cx.ts';
import styles from './kit.module.css';

/** A card with a heading, for one block of a page. */
export function Panel({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <Card as="section" className={cx(styles.panel, className)}>
      <div className={styles.panelHead}>
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}
