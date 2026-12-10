// The scan coach's checks on one camera frame: too dark, glare on one side, and whether the phone moved. Plain brightness sums on a small copy of the frame.
// Nothing here reads the page and no AI is involved.
// shortcut: three simple checks with limits chosen by eye; they have not been tuned against real pages. Tune them on real phones before relying on them.

export type Side = 'left' | 'right' | 'top' | 'bottom' | 'middle';
export interface FrameFacts {
  dark: boolean;
  /** Where a blown-out bright patch is, or null. */
  glare: Side | null;
  /** How much the picture changed since the last look, 0 to 255 on average. */
  change: number;
}

/** The light of each pixel (0 to 255) from RGBA bytes. */
export function lightOf(rgba: ArrayLike<number>): Float32Array {
  const out = new Float32Array(Math.floor(rgba.length / 4));
  for (let i = 0, j = 0; i < out.length; i++, j += 4)
    out[i] = 0.299 * (rgba[j] ?? 0) + 0.587 * (rgba[j + 1] ?? 0) + 0.114 * (rgba[j + 2] ?? 0);
  return out;
}

const DARK_BELOW = 55;
const BLOWN = 250;
/** A cell of a 3 by 3 grid is glaring when this share of it is blown out. */
const CELL_SHARE = 0.3;
/** More of the whole picture than this blown out means it is just very bright, not glare. */
const ALL_SHARE = 0.55;
export const STEADY_BELOW = 8;

export function checkFrame(light: Float32Array, w: number, h: number, before: Float32Array | null): FrameFacts {
  const n = w * h;
  if (n === 0 || light.length < n) return { dark: false, glare: null, change: 0 };
  let sum = 0;
  let blownAll = 0;
  const cell = new Float32Array(9);
  const size = new Float32Array(9);
  for (let y = 0; y < h; y++) {
    const gy = Math.min(2, Math.floor((y * 3) / h));
    for (let x = 0; x < w; x++) {
      const v = light[y * w + x] ?? 0;
      const g = gy * 3 + Math.min(2, Math.floor((x * 3) / w));
      sum += v;
      size[g] = (size[g] ?? 0) + 1;
      if (v >= BLOWN) {
        blownAll++;
        cell[g] = (cell[g] ?? 0) + 1;
      }
    }
  }
  let glare: Side | null = null;
  if (blownAll / n < ALL_SHARE) {
    const hot = Array.from(cell, (c, g) => c / (size[g] || 1) >= CELL_SHARE);
    const full = (...cells: number[]): boolean => cells.every((g) => hot[g]);
    // A whole edge of three cells beats a single cell; otherwise the strongest cell says where.
    if (full(2, 5, 8)) glare = 'right';
    else if (full(0, 3, 6)) glare = 'left';
    else if (full(0, 1, 2)) glare = 'top';
    else if (full(6, 7, 8)) glare = 'bottom';
    else {
      let worst = -1;
      let share = CELL_SHARE;
      for (let g = 0; g < 9; g++) {
        const s = (cell[g] ?? 0) / (size[g] || 1);
        if (s > share || (s === share && worst < 0 && hot[g])) {
          share = s;
          worst = g;
        }
      }
      if (worst >= 0) {
        const col = worst % 3;
        const row = Math.floor(worst / 3);
        glare = col === 2 ? 'right' : col === 0 ? 'left' : row === 0 ? 'top' : row === 2 ? 'bottom' : 'middle';
      }
    }
  }
  let change = 0;
  if (before && before.length === light.length) {
    for (let i = 0; i < n; i++) change += Math.abs((light[i] ?? 0) - (before[i] ?? 0));
    change /= n;
  }
  return { dark: sum / n < DARK_BELOW, glare, change };
}

/** The one thing to tell the person now, most pressing first. */
export function adviceFor(f: FrameFacts, first: boolean): { text: string; good: boolean } {
  if (f.change >= STEADY_BELOW && !first) return { text: 'Hold the phone still.', good: false };
  if (f.dark) return { text: 'It is too dark. Move to a brighter place.', good: false };
  if (f.glare)
    return { text: f.glare === 'middle' ? 'Glare in the middle. Tilt slightly.' : `Glare on the ${f.glare}. Tilt slightly.`, good: false };
  return { text: 'Looks good. Hold it steady.', good: true };
}
