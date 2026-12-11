// Boxes on a picture are shares of it (0 to 1), so they stay in place at any size it is shown. These helpers turn them into pixels for
// cutting a photo out, into a crop for showing a face, and into a reading order for the photos of an album page.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Keeps a box inside the picture and at least `min` on each side. */
export function fitBox(b: Box, min = 0.02): Box {
  const w = clamp(b.w, min, 1);
  const h = clamp(b.h, min, 1);
  return { x: clamp(b.x, 0, 1 - w), y: clamp(b.y, 0, 1 - h), w, h };
}

/** The box drawn between two points, in any direction. */
export const boxBetween = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(b.x - a.x),
  h: Math.abs(b.y - a.y),
});

/** The pixels of a box on a picture of this size, whole pixels and never past the edge. */
export function toPixels(b: Box, width: number, height: number): { sx: number; sy: number; sw: number; sh: number } {
  const sx = clamp(Math.round(b.x * width), 0, Math.max(0, width - 1));
  const sy = clamp(Math.round(b.y * height), 0, Math.max(0, height - 1));
  return { sx, sy, sw: clamp(Math.round(b.w * width), 1, width - sx), sh: clamp(Math.round(b.h * height), 1, height - sy) };
}

/** Background size and position that show only this box of a picture, filling its frame (a face cut-out without making a new image). */
export function cropOf(b: Box): { size: string; position: string } {
  const pos = (start: number, side: number): string => (side >= 1 ? '0%' : `${((start / (1 - side)) * 100).toFixed(3)}%`);
  return {
    size: `${((1 / b.w) * 100).toFixed(3)}% ${((1 / b.h) * 100).toFixed(3)}%`,
    position: `${pos(b.x, b.w)} ${pos(b.y, b.h)}`,
  };
}

/** Album photos in the order a person reads a page: by row (top first), then left to right. Boxes whose tops are close share a row. */
export function readingOrder<T extends Box>(boxes: readonly T[]): T[] {
  const rows: T[][] = [];
  for (const b of [...boxes].sort((p, q) => p.y - q.y)) {
    const row = rows.find((r) => Math.abs((r[0]?.y ?? 0) - b.y) < Math.min(b.h, r[0]?.h ?? 1) / 2);
    if (row) row.push(b);
    else rows.push([b]);
  }
  return rows.flatMap((r) => r.sort((p, q) => p.x - q.x));
}

/** How much of the smaller box the other covers (0 to 1). A high share usually means one photo was drawn twice. */
export function overlapShare(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
}
