import { z } from 'zod';
import { ep } from '../api.ts';

/** One canvas board, as sample data: the part that is the page itself, as a small tree (text, or {t: tag, a: attributes, c: children}). */
export const Board = z.object({
  id: z.string(),
  title: z.string(),
  w: z.number().int(),
  h: z.number().int(),
  shell: z.enum(['side', 'rail', 'bare']),
  rootClass: z.string(),
  rootStyle: z.string(),
  navOn: z.string(),
  mainClass: z.string(),
  mainStyle: z.string(),
  topbar: z.unknown().optional(),
  rail: z.unknown().optional(),
  main: z.array(z.unknown()),
  after: z.array(z.unknown()),
});
export type Board = z.infer<typeof Board>;

export const boards = {
  /** A board that is the page of one feature (S11, S12, S13): the same refusal as the feature itself. */
  forFeature: ep('GET', '/api/features/:n/board', z.object({ series: z.enum(['S11', 'S12', 'S13']).default('S11') }), Board),
  /** Any other board, for a signed-in person. */
  get: ep('GET', '/api/boards/:id', z.object({}), Board),
  /** The boards a signed-out visitor may see: landing, sign-in, first run. */
  open: ep('GET', '/api/open/boards/:id', z.object({}), Board),
};
