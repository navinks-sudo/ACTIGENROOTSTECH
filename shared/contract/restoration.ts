import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Text } from '../schema.ts';

// Module 3, the restoration engine: measure a page or photo, clean it with safe code steps, measure again, and keep the original when the copy
// is not better. Two views of the same stored result: "simple" (families: the picture, a plain label, See original) and "studio" (measures,
// steps, attempts, warnings, accept, reject, re-run). The server decides which view a person may ask for.

export const Profile = z.enum(['document', 'certificate', 'photo', 'film_frame']);
export type Profile = z.infer<typeof Profile>;
export const RestoreDecision = z.enum(['enhanced', 'skipped', 'kept_original']);
export type RestoreDecision = z.infer<typeof RestoreDecision>;
/** Cleaned: only code steps. Restored with AI: a model changed pixels. Original: skipped or kept. */
export const RestoreLabel = z.enum(['Cleaned', 'Restored with AI', 'Original']);
export type RestoreLabel = z.infer<typeof RestoreLabel>;
export const OPS = ['orient', 'deskew', 'crop', 'flatten_light', 'contrast', 'denoise', 'sharpen', 'colour_cast'] as const;
export const Op = z.enum(OPS);
export type Op = z.infer<typeof Op>;
export const Strength = z.enum(['light', 'normal', 'strong']);
export type Strength = z.infer<typeof Strength>;
export const ResultId = z.string().regex(/^res_[0-9a-f]{32}$/);

/** What the caller passes: a reference, never the bytes. */
export const RestoreRef = z.object({
  file_id: Id,
  page: z.number().int().min(1).max(100_000),
  of: z.enum(['original', 'restored', 'best']),
});
export type RestoreRef = z.infer<typeof RestoreRef>;

/** The problems this build measures itself. A restoration service may name others. */
export const PROBLEM_KEYS = [
  'skew',
  'sideways',
  'blur',
  'noise',
  'contrast',
  'stains',
  'fading',
  'damage',
  'resolution',
  'no_colour',
  'glare',
] as const;
export type ProblemKey = (typeof PROBLEM_KEYS)[number];
export const Problem = z.object({
  key: z.string().max(40),
  /** Plain words for the screen. */
  words: z.string().max(300),
  value: z.number().nullable(),
  over: z.boolean(),
});
export type Problem = z.infer<typeof Problem>;
export const Evaluation = z.object({
  /** null: nothing was measured (no restorer is connected). */
  score: z.number().int().min(0).max(100).nullable(),
  problems: z.array(Problem).max(20),
  measures: z.record(z.string().max(40), z.number()),
});
export type Evaluation = z.infer<typeof Evaluation>;

export const AppliedStep = z.object({
  seq: z.number().int().min(1),
  /** One of OPS for code steps; a restoration service may name its own (repair, colourise). */
  op: z.string().max(40),
  params: z.record(z.string().max(40), z.union([z.number(), z.string().max(80), z.boolean()])),
  engine: z.string().max(80),
  version: z.string().max(40),
  ms: z.number().int().min(0),
  confidence: z.number().min(0).max(1).nullable(),
  /** The setting that was kept; the other tries are listed with kept false. */
  kept: z.boolean(),
  attempt: z.number().int().min(0),
  score: z.number().int().min(0).max(100).nullable(),
});
export type AppliedStep = z.infer<typeof AppliedStep>;
export const EngineInfo = z.object({
  kind: z.enum(['stub', 'browser', 'http']),
  model: z.string().max(80),
  version: z.string().max(40),
});
export type EngineInfo = z.infer<typeof EngineInfo>;
export const Report = z.object({
  before: Evaluation,
  after: Evaluation.nullable(),
  /** How many times a copy was measured. */
  attempts: z.number().int().min(0).max(100),
  steps: z.array(AppliedStep).max(60),
  warnings: z.array(z.string().max(300)).max(20),
  /** Why the original was kept or nothing was changed. Empty when a copy was made. */
  reason: z.string().max(500),
  engine: EngineInfo,
});
export type Report = z.infer<typeof Report>;
export const RestoreOptions = z.object({
  colourise: z.boolean().default(false),
  strength: Strength.default('normal'),
  /** Steps that may be used. Left out: every step the profile allows. */
  ops: z.array(Op).max(OPS.length).optional(),
});
export type RestoreOptions = z.infer<typeof RestoreOptions>;
/** What the Restorer interface gives back (Modules 1 and 5 call it). */
export const RestoreOut = z.object({ ref: RestoreRef, decision: RestoreDecision, label: RestoreLabel, report: Report });
export type RestoreOut = z.infer<typeof RestoreOut>;

export const ReviewState = z.enum(['pending', 'accepted', 'rejected']);
/** The simple view: the picture to show, a plain label, and whether an original is there to see. No scores, steps or model names. */
export const SimpleResult = z.object({
  id: ResultId,
  page: z.number().int(),
  label: RestoreLabel,
  /** Address of the cleaned picture; null when the original is the one shown. */
  image: z.string().nullable(),
  created: Iso,
});
export type SimpleResult = z.infer<typeof SimpleResult>;
export const StudioResult = SimpleResult.extend({
  profile: Profile,
  decision: RestoreDecision,
  source: z.enum(['pipeline', 'browser', 'engine']),
  review: ReviewState.nullable(),
  reviewNote: z.string(),
  reviewedBy: z.string().nullable(),
  by: z.string(),
  report: Report,
  options: RestoreOptions,
});
export type StudioResult = z.infer<typeof StudioResult>;
export const View = z.enum(['simple', 'studio']);

/** What the Restorer interface gives back from evaluate, with the engine that measured it. */
export const EvaluateOut = Evaluation.extend({ engine: EngineInfo });

export const restoration = {
  /** The shown result and, in the Studio view, every result kept for this file (history). */
  results: ep(
    'GET',
    '/api/restoration/files/:id',
    z.object({ view: View.default('simple'), page: z.coerce.number().int().min(1).max(100_000).default(1) }),
    z.object({ view: View, shown: SimpleResult.nullable(), history: z.array(StudioResult) }),
  ),
  /** Restorer.evaluate on the server's restorer (the stub measures nothing). */
  evaluate: ep(
    'POST',
    '/api/restoration/evaluate',
    z.object({ fileId: Id, page: z.number().int().min(1).max(100_000).default(1), profile: Profile }),
    EvaluateOut,
  ),
  /** Restorer.restore on the server's restorer. A result is kept when a real engine answered. */
  run: ep(
    'POST',
    '/api/restoration/run',
    z.object({
      fileId: Id,
      page: z.number().int().min(1).max(100_000).default(1),
      profile: Profile,
      options: RestoreOptions.default({ colourise: false, strength: 'normal' }),
    }),
    z.object({ result: RestoreOut, kept: StudioResult.nullable() }),
  ),
  /** A copy made in the browser with code steps. Raw image body; the report goes in the x-report header. */
  saveCopy: ep('POST', '/api/restoration/files/:id/pages/:page/copies', z.object({}), z.object({ result: StudioResult })),
  image: ep('GET', '/api/restoration/results/:rid/image', z.object({}), z.void()),
  review: ep(
    'POST',
    '/api/restoration/results/:rid/review',
    z.object({ decision: z.enum(['accept', 'reject']), note: Text(500).default('') }),
    z.object({ result: StudioResult }),
  ),
} as const;
/** The copy-saving header: what the browser measured and did, plus the profile and options it used. */
export const CopyHeader = z.object({
  profile: Profile,
  decision: RestoreDecision,
  label: RestoreLabel,
  report: Report,
  options: RestoreOptions,
});
export type CopyHeader = z.infer<typeof CopyHeader>;
