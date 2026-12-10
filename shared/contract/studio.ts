import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso } from '../schema.ts';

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

export const StudioOverview = z.object({
  projects: z.array(StudioProject),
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
  /** The last eight days: files in the space at the end of each day, and checks asked for on each day. */
  trend: z.object({ files: z.array(z.number().int()), waiting: z.array(z.number().int()) }),
  /** Running and queued batches first, then the most recent. */
  batches: z.array(StudioBatch),
});
export type StudioOverview = z.infer<typeof StudioOverview>;

export const studio = {
  overview: ep('GET', '/api/studio/overview', Empty, StudioOverview),
};
