import type { ReactNode } from 'react';
import { exactTime, isoTime, relativeTime } from '../time.ts';
import { useNow } from '../useNow.ts';
import { cx } from './cx.ts';
import styles from './When.module.css';

/**
 * When something happened, in words that stay true as time passes ("2 minutes ago", "yesterday at 4:10 pm"). Hovering it, or
 * focusing it or the link around it, shows the exact moment with its time zone and the machine form. Screen readers hear both.
 * `focusable` lets a keyboard reach a time that is not inside a link or button.
 */
export function When({
  at,
  prefix,
  focusable,
  className,
  align = 'center',
}: {
  at: string | number;
  prefix?: string;
  focusable?: boolean;
  className?: string;
  /** Where the tip sits: centred over the time, or ending at its right edge (for a time near the right side of the screen). */
  align?: 'center' | 'end';
}): ReactNode {
  const now = useNow();
  const iso = isoTime(at);
  if (!iso) return null;
  return (
    <time dateTime={iso} className={cx(styles.when, className)} tabIndex={focusable ? 0 : undefined} data-align={align}>
      {prefix ? `${prefix} ` : ''}
      {relativeTime(at, now)}
      <span className={styles.tip}>
        <span className={styles.sep}>, </span>
        {exactTime(at)}
        <span className={styles.iso} aria-hidden="true">
          {iso}
        </span>
      </span>
    </time>
  );
}
