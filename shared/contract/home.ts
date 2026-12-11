import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Ok, Page } from '../schema.ts';
import { OnThisDayItem } from './spaceTools.ts';

const Thumb = z.object({ id: Id, name: z.string() });
const Area = z.object({ count: z.number().int(), thumbs: z.array(Thumb) });
export const Notice = z.object({
  id: Id,
  kind: z.enum(['done', 'restored', 'problem', 'shared', 'credits', 'tape', 'request', 'info']),
  title: z.string(),
  body: z.string(),
  to: z.string(),
  action: z.string(),
  at: Iso,
  read: z.boolean(),
});

/** One thing that happened in the workspace, for the time ribbon on Home. */
export const HomeEvent = z.object({
  id: z.string(),
  kind: z.enum(['added', 'checked', 'person', 'finished']),
  text: z.string(),
  at: Iso,
  to: z.string(),
});
export type HomeEvent = z.infer<typeof HomeEvent>;

export const home = {
  /** The newest things that happened (newest first), and what earlier years hold for today's date when the person may see that. */
  activity: ep(
    'GET',
    '/api/home/activity',
    z.object({}),
    z.object({
      events: z.array(HomeEvent),
      onThisDay: z.object({ date: z.string(), items: z.array(OnThisDayItem) }).nullable(),
    }),
  ),
  summary: ep(
    'GET',
    '/api/home',
    z.object({}),
    z.object({
      sample: z.boolean(),
      blurb: z.string(),
      documents: Area.nullable(),
      photos: Area.nullable(),
      videos: Area.nullable(),
      audio: z.object({ count: z.number().int(), wave: z.array(z.number().min(0).max(1)) }).nullable(),
      tree: z.object({ count: z.number().int(), last: z.string() }).nullable(),
      timelines: z
        .object({
          count: z.number().int(),
          from: z.number().int().nullable(),
          to: z.number().int().nullable(),
          marks: z.array(z.object({ year: z.number().int(), check: z.boolean() })),
        })
        .nullable(),
      waiting: z.array(
        z.object({ id: z.string(), tone: z.enum(['warn', 'working', 'info']), badge: z.string(), text: z.string(), to: z.string() }),
      ),
      recent: z.array(Thumb.extend({ at: Iso })),
      unread: z.number().int(),
    }),
  ),
};

export const notices = {
  list: ep('GET', '/api/notices', Page, z.object({ items: z.array(Notice), unread: z.number().int() })),
  readAll: ep('POST', '/api/notices/read-all', z.object({}), Ok),
  read: ep('POST', '/api/notices/:id/read', z.object({}), Ok),
};
