import { useEffect, type ReactNode } from 'react';
import { duration } from '../lib/motion.ts';
import { usePrefersReducedMotion } from './preference.tsx';

const HEX = /^#[0-9a-f]{6}$/i;
/** The brand's own colours, read from the page (the confetti needs plain #rrggbb). */
function brandColours(from: Element): string[] {
  const cs = getComputedStyle(from);
  return ['--teal', '--amber', '--ok', '--blue', '--teal3'].map((v) => cs.getPropertyValue(v).trim()).filter((c) => HEX.test(c));
}

/**
 * Confetti for a real milestone only (an account confirmed, a first project, a payment), never for a routine save.
 * It bursts from the element given (the button that was pressed), or from the top middle; lasts about 1.4 s; never blocks a click
 * (the canvas lets the pointer through and is removed afterwards). Nothing happens with reduced motion.
 * The confetti code is loaded only when it is used.
 */
export async function celebrate(opts: { from?: Element | null; reduced: boolean }): Promise<void> {
  if (opts.reduced) return;
  const { default: confetti } = await import('canvas-confetti');
  // its own canvas, on the page's thread: the site's security rules do not allow a worker made from a blob
  const fire = confetti.create(undefined, { resize: true, useWorker: false, disableForReducedMotion: true });
  const r = opts.from?.getBoundingClientRect();
  const colours = brandColours(opts.from ?? document.querySelector('.fr, .actigen') ?? document.body);
  await fire({
    particleCount: 90,
    spread: 75,
    startVelocity: 36,
    // frames, at about 60 a second
    ticks: Math.round((duration.celebrate / 1000) * 60),
    zIndex: 70,
    origin: r ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } : { x: 0.5, y: 0.3 },
    ...(colours.length ? { colors: colours } : {}),
  });
}

/** Fires celebrate() once when it first shows, and never again in this browser for the same id (for example "welcome-<person>"). */
export function Celebrate({ once }: { once: string }): ReactNode {
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const key = `actigen:celebrated:${once}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      return; // storage is off: no confetti rather than confetti on every visit
    }
    void celebrate({ reduced });
  }, [once, reduced]);
  return null;
}
