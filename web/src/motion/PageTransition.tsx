import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useMotion } from './hooks.ts';
import styles from './PageTransition.module.css';

export interface PageTransitionProps {
  /** The address: the page fades in each time it changes. */
  routeKey: string;
  /** The Studio and the admin pages move less (4 px instead of 8). */
  calm?: boolean;
  children: ReactNode;
}

/** A quick fade and a small rise when the page changes (200 ms). Nothing waits for it: the page is there and can be used at once.
 * It does not remount the page, so nothing on it is lost. With reduced motion it is a short fade. */
export function PageTransition({ routeKey, calm = false, children }: PageTransitionProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const { play } = useMotion();
  useLayoutEffect(() => {
    play(ref.current, calm ? 'pageInCalm' : 'pageIn');
  }, [routeKey, calm, play]);
  return (
    <div ref={ref} className={styles.page}>
      {children}
    </div>
  );
}
