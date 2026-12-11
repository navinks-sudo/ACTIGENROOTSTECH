// Time in plain words, in the person's own time zone. Nothing here reads the clock: `now` is always passed in, so it can be tested.
// English only, like the rest of the screens.

const LOCALE = 'en-GB';
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const toMs = (at: string | number | Date): number => (typeof at === 'number' ? at : typeof at === 'string' ? Date.parse(at) : at.getTime());

/** Midnight at the start of the local day that holds `ms`. */
export const startOfDay = (ms: number): number => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
/** Whole local calendar days from `then` to `now` (0 = same day, 1 = yesterday). Safe across clock changes. */
export const daysBetween = (then: number, now: number): number => Math.round((startOfDay(now) - startOfDay(then)) / DAY);

/** "4:10 pm". */
export const clockText = (at: string | number | Date): string =>
  new Date(toMs(at)).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

/**
 * When something happened, the way a person says it, and true to the minute: "just now", "12 minutes ago", "3 hours ago",
 * "yesterday at 4:10 pm", "Tuesday at 9:05 am", "3 Dec", "3 Dec 2025". The future reads "in 5 minutes". An unreadable time gives "".
 */
export function relativeTime(at: string | number | Date, now: number): string {
  const t = toMs(at);
  if (Number.isNaN(t)) return '';
  const diff = t - now;
  const abs = Math.abs(diff);
  // the shared clock moves by whole minutes, so a moment up to a minute "ahead" of it has in fact just happened
  if (abs < 45_000 || (diff > 0 && diff < MIN)) return 'just now';
  if (abs < HOUR) return rtf.format(Math.round(diff / MIN), 'minute');
  const days = daysBetween(t, now);
  if (days === 0 && abs < 6 * HOUR) return rtf.format(Math.round(diff / HOUR), 'hour');
  if (days === 0) return `${diff < 0 ? 'today' : 'later today'} at ${clockText(t)}`;
  if (days === 1) return `yesterday at ${clockText(t)}`;
  if (days === -1) return `tomorrow at ${clockText(t)}`;
  if (days > 1 && days < 7) return `${new Date(t).toLocaleDateString('en-GB', { weekday: 'long' })} at ${clockText(t)}`;
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return new Date(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

// Browsers still report some zones by a city's old name.
const RENAMED: Record<string, string> = {
  Calcutta: 'Kolkata',
  Saigon: 'Ho Chi Minh City',
  Kiev: 'Kyiv',
  Rangoon: 'Yangon',
  Katmandu: 'Kathmandu',
};

/** The name of the person's time zone in words, with its place: "India Standard Time (Kolkata)". */
export function zoneWords(at: number, timeZone?: string): string {
  const zone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const name =
    new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'long' })
      .formatToParts(new Date(at))
      .find((p) => p.type === 'timeZoneName')?.value ?? zone;
  const raw = zone.includes('/') ? (zone.split('/').at(-1) ?? '').replace(/_/g, ' ') : '';
  const place = RENAMED[raw] ?? raw;
  return place && !name.includes(place) ? `${name} (${place})` : name;
}

/** The exact moment, for the tooltip: "Thursday 11 December 2026, 4:10:05 pm, India Standard Time (Kolkata)". */
export function exactTime(at: string | number | Date): string {
  const t = toMs(at);
  if (Number.isNaN(t)) return '';
  const d = new Date(t);
  const day = d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }).toLowerCase();
  return `${day}, ${time}, ${zoneWords(t)}`;
}
/** The machine form of the same moment, with its offset: "2026-12-11T10:40:05.000Z". */
export const isoTime = (at: string | number | Date): string => {
  const t = toMs(at);
  return Number.isNaN(t) ? '' : new Date(t).toISOString();
};

/** "Thursday 11 December". */
export const longDay = (at: number): string => new Date(at).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });

/** How far through the local day it is, from 0 (midnight) to 1 (the next midnight). */
export const dayFraction = (now: number): number => (now - startOfDay(now)) / DAY;

/** The part of the day in words, for screen readers and the arc's colour. */
export function dayPart(now: number): 'night' | 'dawn' | 'morning' | 'afternoon' | 'evening' {
  const h = new Date(now).getHours();
  return h < 5 ? 'night' : h < 7 ? 'dawn' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 21 ? 'evening' : 'night';
}

export type DayGroup = 'Today' | 'This week' | 'Earlier';
/** Which heading a moment falls under: today, the six days before it, or earlier. */
export function dayGroup(at: string | number, now: number): DayGroup {
  const d = daysBetween(toMs(at), now);
  return d <= 0 ? 'Today' : d < 7 ? 'This week' : 'Earlier';
}

/** The local start of each of the last `n` days, oldest first; the last one is today. */
export const lastDays = (now: number, n: number): number[] => {
  const today = new Date(startOfDay(now));
  return Array.from({ length: n }, (_x, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (n - 1 - i));
    return d.getTime();
  });
};
