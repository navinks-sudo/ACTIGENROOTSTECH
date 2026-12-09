import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import styles from './SlidingPill.module.css';

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface SlidingPillProps {
  /** The data-pill-id of the child that is active. Children mark themselves with data-pill-id. */
  activeId: string;
  children: ReactNode;
  className?: string;
}

/** A highlight that glides to whichever child is active (sidebar items, tabs). The pill sits behind the children and never changes their layout. */
export function SlidingPill({ activeId, children, className }: SlidingPillProps): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const place = (): void => {
      const el = [...root.querySelectorAll<HTMLElement>('[data-pill-id]')].find((e) => e.dataset.pillId === activeId);
      setSpot(el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
    };
    place();
    const raf = requestAnimationFrame(() => setReady(true)); // the first placement does not glide in
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(raf);
    const ro = new ResizeObserver(place);
    ro.observe(root);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [activeId]);
  return (
    <div ref={box} className={cx(styles.track, className)}>
      {spot ? (
        <span
          className={styles.pill}
          data-ready={ready}
          aria-hidden="true"
          style={cssVars({ '--x': `${spot.x}px`, '--y': `${spot.y}px`, '--w': `${spot.w}px`, '--h': `${spot.h}px` })}
        />
      ) : null}
      {children}
    </div>
  );
}
