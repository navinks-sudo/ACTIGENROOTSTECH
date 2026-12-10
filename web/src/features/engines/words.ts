import type { EngineOut } from '../../../../shared/contract/engines.ts';

export const WHERE: Record<EngineOut['runs'], string> = { in_country: 'Stays in your country', outside: 'Sent to an outside provider' };
export const STATUS_WORDS: Record<EngineOut['status'], string> = { connected: 'Connected', not_connected: 'Not connected' };
/** "about 3 minutes" for a number of seconds. */
export function minutes(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return `about ${m} ${m === 1 ? 'minute' : 'minutes'}`;
}
/** What switching on the extra engines adds, in plain words. Time is only given when the engines report it. */
export function estimate(
  engines: readonly EngineOut[],
  extra: readonly string[],
  pages: number,
): { credits: number; time: string; sample: boolean } {
  const chosen = engines.filter((e) => extra.includes(e.key));
  const credits = chosen.reduce((n, e) => n + e.credits * pages, 0);
  const secs = chosen.map((e) => e.secondsPerPage);
  const known = secs.length > 0 && secs.every((s): s is number => s !== null);
  // the engines run side by side, so the slowest one sets the extra time
  const time =
    chosen.length === 0 ? 'none' : known ? minutes(Math.max(...secs.map((s) => s ?? 0)) * pages) : 'not known until an engine is connected';
  return { credits, time, sample: known };
}
