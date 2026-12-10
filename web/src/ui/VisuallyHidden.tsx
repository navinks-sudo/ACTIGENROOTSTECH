import type { ReactNode } from 'react';
import styles from './VisuallyHidden.module.css';

/** Text for screen readers that takes no room on screen (the table behind a chart, the "Done" after a button works). */
export function VisuallyHidden({ children, as: Tag = 'span' }: { children: ReactNode; as?: 'span' | 'div' }): ReactNode {
  return <Tag className={styles.hidden}>{children}</Tag>;
}
