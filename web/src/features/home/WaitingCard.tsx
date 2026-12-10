import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import enter from '../../motion/enter.module.css';
import styles from './Home.module.css';

export interface Waiting {
  id: string;
  tone: 'warn' | 'working' | 'info';
  badge: string;
  text: string;
  to: string;
}

/** Things that need the person: a reading to check, a repair still working. Each row opens what it is about. On a phone only the first row shows. */
export function WaitingCard({ items }: { items: readonly Waiting[] }): ReactNode {
  return (
    <section className={cx(enter.in, styles.waiting)} style={cssVars({ '--i': 2 })} aria-labelledby="waiting-title">
      <header className={styles.waitHead}>
        <h2 id="waiting-title" className={styles.h3}>
          Waiting for you
        </h2>
        <Link to="/app/tools/153" className={styles.seeAll}>
          See all
        </Link>
      </header>
      {items.length ? (
        <ul className={styles.list}>
          {items.map((w) => (
            <li key={w.id} className={styles.item}>
              <Link to={w.to} className={styles.row}>
                <span className={cx(styles.pill, w.tone === 'warn' ? styles.amber : styles.mint)}>
                  {w.tone === 'working' ? <span className={styles.dot} aria-hidden="true" /> : null}
                  {w.badge}
                </span>
                <span className={styles.text}>{w.text}</span>
                <span className={styles.chev}>
                  <Icon name="chev" size={16} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>Nothing is waiting for you.</p>
      )}
    </section>
  );
}
