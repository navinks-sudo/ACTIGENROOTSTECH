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
  /** The last eight days: files in the space at the end of each day, and checks asked for on each day. */
  trend: z.object({ files: z.array(z.number().int()), waiting: z.array(z.number().int()) }),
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

/** A batch with the files it holds that this person may see. */
export const StudioBatchDetail = z.object({
  batch: StudioBatch,
  /** The project all its files belong to, when they all belong to one. */
  project: z.object({ id: Id, name: z.string() }).nullable(),
  files: z.array(StudioBatchFile),
  /** Files in the batch this person may not see. */
  hidden: z.number().int(),
});
export type StudioBatchDetail = z.infer<typeof StudioBatchDetail>;

export const studio = {
  overview: ep('GET', '/api/studio/overview', Empty, StudioOverview),
  batch: ep('GET', '/api/studio/batches/:id', Empty, StudioBatchDetail),
};
