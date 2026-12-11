// The small decisions the Home screen makes, kept apart from the screen so they can be tested.
import type { Mark } from '../../motion/MarkLine.tsx';
import { dayGroup, lastDays, type DayGroup } from '../../time.ts';

export interface Timeline {
  from: number | null;
  to: number | null;
  marks: readonly { year: number; check: boolean }[];
}

/** The greeting follows the clock of the person looking at the page. */
export const greeting = (hour: number): string => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

/** The dots of the Timelines tile: the first year sits at 5% along the line and the last at 95%. A date that is only "about" is flagged. */
export function timelineMarks(tl: Timeline): Mark[] {
  const from = tl.from ?? 0;
  const span = Math.max(1, (tl.to ?? 0) - from);
  return tl.marks.map((m, i) => ({
    id: `${m.year}-${i}`,
    pct: 5 + ((m.year - from) / span) * 90,
    tag: String(m.year),
    ...(m.check ? { uncertain: true } : {}),
  }));
}

/** The index of the dot nearest to a place on the line (0 to 100). */
export function nearestMark(pcts: readonly number[], at: number): number | null {
  let best: number | null = null;
  pcts.forEach((p, i) => {
    if (best === null || Math.abs(p - at) < Math.abs((pcts[best] ?? 0) - at)) best = i;
  });
  return best;
}

/** Plain words for the dots, for screen readers. */
export function describeTimeline(tl: Timeline): string {
  const years = tl.marks.map((m) => `${m.year}${m.check ? ' (about)' : ''}`).join(', ');
  return tl.from === null || tl.to === null ? 'No dates yet' : `Dates from ${tl.from} to ${tl.to}: ${years}`;
}

export type StepState = 'running' | 'done' | 'notConnected';
export interface UploadRow {
  id: 'save' | 'read' | 'restore' | 'organise';
  label: string;
  state: StepState;
  /** 0 to 100, only where the step really measures something. */
  pct?: number;
}

/** What the three steps of Add anything show for the file being added. Saving is real. Reading, restoring and organising need the AI engine, which is not connected: they say so and never show a made-up result. */
export function uploadRows(saved: boolean, pct: number): UploadRow[] {
  return [
    { id: 'save', label: 'Saving', state: saved ? 'done' : 'running', pct: saved ? 100 : pct },
    { id: 'read', label: 'Reading', state: 'notConnected' },
    { id: 'restore', label: 'Restoring', state: 'notConnected' },
    { id: 'organise', label: 'Organising', state: 'notConnected' },
  ];
}

/** What kind of picture to show for a file about to be added, from what the browser knows before the server has looked at it. */
export function previewKind(mime: string): 'image' | 'audio' | 'video' | 'paper' {
  return mime.startsWith('image/') ? 'image' : mime.startsWith('audio/') ? 'audio' : mime.startsWith('video/') ? 'video' : 'paper';
}

export const sizeText = (n: number): string =>
  n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export interface RibbonEvent {
  id: string;
  kind: 'added' | 'checked' | 'person' | 'finished';
  at: string;
}
export interface RibbonDay<E extends RibbonEvent> {
  /** Local midnight that starts the day. */
  start: number;
  events: E[];
}
/** The last `n` local days, oldest first, each with the events that happened on it (in the order given). */
export function ribbonDays<E extends RibbonEvent>(events: readonly E[], now: number, n = 14): RibbonDay<E>[] {
  const starts = lastDays(now, n);
  return starts.map((start, i) => {
    const end = starts[i + 1] ?? Infinity;
    return { start, events: events.filter((e) => Date.parse(e.at) >= start && Date.parse(e.at) < end) };
  });
}
/** Events under the headings Today, This week and Earlier, in that order, leaving out empty headings. */
export function groupByDay<E extends RibbonEvent>(events: readonly E[], now: number): { group: DayGroup; events: E[] }[] {
  const order: DayGroup[] = ['Today', 'This week', 'Earlier'];
  return order.map((group) => ({ group, events: events.filter((e) => dayGroup(e.at, now) === group) })).filter((g) => g.events.length > 0);
}
