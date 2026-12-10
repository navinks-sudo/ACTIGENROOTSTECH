import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import styles from './NotConnected.module.css';

export interface NotConnectedProps {
  /** The plain reason, in one or two sentences: what is missing and what it means for the person. */
  children: ReactNode;
  /** Names the part that is not connected, for example "Answers written by AI". Default: "Not connected". */
  title?: string;
}

/** The honest word for a part that needs something that is not switched on. It never shows a result: it says what is missing. */
export function NotConnected({ children, title = 'Not connected' }: NotConnectedProps): ReactNode {
  return (
    <div className={styles.box} role="note">
      <span className={styles.icon}>
        <Icon name="alert" size={18} />
      </span>
      <div>
        <strong className={styles.title}>{title}</strong>
        <p className={styles.text}>{children}</p>
      </div>
    </div>
  );
}
