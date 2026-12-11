import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Ok, Text } from '../schema.ts';

// Module 4, Audio: a recording (a tape, or the sound track of a film) becomes words with times, speakers, chapters and named moments.
// One job per file. Every job moves through the states below on the server's own worker, with leases and retries. No speech or speaker engine
// is connected in this build, so words are typed by a person; nothing is ever written down by a machine that did not hear it.

export const AUDIO_STATES = [
  'queued',
  'preparing',
  'improving',
  'transcribing',
  'speakers',
  'joining',
  'needs_review',
  'done',
  'failed',
  'cancelled',
] as const;
export const AudioState = z.enum(AUDIO_STATES);
export type AudioState = z.infer<typeof AudioState>;
export const AUDIO_WORKING: readonly AudioState[] = ['queued', 'preparing', 'improving', 'transcribing', 'speakers', 'joining'];
export const AUDIO_STATE_WORDS: Record<AudioState, string> = {
  queued: 'Waiting',
  preparing: 'Checking the sound',
  improving: 'Improving a copy',
  transcribing: 'Speech to words',
  speakers: 'Who is speaking',
  joining: 'Joining and chapters',
  needs_review: 'Needs a person',
  done: 'Approved',
  failed: 'Stopped',
  cancelled: 'Cancelled',
};
/** The job id of this module: "aud_" and 32 hex digits. */
export const JobId = z.string().regex(/^aud_[0-9a-f]{32}$/);
const Ms = z.number().int().min(0).max(86_400_000);

export const Measures = z.object({
  loudnessDb: z.number().min(-120).max(0),
  peakDb: z.number().min(-120).max(0),
  noiseFloorDb: z.number().min(-120).max(0),
  clipping: z.number().min(0).max(1),
  hum: z.number().min(0).max(1),
  clicksPerMin: z.number().min(0).max(1_000_000),
  silences: z.array(z.object({ fromMs: Ms, toMs: Ms })).max(500),
});
export const Settings = z.object({
  languages: z.array(Text(12).min(2)).max(5).default(['en']),
  speakers: z.boolean().default(true),
  improve: z.enum(['auto', 'off']).default('auto'),
});
export const Catalogue = z.object({
  reference: Text(80).default(''),
  title: Text(200).default(''),
  date: Text(40).default(''),
  place: Text(120).default(''),
  notes: Text(1000).default(''),
});
export type Catalogue = z.infer<typeof Catalogue>;

export const Engine = z.object({ kind: z.enum(['none', 'local', 'paid']), name: z.string(), version: z.string() });
export const Piece = z.object({
  piece: z.number().int(),
  fromMs: z.number().int(),
  toMs: z.number().int().nullable(),
  status: z.enum(['queued', 'done', 'not_connected', 'failed']),
  attempts: z.number().int(),
});
export const JobRow = z.object({
  id: JobId,
  fileId: Id,
  fileName: z.string(),
  batchId: z.string().nullable(),
  status: AudioState,
  /** 0 to 100, from the steps and pieces done. */
  progress: z.number().int(),
  segments: z.number().int(),
  created: z.string(),
  updated: z.string(),
  by: z.string(),
});
export type JobRow = z.infer<typeof JobRow>;
/** What the Studio sees. The simple view gets the same job without the working details. */
export const StudioPart = z.object({
  reason: z.string(),
  attempts: z.number().int(),
  failedStep: AudioState.nullable(),
  measures: Measures.nullable(),
  measuredBy: z.enum(['server', 'browser']).nullable(),
  filtersAsked: z.array(z.string()),
  /** Plain words on what happened at the improving step. */
  improveNote: z.string(),
  pieces: z.array(Piece),
  settings: Settings,
  speech: Engine,
  speakerEngine: Engine,
  filmSoundOnly: z.boolean(),
});
export const Segment = z.object({
  id: z.number().int(),
  fromMs: z.number().int(),
  toMs: z.number().int(),
  /** "S1", "S2" ... or null when nobody said who it is. */
  speaker: z.string().nullable(),
  text: z.string(),
  confidence: z.number().nullable(),
  source: z.enum(['person', 'engine']),
  version: z.number().int(),
  by: z.string(),
});
export type Segment = z.infer<typeof Segment>;
export const Chapter = z.object({ fromMs: z.number().int(), toMs: z.number().int(), title: z.string() });
export type Chapter = z.infer<typeof Chapter>;
export const MARK_KINDS = ['person', 'place', 'date'] as const;
export const Mark = z.object({
  id: z.number().int(),
  kind: z.enum(MARK_KINDS),
  value: z.string(),
  fromMs: z.number().int(),
  toMs: z.number().int(),
  /** The words said in that stretch when it was marked: the evidence. */
  quote: z.string(),
  by: z.string(),
});
export type Mark = z.infer<typeof Mark>;
export const Job = JobRow.extend({
  durationMs: z.number().int().nullable(),
  /** S1 → the name a person gave. */
  speakers: z.record(z.string(), z.string()),
  chapters: z.array(Chapter),
  catalogue: Catalogue.nullable(),
  approvedBy: z.string().nullable(),
  approvedAt: z.string().nullable(),
  list: z.array(Segment),
  marks: z.array(Mark),
  view: z.enum(['simple', 'studio']),
  studio: StudioPart.nullable(),
});
export type Job = z.infer<typeof Job>;
export const Edit = z.object({ old: z.string(), new: z.string(), by: z.string(), at: z.string() });
export const Hit = z.object({
  jobId: JobId,
  fileId: Id,
  fileName: z.string(),
  segmentId: z.number().int(),
  fromMs: z.number().int(),
  toMs: z.number().int(),
  text: z.string(),
});
export type Hit = z.infer<typeof Hit>;

export const StartIn = z.object({
  fileIds: z.array(Id).min(1).max(50),
  settings: Settings.default({ languages: ['en'], speakers: true, improve: 'auto' }),
  catalogue: Catalogue.optional(),
  /** The length the browser measured. Used only when the server cannot read the file's length itself. */
  durationMs: Ms.min(1).optional(),
});
export const SegmentIn = z.object({
  fromMs: Ms,
  toMs: Ms,
  speaker: z
    .string()
    .regex(/^S\d{1,2}$/)
    .nullable()
    .default(null),
  text: Text(2000),
});
export const SegmentPut = SegmentIn.extend({ version: z.number().int().min(1) });
export const ViewIn = z.object({ view: z.enum(['simple', 'studio']).default('simple') });
export const ExportIn = z.object({ format: z.enum(['srt', 'vtt', 'txt', 'json']) });

const JobOut = z.object({ job: Job });
export const audio = {
  jobs: ep('GET', '/api/audio/jobs', z.object({ fileId: Id.optional() }), z.object({ jobs: z.array(JobRow) })),
  start: ep('POST', '/api/audio/jobs', StartIn, z.object({ jobs: z.array(JobRow), batchId: z.string().nullable() })),
  job: ep('GET', '/api/audio/jobs/:id', ViewIn, JobOut),
  cancel: ep('POST', '/api/audio/jobs/:id/cancel', Empty, JobOut),
  retry: ep('POST', '/api/audio/jobs/:id/retry', Empty, JobOut),
  remove: ep('DELETE', '/api/audio/jobs/:id', Empty, Ok),
  measures: ep('POST', '/api/audio/jobs/:id/measures', z.object({ measures: Measures, durationMs: Ms.min(1) }), JobOut),
  addSegment: ep('POST', '/api/audio/jobs/:id/segments', SegmentIn, JobOut),
  putSegment: ep('PUT', '/api/audio/jobs/:id/segments/:seg', SegmentPut, JobOut),
  delSegment: ep('DELETE', '/api/audio/jobs/:id/segments/:seg', Empty, JobOut),
  history: ep('GET', '/api/audio/jobs/:id/segments/:seg/history', Empty, z.object({ edits: z.array(Edit) })),
  speaker: ep('PUT', '/api/audio/jobs/:id/speakers', z.object({ label: z.string().regex(/^S\d{1,2}$/), name: Text(80) }), JobOut),
  chapters: ep(
    'PUT',
    '/api/audio/jobs/:id/chapters',
    z.object({ chapters: z.array(z.object({ fromMs: Ms, toMs: Ms, title: Text(120).min(1) })).max(200) }),
    JobOut,
  ),
  autoChapters: ep(
    'POST',
    '/api/audio/jobs/:id/chapters/rules',
    z.object({ pauseMs: z.number().int().min(500).max(60_000).default(4000) }),
    JobOut,
  ),
  addMark: ep(
    'POST',
    '/api/audio/jobs/:id/marks',
    z.object({ kind: z.enum(MARK_KINDS), value: Text(120).min(1), fromMs: Ms, toMs: Ms }),
    JobOut,
  ),
  delMark: ep('DELETE', '/api/audio/jobs/:id/marks/:mark', Empty, JobOut),
  catalogue: ep('PUT', '/api/audio/jobs/:id/catalogue', Catalogue, JobOut),
  approve: ep('POST', '/api/audio/jobs/:id/approve', Empty, JobOut),
  export: ep('GET', '/api/audio/jobs/:id/export', ExportIn, z.void()),
  search: ep('GET', '/api/audio/search', z.object({ q: Text(200).min(1), fileId: Id.optional() }), z.object({ hits: z.array(Hit) })),
};
