import type { ReactNode } from 'react';
import { cx } from '../ui/cx.ts';
import { usePointerSpot } from './hooks.ts';
import styles from './SpotlightCard.module.css';

export interface SpotlightCardProps {
  children: ReactNode;
  /** True when the whole card can be pressed (it lifts on hover and sinks on press). Put the real link or button inside it. */
  interactive?: boolean;
  className?: string;
}

/** A card with a soft light that follows the pointer. The light is decoration; everything in the card works without it. */
export function SpotlightCard({ children, interactive = false, className }: SpotlightCardProps): ReactNode {
  const ref = usePointerSpot<HTMLDivElement>();
  return (
    <div ref={ref} className={cx(styles.card, interactive && styles.interactive, className)} data-icon-scope="">
      <span className={styles.light} aria-hidden="true" />
      <div className={styles.body}>{children}</div>
    </div>
  );
}
