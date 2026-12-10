import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Iso, Text } from '../schema.ts';

/** The three reading engines a person can choose between. "Standard" is the base one and always does the reading. */
export const ENGINE_KEYS = ['standard', 'handwriting', 'careful'] as const;
export const EngineKey = z.enum(ENGINE_KEYS);
export type EngineKey = z.infer<typeof EngineKey>;

export const EngineOut = z.object({
  key: EngineKey,
  name: z.string(),
  /** One plain line on what it is good at. */
  good: z.string(),
  runs: z.enum(['in_country', 'outside']),
  /** Credits for each page. */
  credits: z.number().int(),
  status: z.enum(['connected', 'not_connected']),
  /** Seconds for one page. Null when it is not known (no engine is connected); sample workspaces carry sample figures. */
  secondsPerPage: z.number().nullable(),
  /** The technical name and version. Only given to an Admin of a Studio or Archives workspace; never to anyone else. */
  technical: z.object({ name: z.string(), version: z.string() }).nullable(),
});
export type EngineOut = z.infer<typeof EngineOut>;

export const EngineSettings = z.object({
  compare: z.boolean(),
  /** Up to three engines run besides the base one. */
  extra: z.array(EngineKey).max(3),
  /** Fields every engine agrees on may skip the human check. */
  skipAgreed: z.boolean(),
  /** The engine picked after the trial, for the rest of the batch. Null keeps the base engine. */
  winner: EngineKey.nullable().catch(null),
});
export type EngineSettings = z.infer<typeof EngineSettings>;

export const CompareField = z.object({
  field: z.string(),
  outputs: z.record(z.string(), z.string()),
  agreed: z.boolean(),
  /** A person has to look: each field the engines disagree on, and agreed ones too unless the owner lets them skip. */
  needsCheck: z.boolean(),
  chosen: z.object({ engine: z.string(), version: z.string(), value: z.string(), by: z.string(), at: Iso }).nullable(),
});
export const ComparePage = z.object({ key: z.string(), fileName: z.string(), page: z.number().int(), fields: z.array(CompareField) });
export const CompareOut = z.object({
  /** True when the outputs are made-up samples (only ever inside a labelled sample workspace). */
  sample: z.boolean(),
  ready: z.boolean(),
  /** Why there is nothing to compare, in plain words. */
  reason: z.string(),
  engines: z.array(EngineKey),
  pages: z.array(ComparePage),
  summary: z.object({ fields: z.number().int(), agreed: z.number().int(), disagree: z.number().int(), chosen: z.number().int() }),
});
export type CompareOut = z.infer<typeof CompareOut>;

export const engines = {
  list: ep(
    'GET',
    '/api/engines',
    Empty,
    z.object({
      engines: z.array(EngineOut),
      sample: z.boolean(),
      connected: z.boolean(),
      may: z.object({ configure: z.boolean(), choose: z.boolean(), technical: z.boolean() }),
    }),
  ),
  settings: ep('GET', '/api/collections/:id/engines', Empty, EngineSettings),
  saveSettings: ep('PUT', '/api/collections/:id/engines', EngineSettings, EngineSettings),
  trial: ep('POST', '/api/collections/:id/engines/trial', Empty, z.object({ started: z.boolean(), message: z.string() })),
  compare: ep('GET', '/api/collections/:id/engines/compare', Empty, CompareOut),
  choose: ep(
    'POST',
    '/api/collections/:id/engines/choose',
    z.object({
      page: Text(120).min(1),
      field: Text(60).min(1),
      engine: z.union([EngineKey, z.literal('edited')]),
      value: Text(500).min(1),
    }),
    CompareOut,
  ),
};
