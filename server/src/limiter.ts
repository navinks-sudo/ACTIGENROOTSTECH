/**
 * Counts attempts per key in a sliding window.
 * - Counting and checking are one synchronous step, so parallel requests cannot slip past (finding 1).
 * - When full, nothing more is recorded (finding 10), so a flood costs no more than one request.
 * - Making room forgets expired keys first, then the longest-unused ones. It never clears everything (finding 9).
 */
export class Limiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxKeys: number;
  private readonly clock: () => number;
  constructor(maxKeys = 50_000, clock: () => number = Date.now) {
    this.maxKeys = maxKeys;
    this.clock = clock;
  }
  /** True if this attempt may go on. False if the key is already full. */
  hit(key: string, max: number, windowMs: number): boolean {
    const t = this.clock();
    const list = (this.hits.get(key) ?? []).filter((x) => x > t - windowMs);
    const ok = list.length < max;
    if (ok) list.push(t);
    this.hits.delete(key); // re-added below so the map stays in order of last use
    this.hits.set(key, list);
    if (this.hits.size > this.maxKeys) this.trim(t, windowMs);
    return ok;
  }
  /** Gives back the newest attempt (a sign-in that turned out right). */
  undo(key: string): void {
    this.hits.get(key)?.pop();
  }
  /** Seconds until the oldest counted attempt leaves the window. */
  retryAfter(key: string, windowMs: number): number {
    const first = this.hits.get(key)?.[0];
    return first === undefined ? 0 : Math.max(1, Math.ceil((first + windowMs - this.clock()) / 1000));
  }
  reset(prefix: string): void {
    for (const k of this.hits.keys()) if (k.startsWith(prefix)) this.hits.delete(k);
  }
  get size(): number {
    return this.hits.size;
  }
  private trim(t: number, windowMs: number): void {
    const target = Math.floor(this.maxKeys * 0.9);
    for (const [k, v] of this.hits) {
      if (this.hits.size <= target) return;
      if (v.length === 0 || (v[v.length - 1] ?? 0) <= t - windowMs) this.hits.delete(k);
    }
    for (const k of this.hits.keys()) {
      if (this.hits.size <= target) return;
      this.hits.delete(k);
    }
  }
}
