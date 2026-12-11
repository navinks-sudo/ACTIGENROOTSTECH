// Module 3's safe code steps, worked out from the pixels: identify, measure, plan, try a few strengths, measure again, and keep the original
// when the copy is not better. Plain arithmetic, no model: nothing is drawn in, no text is completed, tears are only flagged. Pure, so
// web/test/restore.test.ts checks every scenario without a browser. Thresholds and weights follow the Module 3 specification.
import type {
  AppliedStep,
  Evaluation,
  Op,
  Problem,
  ProblemKey,
  Profile,
  Report,
  RestoreDecision,
  RestoreLabel,
  RestoreOptions,
} from '../../../shared/contract/restoration.ts';
import { localMean } from '../features/record/imageOps.ts';
import { borders, tiltOf, type Gray } from './quality.ts';

export interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}
export const ENGINE = { kind: 'browser', model: 'Own code in your browser', version: '1' } as const;
/** Loop limits: at most 2 passes and 8 measurements per page; stop at 80 or when a pass gains under 2. */
export const LIMITS = { passes: 2, evaluations: 8, pass: 80, gain: 2, accept: 5 } as const;
const WEIGHT: Readonly<Record<ProblemKey, number>> = {
  skew: 25,
  sideways: 25,
  blur: 25,
  noise: 10,
  contrast: 15,
  stains: 15,
  fading: 15,
  damage: 20,
  resolution: 15,
  no_colour: 0,
  glare: 0, // flagged only: burnt-out detail cannot be recovered, so it does not lower the score a fix could raise
};
const STRENGTH_SCALE = { light: 0.6, normal: 1, strong: 1.4 } as const;
const TRIES = [0.5, 0.75, 1] as const;
const isDoc = (p: Profile): boolean => p === 'document' || p === 'certificate';
const clamp = (v: number, lo = 0, hi = 255): number => (v < lo ? lo : v > hi ? hi : v);

// ---------------------------------------------------------------- pixels

export function grayOf(p: Rgba): Gray {
  const px = new Float32Array(p.width * p.height);
  for (let i = 0, j = 0; i < px.length; i++, j += 4)
    px[i] = 0.299 * (p.data[j] ?? 0) + 0.587 * (p.data[j + 1] ?? 0) + 0.114 * (p.data[j + 2] ?? 0);
  return { w: p.width, h: p.height, px };
}
const radius = (w: number, h: number, part: number): number => Math.max(3, Math.round(Math.min(w, h) / part));

/** Ink: clearly darker than the paper around it, so a shadow over the page is not counted as ink. */
export function inkMask(g: Gray): Uint8Array {
  const m = localMean(g.px, g.w, g.h, radius(g.w, g.h, 24));
  const out = new Uint8Array(g.px.length);
  for (let i = 0; i < out.length; i++) {
    const v = g.px[i] ?? 0;
    const bg = m[i] ?? 255;
    out[i] = v < bg * 0.82 && bg - v > 14 ? 1 : 0;
  }
  return out;
}
function percentile(g: Float32Array, q: number): number {
  const bins = new Uint32Array(256);
  for (const v of g) bins[clamp(Math.round(v))] = (bins[clamp(Math.round(v))] ?? 0) + 1;
  let seen = 0;
  for (let i = 0; i < 256; i++) if ((seen += bins[i] ?? 0) >= g.length * q) return i;
  return 255;
}
const LIN = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
/** a* and b* of one pixel (CIE Lab, D65). */
function ab(r: number, g: number, b: number): [number, number] {
  const [R, G, B] = [LIN[r] ?? 0, LIN[g] ?? 0, LIN[b] ?? 0];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  return [500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function median3(g: Gray): Float32Array {
  const out = new Float32Array(g.px);
  const w = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let y = 1; y < g.h - 1; y++)
    for (let x = 1; x < g.w - 1; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) w[k++] = g.px[(y + dy) * g.w + x + dx] ?? 0;
      w.sort((a, b) => a - b);
      out[y * g.w + x] = w[4] ?? 0;
    }
  return out;
}

// ---------------------------------------------------------------- measuring

/** Text lines run across (0) or down (sideways). Rows of a page of text vary much more than its columns, even
 *  on a tilted page: each way is read at its best shear up to 15 degrees. Solid scanner edges are left out. */
function sideways(ink: Uint8Array, w: number, h: number): boolean {
  const rowN = new Float64Array(h);
  const colN = new Float64Array(w);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (ink[y * w + x]) {
        rowN[y] = (rowN[y] ?? 0) + 1;
        colN[x] = (colN[x] ?? 0) + 1;
      }
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < h; y++)
    if ((rowN[y] ?? 0) < w * 0.6)
      for (let x = 0; x < w; x++)
        if (ink[y * w + x] && (colN[x] ?? 0) < h * 0.6) {
          xs.push(x);
          ys.push(y);
        }
  if (xs.length < 200) return false;
  // spread of the ink profile along one axis, binned by (along - across * tan d), at the best d in -15..15 degrees
  const best = (along: number[], across: number[]): number => {
    let top = 0;
    for (let d = -15; d <= 15; d += 1.5) {
      const t = Math.tan((d * Math.PI) / 180);
      const bins = new Map<number, number>();
      for (let i = 0; i < along.length; i++) {
        const k = Math.round((along[i] ?? 0) - (across[i] ?? 0) * t);
        bins.set(k, (bins.get(k) ?? 0) + 1);
      }
      const keys = [...bins.keys()];
      const span = Math.max(...keys) - Math.min(...keys) + 1;
      const m = along.length / span;
      let sq = 0;
      for (const v of bins.values()) sq += (v - m) ** 2;
      sq += (span - bins.size) * m * m; // empty bins inside the span
      top = Math.max(top, Math.sqrt(sq / span) / m);
    }
    return top;
  };
  return best(xs, ys) > best(ys, xs) * 1.6;
}
/** Lines of text start at a straight left margin: the first ink of each row lines up better than the last. */
function leftAligned(ink: Uint8Array, w: number, h: number): boolean {
  const firsts: number[] = [];
  const lasts: number[] = [];
  for (let y = 0; y < h; y++) {
    let a = -1;
    let b = -1;
    for (let x = 0; x < w; x++)
      if (ink[y * w + x]) {
        if (a < 0) a = x;
        b = x;
      }
    if (a >= 0) {
      firsts.push(a);
      lasts.push(b);
    }
  }
  const sd = (v: number[]): number => {
    const m = v.reduce((s, x) => s + x, 0) / (v.length || 1);
    return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length || 1));
  };
  return sd(firsts) <= sd(lasts);
}

/** The nine measures and a score out of 100. `longSide` is the size of the stored file, not of the working copy. */
export function evaluate(p: Rgba, profile: Profile, longSide = Math.max(p.width, p.height)): Evaluation {
  const g = grayOf(p);
  const n = g.px.length;
  let sum = 0;
  for (const v of g.px) sum += v;
  const mean = sum / n;
  let sq = 0;
  for (const v of g.px) sq += (v - mean) ** 2;
  const std = Math.sqrt(sq / n);
  const ink = inkMask(g);
  const turned = isDoc(profile) && sideways(ink, g.w, g.h);
  const skew = isDoc(profile) && !turned ? tiltOf(g, mean, std, 15) : 0;
  let ls = 0;
  let ls2 = 0;
  let m = 0;
  const med = median3(g);
  let rs = 0;
  let rs2 = 0;
  let rn = 0;
  for (let y = 1; y < g.h - 1; y++)
    for (let x = 1; x < g.w - 1; x++) {
      const i = y * g.w + x;
      const v = g.px[i] ?? 0;
      const l = 4 * v - (g.px[i - 1] ?? 0) - (g.px[i + 1] ?? 0) - (g.px[i - g.w] ?? 0) - (g.px[i + g.w] ?? 0);
      ls += l;
      ls2 += l * l;
      m++;
      // noise is read only where the page is flat (no ink edge), so text does not count as noise
      if (!ink[i] && Math.abs(l) < 40) {
        const r = v - (med[i] ?? v);
        rs += r;
        rs2 += r * r;
        rn++;
      }
    }
  const lap = m ? ls2 / m - (ls / m) ** 2 : 0;
  const noise = rn ? Math.sqrt(Math.max(0, rs2 / rn - (rs / rn) ** 2)) * 1.5 : 0;
  const contrast = percentile(g.px, 0.95) - percentile(g.px, 0.05);
  // background colour and stains: paper pixels (not ink); heavily blurred light of the paper
  const blurred = localMean(g.px, g.w, g.h, radius(g.w, g.h, 8));
  let bSum = 0;
  let chroma = 0;
  let bgN = 0;
  let bgS = 0;
  let bgS2 = 0;
  const inkVals: number[] = [];
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const [a, b] = ab(p.data[j] ?? 0, p.data[j + 1] ?? 0, p.data[j + 2] ?? 0);
    chroma += Math.hypot(a, b);
    if (ink[i]) {
      if (inkVals.length < 200_000) inkVals.push(g.px[i] ?? 0);
      continue;
    }
    bSum += b;
    const v = blurred[i] ?? 0;
    bgS += v;
    bgS2 += v * v;
    bgN++;
  }
  const yellow = bgN ? bSum / bgN : 0;
  const stain = bgN ? Math.sqrt(Math.max(0, bgS2 / bgN - (bgS / bgN) ** 2)) : 0;
  inkVals.sort((a, b) => a - b);
  const inkMedian = inkVals.length ? (inkVals[Math.floor(inkVals.length / 2)] ?? 0) : 0;
  const p99 = percentile(g.px, 0.99);
  const p1 = percentile(g.px, 0.01);
  let burnt = 0;
  for (const v of g.px) if (v >= 250) burnt++;
  const round = (v: number, k = 10): number => Math.round(v * k) / k;
  const measures: Record<string, number> = {
    skew_deg: skew,
    laplacian_var: round(lap, 1),
    noise_sigma: round(noise),
    contrast: contrast,
    background_b: round(yellow),
    stain_spread: round(stain),
    ink_median: round(inkMedian),
    p99,
    p1,
    long_side_px: longSide,
    chroma: round(chroma / n),
  };
  const faded = isDoc(profile) ? inkVals.length > 50 && inkMedian > 110 : p99 < 200 || p1 > 50;
  const low = longSide < (isDoc(profile) ? 1500 : 1000);
  const problems: (Problem & { key: ProblemKey })[] = [
    { key: 'skew', words: `Turned ${Math.abs(skew)}°`, value: skew, over: Math.abs(skew) > 0.5 },
    { key: 'blur', words: 'Blurred', value: round(lap, 1), over: lap < 100 },
    { key: 'noise', words: 'Grainy', value: round(noise), over: noise > 6 },
    { key: 'contrast', words: 'Low contrast', value: contrast, over: contrast < 90 },
    { key: 'stains', words: 'Yellowed or stained', value: round(Math.max(yellow, stain)), over: yellow > 12 || stain > 18 },
    { key: 'fading', words: 'Faded', value: isDoc(profile) ? round(inkMedian) : p99, over: faded },
    { key: 'damage', words: 'Tears and scratches: not measured here. A person should look.', value: null, over: false },
    { key: 'resolution', words: 'Small picture: a better scan would help', value: longSide, over: low },
    { key: 'no_colour', words: 'Black and white or sepia', value: round(chroma / n), over: chroma / n < 6 },
    {
      key: 'glare',
      words: 'Glare or burnt-out light: what was lost there cannot be brought back',
      value: round((burnt / n) * 100),
      // on a page, white paper is not glare: only a burnt patch on paper that is not itself white counts
      over: burnt / n > 0.02 && (!isDoc(profile) || percentile(g.px, 0.5) < 235),
    },
  ];
  if (turned) problems.unshift({ key: 'sideways', words: 'Scanned sideways', value: 90, over: true });
  // how far past the line a problem is: just over costs half its weight, twice over costs all of it
  const past = (k: ProblemKey, v: number): number => {
    switch (k) {
      case 'skew':
        return Math.abs(v) / 0.5 - 1;
      case 'blur':
        return 100 / Math.max(v, 1) - 1;
      case 'noise':
        return v / 6 - 1;
      case 'contrast':
        return 90 / Math.max(v, 1) - 1;
      default:
        return 1;
    }
  };
  let score = 100;
  for (const pr of problems) {
    if (!pr.over) continue;
    score -= WEIGHT[pr.key] * (0.5 + 0.5 * Math.min(1, Math.max(0, past(pr.key, pr.value ?? 0))));
  }
  return { score: Math.max(0, Math.round(score)), problems, measures };
}

// ---------------------------------------------------------------- the steps (every parameter is relative, so a plan works at any size)

export interface PlannedStep {
  op: Op;
  params: Record<string, number>;
}
function rotate(p: Rgba, deg: number): Rgba {
  const quarter = Math.round(deg / 90) * 90;
  if (Math.abs(deg - quarter) < 1e-9 && quarter % 360 !== 0) {
    const turns = (((quarter / 90) % 4) + 4) % 4;
    const [w, h] = turns % 2 ? [p.height, p.width] : [p.width, p.height];
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) {
        // clockwise turns
        const [nx, ny] = turns === 1 ? [p.height - 1 - y, x] : turns === 2 ? [p.width - 1 - x, p.height - 1 - y] : [y, p.width - 1 - x];
        out.set(p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4), (ny * w + nx) * 4);
      }
    return { data: out, width: w, height: h };
  }
  // a small turn about the centre; corners that come into view are white paper, nothing is invented
  const r = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(r), Math.sin(r)];
  const [cx, cy] = [(p.width - 1) / 2, (p.height - 1) / 2];
  const out = new Uint8ClampedArray(p.data.length);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const sx = cos * (x - cx) - sin * (y - cy) + cx;
      const sy = sin * (x - cx) + cos * (y - cy) + cy;
      const o = (y * p.width + x) * 4;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= p.width - 1 || y0 >= p.height - 1) {
        out.fill(255, o, o + 4);
        continue;
      }
      const [fx, fy] = [sx - x0, sy - y0];
      for (let c = 0; c < 4; c++) {
        const at = (xx: number, yy: number): number => p.data[(yy * p.width + xx) * 4 + c] ?? 0;
        out[o + c] = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
      }
    }
  return { data: out, width: p.width, height: p.height };
}
function crop(p: Rgba, b: Record<string, number>): Rgba {
  const x0 = Math.round((b.left ?? 0) * p.width);
  const y0 = Math.round((b.top ?? 0) * p.height);
  const w = Math.max(1, Math.round(p.width * (1 - (b.left ?? 0) - (b.right ?? 0))));
  const h = Math.max(1, Math.round(p.height * (1 - (b.top ?? 0) - (b.bottom ?? 0))));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) out.set(p.data.subarray(((y0 + y) * p.width + x0) * 4, ((y0 + y) * p.width + x0 + w) * 4), y * w * 4);
  return { data: out, width: w, height: h };
}
const mix = (a: number, b: number, s: number): number => a + (b - a) * s;
function perPixel(p: Rgba, fn: (v: number, c: number, i: number) => number): Rgba {
  const out = new Uint8ClampedArray(p.data.length);
  for (let i = 0, j = 0; j < p.data.length; i++, j += 4) {
    for (let c = 0; c < 3; c++) out[j + c] = fn(p.data[j + c] ?? 0, c, i);
    out[j + 3] = p.data[j + 3] ?? 255;
  }
  return { data: out, width: p.width, height: p.height };
}
/** Even out the light: divide each colour by the paper's own light (a wide blur). Yellow paper turns white; ink and seals keep their colour. */
function flatten(p: Rgba, s: number): Rgba {
  const r = radius(p.width, p.height, 10);
  const bg = [0, 1, 2].map((c) => {
    const px = new Float32Array(p.width * p.height);
    for (let i = 0; i < px.length; i++) px[i] = p.data[i * 4 + c] ?? 0;
    return localMean(px, p.width, p.height, r);
  });
  return perPixel(p, (v, c, i) => clamp(v * mix(1, 240 / Math.max(bg[c]?.[i] ?? 240, 30), s)));
}
/** Stretch the tones: the same low and high cut for every colour (documents), or per colour (photos, which also evens a colour cast). */
function stretch(p: Rgba, s: number, perColour: boolean): Rgba {
  const cut = 0.005 + 0.02 * s;
  const g = grayOf(p);
  const one = [percentile(g.px, cut), percentile(g.px, 1 - cut)];
  const ch = [0, 1, 2].map((c) => {
    if (!perColour) return one;
    const v = new Float32Array(p.width * p.height);
    for (let i = 0; i < v.length; i++) v[i] = p.data[i * 4 + c] ?? 0;
    return [percentile(v, cut), percentile(v, 1 - cut)];
  });
  return perPixel(p, (v, c) => {
    const [lo, hi] = ch[c] ?? one;
    if (lo === undefined || hi === undefined || hi - lo < 20) return v;
    return clamp(mix(v, ((v - lo) * 255) / (hi - lo), s));
  });
}
function colourCast(p: Rgba, s: number): Rgba {
  const sum = [0, 0, 0];
  for (let j = 0; j < p.data.length; j += 4) for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (p.data[j + c] ?? 0);
  const grey = (sum[0] ?? 0) + (sum[1] ?? 0) + (sum[2] ?? 0);
  return perPixel(p, (v, c) => clamp(v * mix(1, Math.min(1.5, Math.max(0.67, grey / 3 / Math.max(1, sum[c] ?? 1))), s)));
}
function denoise(p: Rgba, s: number): Rgba {
  const planes = [0, 1, 2].map((c) => {
    const px = new Float32Array(p.width * p.height);
    for (let i = 0; i < px.length; i++) px[i] = p.data[i * 4 + c] ?? 0;
    return median3({ w: p.width, h: p.height, px });
  });
  return perPixel(p, (v, c, i) => clamp(mix(v, planes[c]?.[i] ?? v, s)));
}
function sharpen(p: Rgba, s: number): Rgba {
  const planes = [0, 1, 2].map((c) => {
    const px = new Float32Array(p.width * p.height);
    for (let i = 0; i < px.length; i++) px[i] = p.data[i * 4 + c] ?? 0;
    return localMean(px, p.width, p.height, 1);
  });
  return perPixel(p, (v, c, i) => clamp(v + 0.8 * s * (v - (planes[c]?.[i] ?? v))));
}
export function applyStep(p: Rgba, st: PlannedStep, profile: Profile): Rgba {
  const s = st.params.strength ?? 1;
  switch (st.op) {
    case 'orient':
    case 'deskew':
      return rotate(p, st.params.deg ?? 0);
    case 'crop':
      return crop(p, st.params);
    case 'flatten_light':
      return flatten(p, s);
    case 'contrast':
      return stretch(p, s, !isDoc(profile));
    case 'colour_cast':
      return colourCast(p, s);
    case 'denoise':
      return denoise(p, s);
    case 'sharpen':
      return sharpen(p, s);
  }
}
export const applyPlan = (p: Rgba, plan: readonly PlannedStep[], profile: Profile): Rgba =>
  plan.reduce((acc, st) => applyStep(acc, st, profile), p);

// ---------------------------------------------------------------- safety, planning and the loop

/** Documents: at least 97% of the original's ink is still ink, and new ink is under 3% of it. */
export function inkSafe(base: Rgba, copy: Rgba): { ok: boolean; kept: number; added: number } {
  const a = inkMask(grayOf(base));
  const b = inkMask(grayOf(copy));
  let na = 0;
  let both = 0;
  let extra = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i]) na++;
    if (a[i] && b[i]) both++;
    if (!a[i] && b[i]) extra++;
  }
  if (na === 0) return { ok: true, kept: 1, added: 0 };
  const kept = both / na;
  const added = extra / na;
  return { ok: kept >= 0.97 && added < 0.03, kept: Math.round(kept * 1000) / 1000, added: Math.round(added * 1000) / 1000 };
}

/** The dark edge of a scanner lid, side by side. A plain paper margin is never cut: nothing near the writing is cropped. */
function darkBorder(g: Gray): Record<'top' | 'right' | 'bottom' | 'left', number> {
  const b = borders(g);
  const meanOf = (x0: number, y0: number, x1: number, y1: number): number => {
    let s = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, n++) s += g.px[y * g.w + x] ?? 0;
    return n ? s / n : 255;
  };
  const [W, H] = [g.w, g.h];
  const dark = (v: number): number => (v < 90 ? 1 : 0);
  return {
    top: b.top * dark(meanOf(0, 0, W, Math.round(b.top * H))),
    bottom: b.bottom * dark(meanOf(0, H - Math.round(b.bottom * H), W, H)),
    left: b.left * dark(meanOf(0, 0, Math.round(b.left * W), H)),
    right: b.right * dark(meanOf(W - Math.round(b.right * W), 0, W, H)),
  };
}

export interface Outcome {
  decision: RestoreDecision;
  label: RestoreLabel;
  report: Report;
  /** The steps that were kept, to make the stored copy at full size. Empty unless the decision is enhanced. */
  plan: PlannedStep[];
}
const over = (e: Evaluation, k: ProblemKey): boolean => e.problems.some((p) => p.key === k && p.over);

/**
 * The whole loop on one working copy (keep it about 1,000 px on its long side). `longSide` is the stored file's size.
 * `now` gives milliseconds for the step times; tests pass a fixed clock.
 */
export function restorePage(
  src: Rgba,
  profile: Profile,
  options: RestoreOptions,
  longSide = Math.max(src.width, src.height),
  now: () => number = () => Date.now(),
): Outcome {
  const allowed = (op: Op): boolean => !options.ops || options.ops.includes(op);
  const scale = STRENGTH_SCALE[options.strength];
  const steps: AppliedStep[] = [];
  const warnings: string[] = [];
  let evaluations = 1;
  const before = evaluate(src, profile, longSide);
  const report = (after: Evaluation | null, reason: string): Report => ({
    before,
    after,
    attempts: evaluations,
    steps,
    warnings,
    reason,
    engine: { ...ENGINE },
  });
  if (over(before, 'resolution'))
    warnings.push('The picture is small. Scan it again at a higher setting: nothing is made up to enlarge it.');
  if (over(before, 'blur') && (before.measures.laplacian_var ?? 0) < 30)
    warnings.push('Very blurred. Scan or photograph it again: lost detail cannot be brought back.');
  if (over(before, 'glare')) warnings.push('Glare found. It is only flagged: what the light burnt out cannot be brought back.');
  if (options.colourise)
    warnings.push(
      isDoc(profile)
        ? 'Pages are never coloured.'
        : 'Not connected: colour needs the AI restoring engine, which is not connected. Nothing was coloured.',
    );
  if (!isDoc(profile))
    warnings.push(
      'Tears, scratches and stain patches: Not connected. Mending them needs the AI restoring engine; only safe code steps ran.',
    );
  else warnings.push('Tears and folds are never filled in. If there is one, it is left as it is for a person to note.');
  const anyOver = before.problems.some((p) => p.over && p.key !== 'no_colour' && p.key !== 'resolution' && p.key !== 'glare');
  if ((before.score ?? 0) >= LIMITS.pass && !anyOver)
    return { decision: 'skipped', label: 'Original', report: report(before, 'Good already: nothing was changed.'), plan: [] };

  // geometry first, once: turn a sideways page, straighten, cut a plain border
  const plan: PlannedStep[] = [];
  let seq = 0;
  let work = src;
  const push = (st: PlannedStep, t0: number, kept: boolean, attempt: number, score: number | null): void => {
    steps.push({
      seq: ++seq,
      op: st.op,
      params: st.params,
      engine: ENGINE.model,
      version: ENGINE.version,
      ms: Math.max(0, Math.round(now() - t0)),
      confidence: null,
      kept,
      attempt,
      score,
    });
  };
  const geo = (st: PlannedStep): void => {
    const t0 = now();
    work = applyStep(work, st, profile);
    plan.push(st);
    push(st, t0, true, 0, null);
  };
  if (isDoc(profile) && over(before, 'sideways') && allowed('orient')) {
    const g = grayOf(rotate(src, 90));
    geo({ op: 'orient', params: { deg: leftAligned(inkMask(g), g.w, g.h) ? 90 : 270 } });
  }
  const tilt = isDoc(profile) ? (plan.length ? evaluate(work, profile, longSide).measures.skew_deg : before.measures.skew_deg) : 0;
  if (isDoc(profile) && Math.abs(tilt ?? 0) > 0.5 && allowed('deskew')) geo({ op: 'deskew', params: { deg: tilt ?? 0 } });
  else if (!isDoc(profile) && over(before, 'skew'))
    warnings.push('A photo is turned only when it has a clear frame edge; it was left as it is.');
  const b = darkBorder(grayOf(work));
  if (b.top + b.bottom + b.left + b.right > 0.01 && allowed('crop')) geo({ op: 'crop', params: { ...b } });
  const base = work;

  // the tone steps the problems ask for, each tried at up to three strengths
  const tones: Op[] = [];
  const want = (op: Op, yes: boolean): void => {
    if (yes && allowed(op)) tones.push(op);
  };
  want('flatten_light', isDoc(profile) && over(before, 'stains'));
  want('colour_cast', !isDoc(profile) && over(before, 'stains'));
  want('contrast', over(before, 'contrast') || over(before, 'fading'));
  want('denoise', over(before, 'noise'));
  want('sharpen', over(before, 'blur'));
  let best = evaluate(base, profile, longSide);
  evaluations++;
  let bestScore = best.score ?? 0;
  let safeNote = '';
  for (let pass = 1; pass <= LIMITS.passes && tones.length > 0; pass++) {
    const start = bestScore;
    for (const op of tones) {
      let chosen: { st: PlannedStep; img: Rgba; ev: Evaluation } | null = null;
      for (const k of TRIES) {
        if (evaluations >= LIMITS.evaluations) break;
        const st: PlannedStep = { op, params: { strength: Math.round(Math.min(1.5, k * scale) * 100) / 100 } };
        const t0 = now();
        const img = applyStep(work, st, profile);
        const ev = evaluate(img, profile, longSide);
        evaluations++;
        const safe = isDoc(profile) ? inkSafe(base, img) : { ok: true, kept: 1, added: 0 };
        if (!safe.ok)
          safeNote = `${op.replace('_', ' ')} lost ink (kept ${Math.round(safe.kept * 100)}%, new ${Math.round(safe.added * 100)}%)`;
        const good = safe.ok && (ev.score ?? 0) > (chosen?.ev.score ?? bestScore);
        push(st, t0, false, pass, ev.score);
        if (good) chosen = { st, img, ev };
      }
      const c = chosen;
      if (c) {
        work = c.img;
        best = c.ev;
        bestScore = c.ev.score ?? 0;
        plan.push(c.st);
        const kept = steps.find((s) => s.params === c.st.params);
        if (kept) kept.kept = true;
      }
    }
    if (bestScore >= LIMITS.pass || bestScore - start < LIMITS.gain || evaluations >= LIMITS.evaluations) break;
  }
  const safeEnd = isDoc(profile) ? inkSafe(base, work) : { ok: true, kept: 1, added: 0 };
  const gain = bestScore - (before.score ?? 0);
  if (gain >= LIMITS.accept && safeEnd.ok) return { decision: 'enhanced', label: 'Cleaned', report: report(best, ''), plan };
  const reason = !safeEnd.ok
    ? 'The cleaned copy lost some of the writing, so the original is kept.'
    : `The best copy scored ${bestScore}, not at least ${LIMITS.accept} points better than the original's ${before.score ?? 0}, so the original is kept.${safeNote ? ` Not used: ${safeNote}.` : ''}`;
  return { decision: 'kept_original', label: 'Original', report: report(best, reason), plan: [] };
}
