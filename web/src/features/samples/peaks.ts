// Pure helpers for the sample sound wave. The wave is a drawing made from the feature number: it is never a recording and the screen says so.

export type Fault = 'none' | 'hiss' | 'clicks' | 'speed' | 'music';

/** The same seed always gives the same numbers, so a feature always draws the same wave. */
function random(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Loudness per slice, 0 to 1. Speech comes in phrases with quiet between them; a fault adds hiss, clicks, a steady music level, or a wobble. */
export function samplePeaks(seed: number, count = 64, fault: Fault = 'none'): number[] {
  const next = random(seed);
  return Array.from({ length: count }, (_v, i) => {
    const phrase = 0.5 + 0.5 * Math.sin(i / 3.3 + seed);
    let level = 0.14 + 0.62 * Math.max(0, phrase) * (0.45 + 0.55 * next());
    if (fault === 'hiss') level += 0.2 + 0.08 * next();
    if (fault === 'clicks' && i % 11 === 5) level = 1;
    if (fault === 'music') level = Math.max(level, 0.45 + 0.1 * Math.sin(i / 1.7));
    if (fault === 'speed') level *= 0.75 + 0.25 * Math.sin(i / 1.3);
    return Math.max(0.04, Math.min(1, level));
  });
}

/** 125 seconds as 2:05. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
