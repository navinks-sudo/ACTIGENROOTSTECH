import { useRef, type ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { cx } from '../ui/cx.ts';
import styles from './LiveFeed.module.css';

export interface FeedItem {
  id: string;
  text: string;
  time?: string;
  icon?: IconName;
}
export interface LiveFeedProps {
  /** Newest first. */
  items: readonly FeedItem[];
  label: string;
  empty?: string;
}

/** A list where new rows slide in at the top. Rows that were there when it first appeared do not animate. Screen readers hear new rows politely. */
export function LiveFeed({ items, label, empty = 'Nothing yet.' }: LiveFeedProps): ReactNode {
  const first = useRef(new Set(items.map((i) => i.id)));
  return (
    <div role="log" aria-live="polite" aria-label={label} className={styles.feed}>
      {items.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ul className={styles.list}>
          {items.map((it) => (
            <li key={it.id} className={cx(styles.row, !first.current.has(it.id) && styles.arrive)} data-icon-scope="">
              <Icon name={it.icon ?? 'sparkle'} size={16} motion="pop" />
              <span className={styles.text}>{it.text}</span>
              {it.time ? <span className={styles.time}>{it.time}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
