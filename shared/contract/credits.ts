import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Ok, RoleKey } from '../schema.ts';
import { Price } from './features.ts';

export const credits = {
  summary: ep(
    'GET',
    '/api/credits',
    z.object({}),
    z.object({
      balance: z.number().int(),
      reserved: z.number().int(),
      available: z.number().int(),
      prices: z.array(Price),
      spentThisMonth: z.number().int(),
      myLimit: z.number().int(),
      limits: z.array(
        z.object({
          subject: z.string(),
          label: z.string(),
          kind: z.enum(['role', 'person']),
          monthly: z.number().int(),
          spent: z.number().int(),
        }),
      ),
      ledger: z.array(
        z.object({
          id: z.number().int(),
          at: Iso,
          kind: z.enum(['grant', 'hold', 'settle', 'release']),
          credits: z.number().int(),
          who: z.string(),
          ref: z.string(),
        }),
      ),
      canChange: z.boolean(),
    }),
  ),
  setLimit: ep(
    'PUT',
    '/api/credits/limits',
    z.object({ subject: z.union([RoleKey, Id]), monthly: z.number().int().min(0).max(1_000_000) }),
    Ok,
  ),
};
