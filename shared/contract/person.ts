import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso } from '../schema.ts';

/** One line of a person's change history, already written in plain words ("changed the details"). */
export const HistoryRow = z.object({ at: Iso, who: z.string(), mine: z.boolean(), what: z.string() });
export type HistoryRow = z.infer<typeof HistoryRow>;

/** The most records one list export takes. */
export const EXPORT_LIST_MAX = 200;

export const person = {
  /** What was changed on this person, their events and their links. The Owner sees everyone's changes; anyone else sees their own. */
  history: ep('GET', '/api/people/:id/history', Empty, z.object({ rows: z.array(HistoryRow), limitedToYou: z.boolean() })),
  /** A person who cannot see someone who may be alive asks the Owner to show them. The Owner gets a notice; nothing is shown until the Owner says so. */
  askShow: ep('POST', '/api/people/:id/ask-show', Empty, z.object({ already: z.boolean(), owners: z.number().int() })),
  /** The records the person ticked in the Library as one spreadsheet (a list: names, kinds, dates, pages, notes). Not the records' contents. */
  exportList: ep(
    'POST',
    '/api/records/export-list',
    z.object({ ids: z.array(Id).min(1).max(EXPORT_LIST_MAX) }),
    // A role that must ask first gets a 202 with the request, and nothing is exported until the Owner says yes.
    z.union([
      z.object({ filename: z.string(), text: z.string(), count: z.number().int(), leftOut: z.number().int() }),
      z.object({ approval: z.object({ status: z.string() }) }),
    ]),
  ),
};
