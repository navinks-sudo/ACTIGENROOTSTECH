import { useCallback, useEffect, useRef, useState, type RefCallback, type RefObject } from 'react';
import { play, type PresetName } from '../lib/motion.ts';
import { duration, easing } from './tokens.ts';
import { usePrefersReducedMotion } from './preference.tsx';

/** The reduced-motion-aware way to play a preset from lib/motion.ts: with reduced motion a move becomes a short fade, or nothing. */
export function useMotion(): { reduced: boolean; play: (el: Element | null, name: PresetName) => Animation | null } {
  const reduced = usePrefersReducedMotion();
  const run = useCallback((el: Element | null, name: PresetName) => play(el, name, reduced), [reduced]);
  return { reduced, play: run };
}

/** Whether an element is on screen. With reduced motion, or where the browser cannot tell, it is always "in view" so the final state shows. */
export function useInView<T extends Element>(opts: { once?: boolean; margin?: string } = {}): [RefCallback<T>, boolean] {
  const { once = true, margin = '0px 0px -8% 0px' } = opts;
  const reduced = usePrefersReducedMotion();
  const [el, setEl] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        setSeen(e.isIntersecting);
        if (e.isIntersecting && once) io.disconnect();
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el, once, margin]);
  return [setEl, reduced || typeof IntersectionObserver === 'undefined' || seen];
}

/** Keeps --spot-x and --spot-y on the element in step with the pointer (in pixels, from its top left), for a light that follows the cursor. */
export function usePointerSpot<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const move = (e: PointerEvent): void => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${Math.round(e.clientX - r.left)}px`);
      el.style.setProperty('--spot-y', `${Math.round(e.clientY - r.top)}px`);
      el.dataset.spot = 'on';
    };
    const leave = (): void => {
      delete el.dataset.spot;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, []);
  return ref;
}

/** A number that runs up to its target once (and again when the target changes). Reduced motion shows the target at once. */
export function useCountUp(target: number, opts: { ms?: number; from?: number } = {}): number {
  const { ms = duration.hero, from = 0 } = opts;
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? target : from);
  const last = useRef(reduced ? target : from);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    const base = last.current;
    let raf = 0;
    const tick = (now: number): void => {
      const p = Math.min(1, (now - start) / ms);
      const v = base + (target - base) * (1 - (1 - p) ** 3);
      last.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduced]);
  return reduced ? target : shown;
}

export interface FlipOptions {
  ms?: number;
  easing?: string;
}
/** First, Last, Invert, Play: moves an element from where it was (the first rectangle) to where it is now, using transform only. */
export function flip(el: HTMLElement, first: DOMRect, opts: FlipOptions = {}): Animation | null {
  const last = el.getBoundingClientRect();
  if (last.width === 0 || last.height === 0) return null;
  const from = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width}, ${first.height / last.height})`;
  return el.animate(
    [
      { transform: from, transformOrigin: 'top left' },
      { transform: 'none', transformOrigin: 'top left' },
    ],
    {
      duration: opts.ms ?? duration.slow,
      easing: opts.easing ?? easing.out,
    },
  );
}

/** record() before a change, play() after it. Nothing moves when the person asked for reduced motion. */
export function useFlip<T extends HTMLElement>(): { ref: RefObject<T | null>; record: () => void; play: (opts?: FlipOptions) => void } {
  const ref = useRef<T | null>(null);
  const first = useRef<DOMRect | null>(null);
  const reduced = usePrefersReducedMotion();
  const record = useCallback(() => {
    first.current = ref.current?.getBoundingClientRect() ?? null;
  }, []);
  const play = useCallback(
    (opts?: FlipOptions) => {
      const el = ref.current;
      const from = first.current;
      first.current = null;
      if (!el || !from || reduced) return;
      flip(el, from, opts);
    },
    [reduced],
  );
  return { ref, record, play };
}

/** Keeps a part on screen while it leaves: `mounted` stays true for `ms` after `open` turns false, and `leaving` is true meanwhile,
 * so a class can play the exit. With reduced motion it goes at once. */
export function usePresence(open: boolean, ms: number): { mounted: boolean; leaving: boolean } {
  const reduced = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const t = window.setTimeout(() => setMounted(false), reduced ? 0 : ms);
    return () => window.clearTimeout(t);
  }, [open, mounted, ms, reduced]);
  return { mounted, leaving: mounted && !open };
}
