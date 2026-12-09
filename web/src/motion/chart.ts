// Plain functions behind the charts: scaling numbers into a box. No React here, so they are easy to test.
export interface Point {
  x: number;
  y: number;
}
export interface Box {
  width: number;
  height: number;
  /** Space kept free on each side. */
  pad: number;
}

/** A bound that is easy to read on an axis: 1, 2 or 5 times a power of ten, at or above the value. */
export function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(value));
  const f = value / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/** Evenly spaced points for a series. A flat series sits in the middle. `floor` and `ceil` fix the lowest and highest value on the axis (for example 0 and a nice maximum). */
export function linePoints(values: readonly number[], box: Box, floor?: number, ceil?: number): Point[] {
  const lo = floor ?? Math.min(...values);
  const hi = ceil ?? Math.max(...values);
  const span = hi - lo;
  const w = box.width - box.pad * 2;
  const h = box.height - box.pad * 2;
  return values.map((v, i) => ({
    x: box.pad + (values.length < 2 ? w / 2 : (i / (values.length - 1)) * w),
    y: box.pad + (span === 0 ? h / 2 : h - ((v - lo) / span) * h),
  }));
}

export const pathOf = (pts: readonly Point[]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`).join(' ');
export const round = (n: number): number => Math.round(n * 10) / 10;

/** Which of n evenly spaced points is nearest to a position along a width. */
export function nearestIndex(x: number, width: number, n: number): number {
  if (n < 2 || width <= 0) return 0;
  return Math.max(0, Math.min(n - 1, Math.round((x / width) * (n - 1))));
}

/** Words a screen reader can use for a series: the range and the last value. */
export function describeSeries(label: string, values: readonly number[], format: (n: number) => string): string {
  if (values.length === 0) return `${label}: no data yet.`;
  return `${label}: ${values.length} values from ${format(Math.min(...values))} to ${format(Math.max(...values))}, latest ${format(values[values.length - 1] ?? 0)}.`;
}
