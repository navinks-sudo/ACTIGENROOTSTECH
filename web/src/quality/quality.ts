// Page and photo quality, measured in the browser from the pixels. Plain arithmetic, no AI: light, contrast, sharpness, tilt and a plain border.
// Pure, so a test can check it (web/test/quality.test.ts). Used by the Studio restoration page and the phone scan coach (feature 2).
export interface Gray {
  w: number;
  h: number;
  px: Float32Array;
}
export interface Quality {
  score: number;
  scores: { light: number; contrast: number; sharp: number; straight: number; framing: number };
  mean: number;
  /** The share of the picture that is burnt white (glare or too much light), 0 to 1. */
  glare: number;
  tilt: number;
  border: { top: number; right: number; bottom: number; left: number };
}
const clamp = (v: number): number => Math.round(Math.max(0, Math.min(100, v)));

export function toGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const px = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) px[i] = 0.299 * (rgba[i * 4] ?? 0) + 0.587 * (rgba[i * 4 + 1] ?? 0) + 0.114 * (rgba[i * 4 + 2] ?? 0);
  return { w, h, px };
}

/** The angle (degrees) that lines the dark marks up into rows best: text and ruled lines give a sharp answer. */
export function tiltOf(g: Gray, mean: number, std: number, range = 6): number {
  const xs: number[] = [];
  const ys: number[] = [];
  const dark = mean - std * 0.6;
  const step = Math.max(1, Math.floor(Math.sqrt((g.w * g.h) / 40000)));
  for (let y = 0; y < g.h; y += step)
    for (let x = 0; x < g.w; x += step)
      if ((g.px[y * g.w + x] ?? 0) < dark) {
        xs.push(x);
        ys.push(y);
      }
  if (xs.length < 150) return 0;
  let best = 0;
  let bestScore = -1;
  for (let a = -range; a <= range + 0.001; a += 0.25) {
    const r = (a * Math.PI) / 180;
    const [sin, cos] = [Math.sin(r), Math.cos(r)];
    const rows = new Map<number, number>();
    for (let i = 0; i < xs.length; i++) {
      // bins as wide as the sampling step: 1 px bins make 0 degrees win on any picture sampled sparsely
      const k = Math.round(((ys[i] ?? 0) * cos - (xs[i] ?? 0) * sin) / step);
      rows.set(k, (rows.get(k) ?? 0) + 1);
    }
    let s = 0;
    for (const n of rows.values()) s += n * n;
    if (s > bestScore * 1.0001) [best, bestScore] = [a, s];
  }
  return Math.round(best * 4) / 4;
}

/** Rows or columns at the edge that are one flat tone, or the black edge of a scanner, as a share of the picture (at most a quarter). */
export function borders(g: Gray): Quality['border'] {
  const at = (x: number, y: number): number => g.px[y * g.w + x] ?? 0;
  const edge = (at(0, 0) + at(g.w - 1, 0) + at(0, g.h - 1) + at(g.w - 1, g.h - 1)) / 4;
  const flat = (vals: number[]): boolean => {
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length);
    const black = vals.filter((v) => v < 60).length / vals.length;
    return (Math.abs(m - edge) < 14 && sd < 10) || (m < 70 && black > 0.6);
  };
  const row = (y: number): number[] => Array.from({ length: g.w }, (_, x) => at(x, y));
  const col = (x: number): number[] => Array.from({ length: g.h }, (_, y) => at(x, y));
  const run = (n: number, line: (i: number) => number[]): number => {
    let i = 0;
    while (i < n / 4 && flat(line(i))) i++;
    return Math.round((i / n) * 1000) / 1000;
  };
  return { top: run(g.h, row), bottom: run(g.h, (i) => row(g.h - 1 - i)), left: run(g.w, col), right: run(g.w, (i) => col(g.w - 1 - i)) };
}

export function measure(g: Gray): Quality {
  const n = g.px.length;
  let sum = 0;
  let burnt = 0;
  for (const v of g.px) {
    sum += v;
    if (v >= 250) burnt++;
  }
  const mean = sum / n;
  let sq = 0;
  for (const v of g.px) sq += (v - mean) ** 2;
  const std = Math.sqrt(sq / n);
  // Sharpness: how much the picture changes from one pixel to the next (variance of the Laplacian).
  let ls = 0;
  let ls2 = 0;
  let m = 0;
  const p = (i: number): number => g.px[i] ?? 0;
  for (let y = 1; y < g.h - 1; y++)
    for (let x = 1; x < g.w - 1; x++) {
      const i = y * g.w + x;
      const l = 4 * p(i) - p(i - 1) - p(i + 1) - p(i - g.w) - p(i + g.w);
      ls += l;
      ls2 += l * l;
      m++;
    }
  const lap = m ? ls2 / m - (ls / m) ** 2 : 0;
  const tilt = tiltOf(g, mean, std);
  const scores = {
    light: clamp(100 - Math.abs(mean - 140) / 1.2),
    contrast: clamp((std / 60) * 100),
    sharp: clamp((Math.log10(lap + 1) / 3) * 100),
    straight: clamp(100 - Math.abs(tilt) * 12),
    framing: 0,
  };
  const border = borders(g);
  // The share of the picture that is border, not record.
  const kept = (1 - border.left - border.right) * (1 - border.top - border.bottom);
  scores.framing = clamp(100 - (1 - kept) * 250);
  return {
    score: clamp((scores.light + scores.contrast + scores.sharp + scores.straight + scores.framing) / 5),
    scores,
    mean: Math.round(mean),
    glare: n ? Math.round((burnt / n) * 1000) / 1000 : 0,
    tilt,
    border,
  };
}

/** Low and high cut points of one channel, leaving out the given share at each end. */
export function levels(values: Uint8ClampedArray, channel: number, cut: number): [number, number] {
  const hist = new Array<number>(256).fill(0);
  for (let i = channel; i < values.length; i += 4) {
    const v = values[i] ?? 0;
    hist[v] = (hist[v] ?? 0) + 1;
  }
  const total = values.length / 4;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 255 && (acc += hist[lo] ?? 0) <= total * cut;) lo++;
  for (let acc = 0; hi > 0 && (acc += hist[hi] ?? 0) <= total * cut;) hi--;
  return hi - lo < 20 ? [0, 255] : [lo, hi];
}

/** Plain names of the parts of the score, in the order they are shown. */
export const PARTS: readonly (readonly [keyof Quality['scores'], string])[] = [
  ['light', 'Light'],
  ['contrast', 'Contrast'],
  ['sharp', 'Sharpness'],
  ['straight', 'Straight'],
  ['framing', 'No border'],
];

export interface Advice {
  key: 'dark' | 'bright' | 'blur' | 'tilt' | 'edge';
  say: string;
  /** A hard problem keeps "Take it" switched off; a soft one is only a tip. */
  hard: boolean;
}
/** What to tell someone holding a phone over a page, from one measured frame. Empty means it looks good. */
export function coach(q: Quality): Advice[] {
  const out: Advice[] = [];
  if (q.mean < 70) out.push({ key: 'dark', say: 'Too dark. Add light or move nearer a window.', hard: true });
  if (q.glare > 0.08 || q.mean > 225)
    out.push({ key: 'bright', say: 'Glare or too much light. Tilt the page away from the lamp or window.', hard: true });
  if (q.scores.sharp < 45) out.push({ key: 'blur', say: 'Blurred. Hold still and tap the page to focus.', hard: true });
  if (Math.abs(q.tilt) > 2) out.push({ key: 'tilt', say: 'Tilted. Turn the phone to line up with the page.', hard: true });
  const b = q.border;
  // No plain strip on any side: the page probably runs past the frame.
  if (b.top + b.bottom + b.left + b.right === 0)
    out.push({ key: 'edge', say: 'The page edge is not visible. Move back a little so the whole page is in view.', hard: false });
  return out;
}
