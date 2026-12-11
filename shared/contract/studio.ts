import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Text } from '../schema.ts';

/** One project of the Studio is one collection of files. Everything here is counted from the real records of the space. */
export const StudioProject = z.object({
  id: Id,
  name: z.string(),
  files: z.number().int(),
  pages: z.number().int(),
  /** Pages a person has checked, and pages still waiting for a check. */
  checkedPages: z.number().int(),
  draftPages: z.number().int(),
  /** The kinds of file in it, most common first. */
  kinds: z.array(z.enum(['paper', 'photo', 'tape', 'film', 'text'])),
  /** The person who added most of its files. */
  lead: z.string().nullable(),
  lastAdded: Iso.nullable(),
  /** The newest file added, or page typed or checked, in it. */
  lastActivity: Iso.nullable(),
  /** The newest picture file in it that this person may see, for the picture views. */
  cover: Id.nullable(),
});
export type StudioProject = z.infer<typeof StudioProject>;

/** A batch is one run of one feature over some files. */
export const StudioBatch = z.object({
  id: Id,
  featureNo: z.number().int(),
  featureName: z.string(),
  status: z.enum(['not_connected', 'queued', 'running', 'done', 'failed']),
  files: z.number().int(),
  message: z.string(),
  created: Iso,
  finished: Iso.nullable(),
});
export type StudioBatch = z.infer<typeof StudioBatch>;

/** One person of the workspace and what they have done, counted from the records. */
export const StudioPerson = z.object({
  id: Id,
  name: z.string(),
  roleLabel: z.string(),
  /** Files this person added that the viewer may see. */
  filesAdded: z.number().int(),
  /** Pages this person last typed or saved. */
  pagesTyped: z.number().int(),
});
export type StudioPerson = z.infer<typeof StudioPerson>;

export const StudioOverview = z.object({
  projects: z.array(StudioProject),
  people: z.array(StudioPerson),
  /** Files that are not in any project. */
  unsorted: z.number().int(),
  totals: z.object({
    files: z.number().int(),
    pages: z.number().int(),
    checkedPages: z.number().int(),
    draftPages: z.number().int(),
    /** Pages and results a person has asked to be checked and nobody has yet. */
    waiting: z.number().int(),
    running: z.number().int(),
    queued: z.number().int(),
    notConnected: z.number().int(),
  }),
  /** The last fourteen days: files in the space at the end of each day, and checks asked for on each day. */
  trend: z.object({ files: z.array(z.number().int()), waiting: z.array(z.number().int()) }),
  /** How many pages stand in each page-run state now (the newest run of each page). States with no pages are left out. */
  pageStates: z.record(z.string(), z.number().int()),
  /** Running and queued batches first, then the most recent. */
  batches: z.array(StudioBatch),
});
export type StudioOverview = z.infer<typeof StudioOverview>;

/** One file of a batch, with how far a person has checked its pages. */
export const StudioBatchFile = z.object({
  id: Id,
  name: z.string(),
  kind: z.enum(['paper', 'photo', 'tape', 'film', 'text']),
  mime: z.string(),
  pages: z.number().int(),
  checkedPages: z.number().int(),
  draftPages: z.number().int(),
});
export type StudioBatchFile = z.infer<typeof StudioBatchFile>;

/**
 * Where one page stands. Normal path: uploaded, checking, splitting, evaluating, restoring, reading, extracting, validating,
 * needs_review (or straight to ready), ready, approved, exported. Side roads: failed (retries used up), rejected (unsafe or
 * unreadable), cancelled.
 */
export const PAGE_STATES = [
  'uploaded',
  'checking',
  'splitting',
  'evaluating',
  'restoring',
  'reading',
  'extracting',
  'validating',
  'needs_review',
  'ready',
  'approved',
  'exported',
  'failed',
  'rejected',
  'cancelled',
] as const;
export const PageState = z.enum(PAGE_STATES);
export type PageState = z.infer<typeof PageState>;
/** Each state in plain words, for screens and messages. */
export const PAGE_STATE_WORDS: Record<PageState, string> = {
  uploaded: 'Waiting to start',
  checking: 'Checking the file',
  splitting: 'Finding the page',
  evaluating: 'Measuring quality',
  restoring: 'Cleaning',
  reading: 'Reading',
  extracting: 'Finding names and dates',
  validating: 'Checking project rules',
  needs_review: 'Needs a person',
  ready: 'Ready to approve',
  approved: 'Approved',
  exported: 'Exported',
  failed: 'Stopped by a problem',
  rejected: 'Not accepted',
  cancelled: 'Cancelled',
};
/** The steps a worker is still doing (or will do) for a page. */
export const WORKING_STATES: readonly PageState[] = [
  'uploaded',
  'checking',
  'splitting',
  'evaluating',
  'restoring',
  'reading',
  'extracting',
  'validating',
];

/** One page of one file in one run. */
export const DocPage = z.object({
  id: Id,
  jobId: Id,
  fileId: Id,
  page: z.number().int(),
  state: PageState,
  /** Plain words: why it is where it is (a problem, a Not connected step, a note from a person who sent it back). */
  reason: z.string(),
  attempts: z.number().int(),
  /** When the next try is due, while waiting after a temporary problem. */
  retryAt: Iso.nullable(),
  /** The step a failed page stopped at; Retry starts again there. */
  failedStep: PageState.nullable(),
  /** The original page was used: no restorer is connected, it could not be reached, or its copy was not better. The reason says which. */
  notCleaned: z.boolean(),
  /** Whether a quality measure was saved for this page: by the restoring engine, in the browser, or not at all. */
  measured: z.enum(['engine', 'browser', 'not_measured']).nullable(),
  /** Where the text came from: a person typed it, or it was taken from the text inside the file. Null while there is none. */
  source: z.enum(['person', 'file_text']).nullable(),
  blank: z.boolean(),
  /** Project rules the text did not meet. */
  ruleFailures: z.array(z.string()),
  settingsVersion: z.string(),
  updated: Iso,
});
export type DocPage = z.infer<typeof DocPage>;

/** A batch with the files it holds that this person may see. */
export const StudioBatchDetail = z.object({
  batch: StudioBatch,
  /** The project all its files belong to, when they all belong to one. */
  project: z.object({ id: Id, name: z.string() }).nullable(),
  files: z.array(StudioBatchFile),
  /** Files in the batch this person may not see. */
  hidden: z.number().int(),
  /** Each page of the files this person may see, when the batch was started as a page run. Empty for older batches. */
  pages: z.array(DocPage),
  /** Whether this person may retry and cancel pages. */
  may: z.object({ run: z.boolean() }),
});
export type StudioBatchDetail = z.infer<typeof StudioBatchDetail>;

export const studio = {
  overview: ep('GET', '/api/studio/overview', Empty, StudioOverview),
  batch: ep('GET', '/api/studio/batches/:id', Empty, StudioBatchDetail),
  /** Starts a page run over some files. An Idempotency-Key header makes a repeat of the same request give back the same batch. */
  startRun: ep(
    'POST',
    '/api/studio/runs',
    z.object({ fileIds: z.array(Id).min(1).max(500) }),
    z.object({ batch: StudioBatch, pages: z.number().int(), reused: z.boolean() }),
  ),
  /** Failed pages start again at the step they stopped at. */
  retryPages: ep(
    'POST',
    '/api/studio/batches/:id/retry',
    z.object({ pageIds: z.array(Id).min(1).max(1000) }),
    z.object({ changed: z.number().int() }),
  ),
  /** Stops pages that are waiting or being worked on. No page ids means every page that can still be stopped. */
  cancelPages: ep(
    'POST',
    '/api/studio/batches/:id/cancel',
    z.object({ pageIds: z.array(Id).max(1000).optional() }),
    z.object({ changed: z.number().int() }),
  ),
  /** A checker approves a page: its text is marked checked (by a second person) and the page is approved. */
  approvePage: ep('POST', '/api/studio/files/:id/pages/:page/approve', Empty, z.object({ page: DocPage.nullable() })),
  /** A checker sends a page back to the person or queue before them, with a note saying why. */
  sendBack: ep('POST', '/api/studio/files/:id/pages/:page/send-back', z.object({ note: Text(500).min(1) }), z.object({ page: DocPage })),
};
