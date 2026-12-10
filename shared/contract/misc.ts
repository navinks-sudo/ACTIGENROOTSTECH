import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Page, Text, AccountType } from '../schema.ts';

export const misc = {
  history: ep(
    'GET',
    '/api/history',
    Page.extend({ q: Text(60).optional() }),
    z.object({
      rows: z.array(z.object({ seq: z.number().int(), at: Iso, who: z.string(), what: z.string(), target: z.string() })),
      total: z.number().int(),
    }),
  ),
  space: ep(
    'GET',
    '/api/space',
    Empty,
    z.object({
      name: z.string(),
      accountType: AccountType,
      sample: z.boolean(),
      members: z.array(z.object({ id: Id, name: z.string(), roleLabel: z.string() })),
      counts: z.object({ files: z.number().int(), people: z.number().int(), collections: z.number().int(), shares: z.number().int() }),
      usage: z.object({
        usedBytes: z.number().int(),
        limitBytes: z.number().int(),
        usedFiles: z.number().int(),
        limitFiles: z.number().int(),
      }),
    }),
  ),
  exportAll: ep('GET', '/api/export/all', z.object({ living: z.enum(['0', '1']).default('0') }), z.void()),
  exportPreview: ep(
    'GET',
    '/api/export/preview',
    z.object({ living: z.enum(['0', '1']).default('0') }),
    z.object({
      files: z.number().int(),
      people: z.number().int(),
      pages: z.number().int(),
      leftOut: z.number().int(),
      bytes: z.number().int(),
    }),
  ),
};
