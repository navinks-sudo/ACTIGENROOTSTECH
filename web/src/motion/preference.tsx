import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import styles from './preference.module.css';

const QUERY = '(prefers-reduced-motion: reduce)';
const subscribe = (cb: () => void): (() => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const Forced = createContext<boolean | null>(null);

/** True when the person asked their device for less motion, or when a MotionPreference above says so (the kit page's switch). */
export function usePrefersReducedMotion(): boolean {
  const forced = useContext(Forced);
  const asked = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  return forced ?? asked;
}

/** Forces reduced motion on or off for everything inside, for scripts and style sheets alike. Used by the kit page. */
export function MotionPreference({ reduced, children }: { reduced: boolean; children: ReactNode }): ReactNode {
  return (
    <Forced value={reduced}>
      <div className={styles.scope} data-reduced-motion={String(reduced)}>
        {children}
      </div>
    </Forced>
  );
}
