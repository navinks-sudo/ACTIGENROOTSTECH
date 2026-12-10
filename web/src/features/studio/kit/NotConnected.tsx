import type { ReactNode } from 'react';
import { Icon } from '../../../ui/Icon.tsx';
import styles from './kit.module.css';

/** The honest answer for a part that needs something not switched on. It says what, and why, in plain words. It never shows a made-up result. */
export function NotConnected({ what, why }: { what: string; why: string }): ReactNode {
  return (
    <div className={styles.notConnected} role="note">
      <Icon name="alert" size={18} />
      <p>
        <b>{what}: not connected.</b> {why}
      </p>
    </div>
  );
}
