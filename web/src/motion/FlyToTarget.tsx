import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { flip } from './hooks.ts';
import { usePrefersReducedMotion } from './preference.tsx';

export interface FlyToTargetProps {
  /** Where the thing was (for example the rectangle of the picture just dropped). Left out, nothing moves. */
  from: DOMRect | null;
  children: ReactNode;
  /** Called once it has landed (at once with reduced motion). */
  onArrive?: () => void;
}

/** Puts its children in their place in a list, and makes them fly there from where they were (First, Last, Invert, Play with transform only). */
export function FlyToTarget({ from, children, onArrive }: FlyToTargetProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const done = useRef(onArrive);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const run = from && !reduced ? flip(el, from) : null;
    if (!run) return done.current?.();
    void run.finished.then(
      () => done.current?.(),
      () => undefined,
    );
    return () => run.cancel();
  }, [from, reduced]);
  return <div ref={ref}>{children}</div>;
}
