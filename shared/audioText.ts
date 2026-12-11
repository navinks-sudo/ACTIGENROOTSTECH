// Module 4 (Audio), the parts that are plain arithmetic: measuring sound, choosing which filters the measures ask for, cutting pieces,
// chapters by simple rules, times, search and the subtitle and text exports. Shared by the server, the browser and the tests.

export interface Measures {
  /** Average loudness, dB below full scale (RMS). */
  loudnessDb: number;
  /** Loudest sample, dB below full scale. */
  peakDb: number;
  /** Quiet-part level (the 10th percentile of 50 ms windows), dB below full scale. */
  noiseFloorDb: number;
  /** Share of samples at the limit, 0 to 1. */
  clipping: number;
  /** Share of the sound's energy near mains hum (50 or 60 Hz), 0 to 1. */
  hum: number;
  /** Short spikes per minute. */
  clicksPerMin: number;
  /** Stretches of at least 1.5 s quieter than the noise floor plus 6 dB, in milliseconds. */
  silences: { fromMs: number; toMs: number }[];
}
export type Filter = 'loudness' | 'hum' | 'hiss' | 'clicks' | 'clipping';
export const FILTER_WORDS: Record<Filter, string> = {
  loudness: 'Loudness normalisation (the level is far from normal)',
  hum: 'High-pass and notch (strong low hum at mains frequency)',
  hiss: 'Spectral noise reduction (loud hiss in the quiet parts)',
  clicks: 'De-click (many short spikes)',
  clipping: 'Clipping flagged only (samples at the limit cannot be put back)',
};
/** Thresholds are settings; these are the starting values. */
export const THRESHOLDS = { loudnessLow: -30, loudnessHigh: -10, hum: 0.2, noiseFloor: -50, clicksPerMin: 30, clipping: 0.001 } as const;

const db = (v: number): number => (v <= 1e-9 ? -120 : Math.round(20 * Math.log10(v) * 10) / 10);

/** Energy at one frequency (Goertzel), used to find mains hum without a full spectrum. */
function goertzel(x: Float32Array, rate: number, freq: number): number {
  const k = 2 * Math.cos((2 * Math.PI * freq) / rate);
  let s1 = 0;
  let s2 = 0;
  for (const v of x) {
    const s = v + k * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  return Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2);
}

/** Measures one channel of sound. Works the same on the server (a WAV file) and in the browser (any file the browser can decode). */
export function measure(x: Float32Array, rate: number): Measures {
  if (x.length === 0 || rate <= 0)
    return { loudnessDb: -120, peakDb: -120, noiseFloorDb: -120, clipping: 0, hum: 0, clicksPerMin: 0, silences: [] };
  let sum = 0;
  let peak = 0;
  let clip = 0;
  let clicks = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] ?? 0;
    const a = Math.abs(v);
    sum += v * v;
    if (a > peak) peak = a;
    if (a >= 0.999) clip++;
    // a click: a jump far bigger than the sound around it, that comes straight back
    const p = x[i - 1] ?? v;
    const n = x[i + 1] ?? v;
    if (Math.abs(v - p) > 0.5 && Math.abs(v - n) > 0.5 && Math.abs(p - n) < 0.1) clicks++;
  }
  const win = Math.max(1, Math.round(rate * 0.05));
  const rms: number[] = [];
  for (let at = 0; at < x.length; at += win) {
    let s = 0;
    const end = Math.min(x.length, at + win);
    for (let i = at; i < end; i++) s += (x[i] ?? 0) ** 2;
    rms.push(Math.sqrt(s / (end - at)));
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const quiet = Math.max(floor * 2, 10 ** (-60 / 20));
  const silences: Measures['silences'] = [];
  let start = -1;
  rms.forEach((r, i) => {
    if (r <= quiet && start < 0) start = i;
    if ((r > quiet || i === rms.length - 1) && start >= 0) {
      const end = r > quiet ? i : i + 1;
      if ((end - start) * 50 >= 1500) silences.push({ fromMs: start * 50, toMs: Math.min(end * 50, Math.round((x.length / rate) * 1000)) });
      start = -1;
    }
  });
  // hum: a second of sound at most, so a long tape costs the same as a short one
  const part = x.subarray(0, Math.min(x.length, rate));
  let total = 0;
  for (const v of part) total += v * v;
  const n = part.length;
  const humE = Math.max(goertzel(part, rate, 50), goertzel(part, rate, 60)) / ((n * n) / 2 || 1);
  const hum = total > 0 ? Math.min(1, humE / (total / n)) : 0;
  return {
    loudnessDb: db(Math.sqrt(sum / x.length)),
    peakDb: db(peak),
    noiseFloorDb: db(floor),
    clipping: Math.round((clip / x.length) * 1e6) / 1e6,
    hum: Math.round(hum * 1000) / 1000,
    clicksPerMin: Math.round((clicks / (x.length / rate / 60)) * 10) / 10,
    silences: silences.slice(0, 500),
  };
}

/** Which filters the measures ask for (the specification's "Needs help?" table). */
export function filtersFor(m: Measures): Filter[] {
  const out: Filter[] = [];
  if (m.loudnessDb < THRESHOLDS.loudnessLow || m.loudnessDb > THRESHOLDS.loudnessHigh) out.push('loudness');
  if (m.hum >= THRESHOLDS.hum) out.push('hum');
  if (m.noiseFloorDb > THRESHOLDS.noiseFloor) out.push('hiss');
  if (m.clicksPerMin >= THRESHOLDS.clicksPerMin) out.push('clicks');
  if (m.clipping >= THRESHOLDS.clipping) out.push('clipping');
  return out;
}

export const PIECE_MS = 5 * 60_000;
export const OVERLAP_MS = 2_000;
/** Five-minute pieces that overlap by two seconds, so a word on a cut is heard whole in one of them. */
export function piecesOf(durationMs: number | null): { piece: number; fromMs: number; toMs: number | null }[] {
  if (durationMs === null || durationMs <= 0) return [{ piece: 1, fromMs: 0, toMs: durationMs }];
  const out: { piece: number; fromMs: number; toMs: number }[] = [];
  for (let at = 0, n = 1; at < durationMs; at += PIECE_MS, n++)
    out.push({ piece: n, fromMs: Math.max(0, at - (n > 1 ? OVERLAP_MS : 0)), toMs: Math.min(durationMs, at + PIECE_MS) });
  return out;
}

export interface Seg {
  fromMs: number;
  toMs: number;
  speaker: string | null;
  text: string;
}
/** Why a stretch of time is not allowed, or null when it is fine. All times must be inside the file. */
export function timeProblem(fromMs: number, toMs: number, durationMs: number | null): string | null {
  if (!Number.isInteger(fromMs) || !Number.isInteger(toMs) || fromMs < 0) return 'Times must be whole milliseconds from the start.';
  if (toMs <= fromMs) return 'The end must come after the start.';
  if (durationMs !== null && toMs > durationMs) return `The recording is only ${clock(durationMs)} long.`;
  return null;
}

/** Chapters by simple rules: a new chapter after a pause of at least `pauseMs`, or when the speaker changes after at least `minMs`. */
export function chaptersFrom(
  segs: readonly Seg[],
  o: { pauseMs?: number; minMs?: number; silences?: readonly { fromMs: number; toMs: number }[] } = {},
): { fromMs: number; toMs: number; title: string }[] {
  const pause = o.pauseMs ?? 4000;
  const min = o.minMs ?? 60_000;
  const s = [...segs].sort((a, b) => a.fromMs - b.fromMs);
  const first = s[0];
  if (!first) return [];
  const out: { fromMs: number; toMs: number; title: string }[] = [];
  let open = { fromMs: first.fromMs, toMs: first.toMs, words: first.text };
  let speaker = first.speaker;
  const longQuiet = (from: number, to: number): boolean =>
    (o.silences ?? []).some((q) => q.fromMs >= from - 250 && q.toMs <= to + 250 && q.toMs - q.fromMs >= pause);
  for (const x of s.slice(1)) {
    const gap = x.fromMs - open.toMs;
    const turn = x.speaker !== null && speaker !== null && x.speaker !== speaker && open.toMs - open.fromMs >= min;
    if (gap >= pause || turn || longQuiet(open.toMs, x.fromMs)) {
      out.push({ fromMs: open.fromMs, toMs: open.toMs, title: titleOf(open.words) });
      open = { fromMs: x.fromMs, toMs: x.toMs, words: x.text };
    } else open = { ...open, toMs: Math.max(open.toMs, x.toMs), words: `${open.words} ${x.text}` };
    speaker = x.speaker ?? speaker;
  }
  out.push({ fromMs: open.fromMs, toMs: open.toMs, title: titleOf(open.words) });
  return out;
}
/** A chapter is named by its first words, never by a guess about what it is about. */
const titleOf = (words: string): string => {
  const w = words.trim().split(/\s+/).filter(Boolean);
  return w.length === 0 ? 'Chapter' : `${w.slice(0, 6).join(' ')}${w.length > 6 ? '…' : ''}`;
};

export const clock = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
};
/** Reads "1:05", "01:02:03" or "65.5" (seconds) into milliseconds; null when it is not a time. */
export function parseClock(text: string): number | null {
  const t = text.trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * 1000);
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/.exec(t);
  if (!m) return null;
  const [, h, mm, ss, frac] = m;
  if (Number(ss) > 59 || (h !== undefined && Number(mm) > 59)) return null;
  return ((Number(h ?? 0) * 60 + Number(mm)) * 60 + Number(ss)) * 1000 + Number((frac ?? '0').padEnd(3, '0'));
}

const stamp = (ms: number, sep: ',' | '.'): string => {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(r).padStart(3, '0')}`;
};
export interface ExportSeg extends Seg {
  /** The name a person gave this speaker, if any. */
  speakerName: string | null;
  confidence: number | null;
}
const who = (s: ExportSeg, simple: Map<string, string>): string => s.speakerName ?? (s.speaker ? (simple.get(s.speaker) ?? s.speaker) : '');
/** "S1" becomes "Person 1": what the simple screens and the exports call an unnamed speaker. */
export function personLabels(segs: readonly { speaker: string | null }[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of segs) if (s.speaker && !out.has(s.speaker)) out.set(s.speaker, `Person ${out.size + 1}`);
  return out;
}
const sortSegs = (segs: readonly ExportSeg[]): ExportSeg[] => [...segs].sort((a, b) => a.fromMs - b.fromMs || a.toMs - b.toMs);
// Subtitle cues are one line of text: line breaks a person typed become spaces, and a blank line can never end a cue early.
const oneLine = (t: string): string => t.replace(/\s+/g, ' ').trim();

export function toSrt(segs: readonly ExportSeg[]): string {
  const names = personLabels(sortSegs(segs));
  return sortSegs(segs)
    .filter((s) => oneLine(s.text))
    .map((s, i) => {
      const w = who(s, names);
      return `${i + 1}\n${stamp(s.fromMs, ',')} --> ${stamp(s.toMs, ',')}\n${w ? `${w}: ` : ''}${oneLine(s.text)}\n`;
    })
    .join('\n');
}
export function toVtt(segs: readonly ExportSeg[]): string {
  const names = personLabels(sortSegs(segs));
  const cues = sortSegs(segs)
    .filter((s) => oneLine(s.text))
    .map((s) => {
      const w = who(s, names);
      // "-->" inside the words would start a new cue, and "<" a tag: both are written so they stay words
      const text = oneLine(s.text).replace(/-->/g, '->').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return `${stamp(s.fromMs, '.')} --> ${stamp(s.toMs, '.')}\n${w ? `<v ${w.replace(/[<>]/g, '')}>` : ''}${text}\n`;
    });
  return `WEBVTT\n\n${cues.join('\n')}`;
}
export function toTxt(segs: readonly ExportSeg[], title: string): string {
  const names = personLabels(sortSegs(segs));
  const lines = sortSegs(segs).map((s) => {
    const w = who(s, names);
    return `[${clock(s.fromMs)}] ${w ? `${w}: ` : ''}${oneLine(s.text)}`;
  });
  return `${title}\n\n${lines.join('\n')}\n`;
}

/** Stretches whose words contain every word of the question, in time order. */
export function findIn<T extends { text: string; fromMs: number }>(segs: readonly T[], q: string): T[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return segs.filter((s) => words.every((w) => s.text.toLowerCase().includes(w))).sort((a, b) => a.fromMs - b.fromMs);
}
/** The stretch playing at `ms`, as its place in a list sorted by time; -1 when none. */
export function segAt(segs: readonly { fromMs: number; toMs: number }[], ms: number): number {
  let hit = -1;
  segs.forEach((s, i) => {
    if (s.fromMs <= ms && ms < s.toMs) hit = i;
  });
  return hit;
}

/** Reads a WAV file's sound (16-bit, 24-bit, 32-bit float or 8-bit PCM) into one channel. null when it is not a WAV this can read. */
export function readWav(b: Uint8Array): { samples: Float32Array; rate: number; channels: number; durationMs: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (at: number): string => String.fromCharCode(b[at] ?? 0, b[at + 1] ?? 0, b[at + 2] ?? 0, b[at + 3] ?? 0);
  if (b.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null;
  for (let at = 12; at + 8 <= b.length;) {
    const id = tag(at);
    const size = v.getUint32(at + 4, true);
    const body = at + 8;
    if (id === 'fmt ' && body + 16 <= b.length)
      fmt = {
        format: v.getUint16(body, true),
        channels: v.getUint16(body + 2, true),
        rate: v.getUint32(body + 4, true),
        bits: v.getUint16(body + 14, true),
      };
    if (id === 'data') {
      if (!fmt || fmt.channels < 1 || fmt.rate < 1) return null;
      const bytes = fmt.bits / 8;
      const frame = bytes * fmt.channels;
      if (!Number.isInteger(bytes) || bytes < 1 || bytes > 4) return null;
      const end = Math.min(b.length, body + size);
      const frames = Math.floor((end - body) / frame);
      const out = new Float32Array(frames);
      const float = fmt.format === 3;
      if (!float && fmt.format !== 1 && fmt.format !== 0xfffe) return null;
      for (let f = 0; f < frames; f++) {
        const p = body + f * frame; // first channel only
        out[f] =
          bytes === 1
            ? ((b[p] ?? 128) - 128) / 128
            : bytes === 2
              ? v.getInt16(p, true) / 32768
              : bytes === 3
                ? (((b[p + 2] ?? 0) << 24) | ((b[p + 1] ?? 0) << 16) | ((b[p] ?? 0) << 8)) / 2147483648
                : float
                  ? v.getFloat32(p, true)
                  : v.getInt32(p, true) / 2147483648;
      }
      return { samples: out, rate: fmt.rate, channels: fmt.channels, durationMs: Math.round((frames / fmt.rate) * 1000) };
    }
    at = body + size + (size % 2);
  }
  return null;
}
