// Plain image processing for the AI lab. It runs in the browser on a copy of the picture's pixels; the original file is never touched and nothing
// is sent anywhere. No packages: a local mean from an integral image (a running total, so the cost does not depend on the window size).

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** The light of each pixel, 0 to 255 (the usual weights for red, green and blue). */
export function light(p: Pixels): Float32Array {
  const out = new Float32Array(p.width * p.height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4)
    out[i] = 0.299 * (p.data[j] ?? 0) + 0.587 * (p.data[j + 1] ?? 0) + 0.114 * (p.data[j + 2] ?? 0);
  return out;
}

/** The average light in a square of 2r+1 around each pixel. */
export function localMean(g: Float32Array, w: number, h: number, r: number): Float32Array {
  const W = w + 1;
  const sum = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += g[y * w + x] ?? 0;
      sum[(y + 1) * W + x + 1] = (sum[y * W + x + 1] ?? 0) + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const total = (sum[y1 * W + x1] ?? 0) - (sum[y0 * W + x1] ?? 0) - (sum[y1 * W + x0] ?? 0) + (sum[y0 * W + x0] ?? 0);
      out[y * w + x] = total / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

const radiusFor = (p: Pixels): number => Math.max(6, Math.round(Math.min(p.width, p.height) / 24));
const clamp = (v: number, lo = 0, hi = 255): number => (v < lo ? lo : v > hi ? hi : v);

/** The spread of light and dark in the picture (standard deviation of the light), so the lab can say how much contrast there is before and after. */
export function spread(g: Float32Array): number {
  let m = 0;
  for (const v of g) m += v;
  m /= g.length || 1;
  let s = 0;
  for (const v of g) s += (v - m) * (v - m);
  return Math.sqrt(s / (g.length || 1));
}

export interface LabResult {
  out: Uint8ClampedArray<ArrayBuffer>;
  /** The share of the picture that is ink, 0 to 100 (Ink only). */
  inkPct: number;
  /** The spread of light and dark before and after. */
  before: number;
  after: number;
}

/** The light of the paper: the level that 90 percent of the picture is darker than or equal to. */
function paperLevel(g: Float32Array): number {
  const bins = new Uint32Array(256);
  for (const v of g) {
    const i = Math.min(255, Math.max(0, Math.round(v)));
    bins[i] = (bins[i] ?? 0) + 1;
  }
  let seen = 0;
  for (let i = 0; i < 256; i++) {
    seen += bins[i] ?? 0;
    if (seen >= g.length * 0.9) return i;
  }
  return 255;
}

/**
 * Ink only. A pixel is ink when it is clearly darker than the paper around it, or very dark on its own (so a filled stamp is not lost). The paper becomes white; the ink keeps its own colour.
 * shortcut: one global rule and no clean-up of specks; a very uneven photo of a page may need a second pass.
 */
export function inkOnly(p: Pixels): LabResult {
  const g = light(p);
  const m = localMean(g, p.width, p.height, radiusFor(p));
  const out = new Uint8ClampedArray(p.data.length);
  const paper = Math.max(paperLevel(g), 60);
  let ink = 0;
  for (let i = 0, j = 0; i < g.length; i++, j += 4) {
    const mean = m[i] ?? 255;
    const dark = mean - (g[i] ?? 0);
    // From "not darker than the paper" to "clearly ink" over 6% to 22% of the local light; or ink at once below 55% of the paper's light.
    const a = (g[i] ?? 255) < paper * 0.55 ? 1 : clamp((dark / Math.max(mean, 40) - 0.06) / 0.16, 0, 1);
    if (a > 0.5) ink++;
    for (let c = 0; c < 3; c++) out[j + c] = 255 - a * (255 - (p.data[j + c] ?? 0));
    out[j + 3] = 255;
  }
  return {
    out,
    inkPct: (ink / (g.length || 1)) * 100,
    before: spread(g),
    after: spread(light({ data: out, width: p.width, height: p.height })),
  };
}

/**
 * Make faint ink readable. Each small area is balanced on its own: how far a pixel is from the light around it is multiplied, then added back to the paper's own tone,
 * so pale pencil shows without darkening the rest, and colour is kept.
 */
export function localContrast(p: Pixels, gain = 2.8): LabResult {
  const g = light(p);
  const m = localMean(g, p.width, p.height, radiusFor(p));
  let tone = 0;
  for (const v of g) tone += v;
  tone /= g.length || 1;
  const out = new Uint8ClampedArray(p.data.length);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) {
    const l = g[i] ?? 0;
    const target = clamp(tone + (l - (m[i] ?? l)) * gain);
    const k = target / Math.max(l, 8);
    for (let c = 0; c < 3; c++) out[j + c] = clamp((p.data[j + c] ?? 0) * k);
    out[j + 3] = 255;
  }
  return { out, inkPct: 0, before: spread(g), after: spread(light({ data: out, width: p.width, height: p.height })) };
}

/** The size to draw at so the longest side is at most `max`, keeping the shape. Big scans are made smaller for the lab only; the file stays as it is. */
export function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}
