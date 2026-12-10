import { useEffect, useState, type RefObject } from 'react';

/** Where the pointer is across an element, as a whole number from 0 to buckets - 1, or null when it is not over it. The page only redraws when the number changes. */
export function usePointerFraction<T extends HTMLElement>(ref: RefObject<T | null>, buckets: number): number | null {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || buckets < 1) return;
    const move = (e: PointerEvent): void => {
      const r = el.getBoundingClientRect();
      const u = r.width > 0 ? (e.clientX - r.left) / r.width : 0;
      setAt(Math.max(0, Math.min(buckets - 1, Math.floor(u * buckets))));
    };
    const leave = (): void => setAt(null);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [ref, buckets]);
  return at;
}
