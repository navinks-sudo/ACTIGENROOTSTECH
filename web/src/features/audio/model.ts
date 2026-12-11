import {
  AUDIO_STATE_WORDS,
  AUDIO_WORKING,
  type AudioState,
  type Job,
  type JobRow,
  type Segment,
} from '../../../../shared/contract/audio.ts';
import { personLabels } from '../../../../shared/audioText.ts';

/** The name to show for a speaker label: the name a person gave, else "Person 1", "Person 2" in the order they first speak. */
export function speakerNames(job: Pick<Job, 'list' | 'speakers'>): Map<string, string> {
  const labels = personLabels([...job.list].sort((a, b) => a.fromMs - b.fromMs));
  return new Map([...labels].map(([k, v]) => [k, job.speakers[k] ?? v]));
}
/** The speaker labels a person can choose: the ones used so far and one new one. */
export function speakerChoices(list: readonly Pick<Segment, 'speaker'>[]): string[] {
  const used = [...new Set(list.map((s) => s.speaker).filter((s): s is string => s !== null))].sort(
    (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
  );
  const next = `S${Math.max(0, ...used.map((s) => Number(s.slice(1)))) + 1}`;
  return used.length >= 99 ? used : [...used, next];
}

/** The job to show for a file: the newest that was not cancelled, else the newest. */
export function pickJob(jobs: readonly JobRow[]): JobRow | null {
  return jobs.find((j) => j.status !== 'cancelled') ?? jobs[0] ?? null;
}
export const working = (s: AudioState): boolean => AUDIO_WORKING.includes(s);

export type StepState = 'done' | 'now' | 'next' | 'stopped';
/** The normal path as a row of steps, for the Studio's progress strip. */
export function steps(
  job: Pick<Job, 'status'> & { studio: { failedStep: AudioState | null } | null },
): { key: AudioState; label: string; state: StepState }[] {
  const path: AudioState[] = ['queued', 'preparing', 'improving', 'transcribing', 'speakers', 'joining', 'needs_review', 'done'];
  const at = job.status === 'failed' ? (job.studio?.failedStep ?? 'queued') : job.status;
  const i = job.status === 'cancelled' ? -1 : path.indexOf(at);
  return path.map((key, n) => ({
    key,
    label: AUDIO_STATE_WORDS[key],
    state: job.status === 'failed' && n === i ? 'stopped' : n < i || (job.status === 'done' && n === i) ? 'done' : n === i ? 'now' : 'next',
  }));
}

/** Where a new stretch should start: at the playhead, or right after the stretch that covers it. */
export function nextStart(list: readonly Pick<Segment, 'fromMs' | 'toMs'>[], atMs: number): number {
  const over = list.find((s) => s.fromMs <= atMs && atMs < s.toMs);
  return Math.max(0, Math.round(over ? over.toMs : atMs));
}
/** A word's place in its stretch, as a time. Word times are not known, so this spreads the words evenly: it is an estimate. */
export function wordTime(s: Pick<Segment, 'fromMs' | 'toMs'>, index: number, count: number): number {
  return Math.round(s.fromMs + ((s.toMs - s.fromMs) * index) / Math.max(1, count));
}
/** The shape of the recording squeezed into `n` bars, for a strip of a given width. */
export function bars(peaks: readonly number[], n: number): number[] {
  if (peaks.length === 0 || n <= 0) return [];
  return Array.from({ length: n }, (_x, i) => {
    const a = Math.floor((i * peaks.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / n));
    return Math.max(...peaks.slice(a, b));
  });
}
export const exportUrl = (jobId: string, format: 'txt' | 'srt' | 'vtt' | 'json'): string =>
  `/api/audio/jobs/${encodeURIComponent(jobId)}/export?format=${format}`;
