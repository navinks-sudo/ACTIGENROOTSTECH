import type { ReactNode } from 'react';
import { FlyToTarget } from '../../motion/FlyToTarget.tsx';
import { Link } from '../../router.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import enter from '../../motion/enter.module.css';
import styles from './Home.module.css';
import type { Thumb } from './ThumbFan.tsx';

export interface Landing {
  id: string;
  /** Where the picture was on screen when it was added. */
  from: DOMRect;
}

function Tile({ x, fresh }: { x: Thumb; fresh: boolean }): ReactNode {
  return (
    <Link to={`/app/files/${x.id}`} className={cx(styles.photo, fresh && styles.fresh)} aria-label={`Open ${x.name}`}>
      <img src={`/api/files/${x.id}/content`} alt="" loading="lazy" draggable={false} />
      <span className={styles.cap}>Original kept</span>
    </Link>
  );
}

/** The newest pictures. A tile lifts on hover and says the original is kept. A picture just added flies in from the Add anything card. */
export function RecentStrip({ items, landing }: { items: readonly Thumb[]; landing: Landing | null }): ReactNode {
  if (items.length === 0) return null;
  return (
    <section className={cx(enter.in, styles.recent)} style={cssVars({ '--i': 9 })} aria-labelledby="recent-title">
      <header className={styles.recentHead}>
        <h2 id="recent-title" className={styles.h3}>
          Recently added
        </h2>
        <small>Last 7 days</small>
      </header>
      <ul className={styles.strip}>
        {items.map((x) => (
          <li key={x.id} className={styles.stripItem}>
            {landing?.id === x.id ? (
              <FlyToTarget from={landing.from}>
                <Tile x={x} fresh />
              </FlyToTarget>
            ) : (
              <Tile x={x} fresh={false} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
