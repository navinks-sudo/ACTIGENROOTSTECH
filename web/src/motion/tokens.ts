// Every duration, easing and spring the app uses, in one place. motion.css carries the same numbers as CSS variables for style sheets.
export const duration = { fast: 120, base: 200, slow: 360, hero: 700 } as const;
export type DurationName = keyof typeof duration;

export const easing = {
  out: 'cubic-bezier(0.25, 1, 0.5, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  /** A small overshoot. */
  spring: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
} as const;

/** The gap between neighbours that arrive one after another, and the most steps counted so a long list does not crawl. */
export const stagger = { step: 45, max: 14 } as const;
export const staggerDelay = (index: number): number => Math.min(index, stagger.max) * stagger.step;

export interface Spring {
  stiffness: number;
  damping: number;
}
export const springs = {
  soft: { stiffness: 170, damping: 22 },
  snappy: { stiffness: 320, damping: 26 },
} as const satisfies Record<string, Spring>;

/** How long a spring takes to come to rest, in ms (mass 1): long enough to include the overshoot and let it die away. */
export function springDuration({ stiffness, damping }: Spring): number {
  const zeta = damping / (2 * Math.sqrt(stiffness));
  return Math.round((6 / (Math.min(zeta, 1) * Math.sqrt(stiffness))) * 1000);
}

/** A spring as a CSS linear() easing, so it can drive transform and opacity without a library. Overshoots when the spring is under-damped. */
export function springEasing(spring: Spring, samples = 28): string {
  const w0 = Math.sqrt(spring.stiffness);
  const zeta = spring.damping / (2 * w0);
  const settle = springDuration(spring) / 1000;
  const at = (t: number): number => {
    if (zeta >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  };
  const pts = Array.from({ length: samples }, (_v, i) => at((i / (samples - 1)) * settle));
  pts[samples - 1] = 1;
  return `linear(${pts.map((p) => (Math.round(p * 1000) / 1000).toString()).join(', ')})`;
}
