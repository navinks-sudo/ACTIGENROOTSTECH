import type { ReactNode } from 'react';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import styles from './kit.module.css';

/** The honest answer for a part that needs something not switched on. It says what, why, and the next step. It never shows a made-up result. */
export function NotConnected({ what, why }: { what: string; why: string }): ReactNode {
  const me = useMe();
  const admin = me.platform['roles.manage'] !== undefined && me.platform['roles.manage'] !== 'Hidden';
  return (
    <div className={styles.notConnected} role="note">
      <Icon name="alert" size={18} />
      <p>
        <b>{what}: not connected.</b> {why}{' '}
        {admin ? (
          <Link className={styles.link} to={me.accountType === 'individual' ? '/app/tools/160' : '/studio/connections'}>
            How to connect it →
          </Link>
        ) : (
          <span>
            {me.accountType === 'individual' ? 'Ask the Owner' : 'Ask your Admin'} to connect it. Until then you can still add, sort, check
            and export files by hand.
          </span>
        )}
      </p>
    </div>
  );
}
