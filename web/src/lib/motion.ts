// The motion tokens and presets of the whole app (docs/MOTION_SPEC.md). Plain data and functions, no React, so tests can read them.
// web/src/motion/motion.css carries the same numbers as CSS variables for style sheets; web/test/motionlib.test.ts keeps the two in step.

/** How long things take, in ms. Nothing in the normal working screens takes longer than 500 ms; a celebration may, but never blocks. */
export const duration = {
  /** press feedback */
  instant: 100,
  /** hover, small toggles */
  fast: 150,
  /** dropdowns, tooltips, toasts */
  base: 200,
  /** dialogs, drawers, page changes */
  slow: 360,
  /** a number counting up or a chart drawing in, once, when it first arrives */
  reveal: 700,
  /** confetti */
  celebrate: 1400,
} as const;
export type DurationName = keyof typeof duration;

export type Bezier = readonly [number, number, number, number];
/** out: things arriving. in: things leaving. standard: things moving from one place on screen to another. */
export const ease = {
  out: [0.16, 1, 0.3, 1],
  in: [0.7, 0, 0.84, 0],
  standard: [0.4, 0, 0.2, 1],
} as const satisfies Record<string, Bezier>;
export const bezier = (b: Bezier): string => `cubic-bezier(${b.join(', ')})`;

/** For things that are dragged or meant to feel playful. */
export const spring = { stiffness: 400, damping: 30 } as const;

/** Small distances only: a few pixels of slide, a scale that starts near 1. */
export const distance = {
  /** a dropdown or popover leaving its trigger */
  nudge: 4,
  /** a page arriving */
  page: 8,
  /** a toast arriving */
  toast: 16,
  /** a dialog grows from this scale */
  scaleFrom: 0.95,
  /** a pressed button shrinks to this scale */
  press: 0.97,
} as const;

/** Leaving is quicker than arriving: about 70 percent of the time. */
export const EXIT_RATIO = 0.7;
export const exitMs = (ms: number): number => Math.round(ms * EXIT_RATIO);

/** How long a toast stays, in ms: 5 s for a short note, up to 6 s for a long one or one with a button (such as Undo), never under 4 s. */
export const toastLife = { min: 4000, base: 5000, max: 6000 } as const;
export function toastMs(text: string, hasAction = false): number {
  if (hasAction) return toastLife.max;
  return Math.min(toastLife.max, Math.max(toastLife.min, toastLife.base + Math.max(0, text.length - 80) * 15));
}

/** How long a button shows its check mark after the work is done, before it goes back to its words. */
export const SUCCESS_HOLD = 800;

/** A dialog: between base and slow. */
export const DIALOG_MS = 250;

export interface Preset {
  keyframes: Keyframe[];
  duration: number;
  easing: string;
}
const at = (keyframes: Keyframe[], ms: number, b: Bezier): Preset => ({ keyframes, duration: ms, easing: bezier(b) });

/** The named moves. Only transform and opacity change, so the browser never has to lay the page out again. */
export const presets = {
  /** a page arriving after the address changes */
  pageIn: at(
    [
      { opacity: 0, transform: `translateY(${distance.page}px)` },
      { opacity: 1, transform: 'none' },
    ],
    duration.base,
    ease.out,
  ),
  /** the same, calmer, for the Studio and the admin pages */
  pageInCalm: at(
    [
      { opacity: 0, transform: `translateY(${distance.nudge}px)` },
      { opacity: 1, transform: 'none' },
    ],
    duration.base,
    ease.out,
  ),
  /** a dialog growing in */
  popIn: at(
    [
      { opacity: 0, transform: `scale(${distance.scaleFrom})` },
      { opacity: 1, transform: 'none' },
    ],
    DIALOG_MS,
    ease.out,
  ),
  popOut: at(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `scale(${distance.scaleFrom})` },
    ],
    exitMs(DIALOG_MS),
    ease.in,
  ),
  /** "That did not work": three small moves side to side */
  shake: at(
    [
      { transform: 'none' },
      { transform: 'translateX(-4px)' },
      { transform: 'translateX(4px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(3px)' },
      { transform: 'none' },
    ],
    300,
    ease.standard,
  ),
  /** something new appears in place */
  fadeIn: at([{ opacity: 0 }, { opacity: 1 }], duration.fast, ease.out),
} as const satisfies Record<string, Preset>;
export type PresetName = keyof typeof presets;

/**
 * The reduced-motion rule in one place. With reduced motion a move becomes a short fade (only the opacity frames are kept),
 * and a move that has no fade in it (a shake) does not play at all. Without reduced motion the preset is unchanged.
 */
export function forMotion(p: Preset, reduced: boolean): Preset | null {
  if (!reduced) return p;
  const fades = p.keyframes.filter((k) => k.opacity !== undefined).map((k) => ({ opacity: k.opacity }));
  if (fades.length < 2) return null;
  return { keyframes: fades, duration: Math.min(p.duration, duration.fast), easing: 'linear' };
}

/** Plays a preset on an element (Web Animations API), the reduced-motion rule applied. Returns null when nothing plays. */
export function play<A>(
  el: { animate: (k: Keyframe[], o: KeyframeAnimationOptions) => A } | null,
  name: PresetName,
  reduced: boolean,
): A | null {
  const p = forMotion(presets[name], reduced);
  if (!el || !p || typeof el.animate !== 'function') return null;
  return el.animate(p.keyframes, { duration: p.duration, easing: p.easing });
}
