interface Entry {
  at: number[];
  /** The last try was refused: this key is locked. Locked keys are the last to be forgotten. */
  full: boolean;
}
/**
 * Counts attempts per key in a sliding window.
 * - Counting and checking are one synchronous step, so parallel requests cannot slip past (finding 1).
 * - Once a key is full, nothing more is recorded for it (finding 10), so a flood costs no more than one request.
 * - Making room forgets expired keys first, then keys that are not locked, oldest use first. It never clears everything,
 *   so a flood of new keys cannot undo a lockout (finding 9).
 */
export class Limiter {
  private readonly hits = new Map<string, Entry>();
  private readonly maxKeys: number;
  private readonly clock: () => number;
  constructor(maxKeys = 50_000, clock: () => number = Date.now) {
    this.maxKeys = maxKeys;
    this.clock = clock;
  }
  /** True if this attempt may go on. False if the key is already full. */
  hit(key: string, max: number, windowMs: number): boolean {
    const t = this.clock();
    const at = (this.hits.get(key)?.at ?? []).filter((x) => x > t - windowMs);
    const ok = at.length < max;
    if (ok) at.push(t);
    this.hits.delete(key); // re-added below so the map stays in order of last use
    this.hits.set(key, { at, full: !ok || at.length >= max });
    if (this.hits.size > this.maxKeys) this.trim(t, windowMs);
    return ok;
  }
  /** Gives back the newest attempt (a sign-in that turned out right). */
  undo(key: string): void {
    const e = this.hits.get(key);
    if (e) {
      e.at.pop();
      e.full = false;
    }
  }
  /** How many attempts are counted for a key right now. */
  count(key: string, windowMs: number): number {
    const t = this.clock();
    return (this.hits.get(key)?.at ?? []).filter((x) => x > t - windowMs).length;
  }
  /** Seconds until the oldest counted attempt leaves the window. */
  retryAfter(key: string, windowMs: number): number {
    const first = this.hits.get(key)?.at[0];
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
    for (const [k, e] of this.hits) {
      if (this.hits.size <= target) return;
      if (e.at.length === 0 || (e.at[e.at.length - 1] ?? 0) <= t - windowMs) this.hits.delete(k);
    }
    for (const [k, e] of this.hits) {
      if (this.hits.size <= target) return;
      if (!e.full) this.hits.delete(k);
    }
    // Only if nearly every key is locked: keep memory bounded by forgetting the longest-unused.
    for (const k of this.hits.keys()) {
      if (this.hits.size <= target) return;
      this.hits.delete(k);
    }
  }
}
