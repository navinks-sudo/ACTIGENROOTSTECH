import { z } from 'zod';
import { ep } from '../api.ts';
import { Action, FeatureStatus, Id, Iso, Level, Tag, Text } from '../schema.ts';

export const Block = z.looseObject({ t: z.string() });
export type Block = z.infer<typeof Block>;
export const Outcome = z.enum(['allow', 'limited', 'request', 'deny']);

export const FeatureCard = z.object({
  no: z.number().int(),
  name: z.string(),
  title: z.string(),
  subtitle: z.string(),
  module: z.string(),
  area: z.string(),
  tag: Tag,
  classKey: z.string(),
  classLabel: z.string(),
  route: z.string(),
  s11: z.string(),
  s12: z.string(),
  s13: z.string(),
  archetype: z.string(),
  component: z.string(),
  ai: z.boolean(),
  status: FeatureStatus,
  statusNote: z.string(),
  level: Level,
  levelDetail: z.string(),
});
export type FeatureCard = z.infer<typeof FeatureCard>;

export const Cell = z.object({ role: z.string(), level: Level, detail: z.string(), src: z.string() });
export const Price = z.object({ kind: z.string(), credits: z.number().int(), per: z.string(), label: z.string() });
export const FeatureDetail = z.object({
  feature: FeatureCard,
  blocks: z.array(Block),
  wrong: z.array(z.string()),
  studio: z.object({ title: z.string(), subtitle: z.string(), blocks: z.array(Block) }).nullable(),
  cells: z.array(Cell),
  cls: z.object({ label: z.string(), approver: z.string(), audited: z.string(), privateRule: z.string() }),
  can: z.record(Action, Outcome),
  prices: z.array(Price),
  endpoints: z.array(z.string()),
  engine: z.object({ connected: z.boolean() }),
  pending: z.object({ id: Id, action: z.string() }).nullable(),
});
export type FeatureDetail = z.infer<typeof FeatureDetail>;

export const Counts = z.object({
  built: z.number().int(),
  built_except_ai: z.number().int(),
  not_built: z.number().int(),
  total: z.number().int(),
});
export const JobStatus = z.enum(['not_connected', 'queued', 'running', 'done', 'failed']);
export const OptionValue = z.union([z.string().max(500), z.number(), z.boolean(), z.array(z.string().max(200)).max(50)]);
export const Options = z.record(z.string().max(80), OptionValue).refine((o) => Object.keys(o).length <= 40, 'Too many options');
export const Job = z.object({
  id: Id,
  featureNo: z.number().int(),
  status: JobStatus,
  message: z.string(),
  fileIds: z.array(Id),
  options: Options,
  credits: z.number().int(),
  limited: z.boolean(),
  created: Iso,
  finished: Iso.nullable(),
});
export type Job = z.infer<typeof Job>;
export const Approval = z.object({ id: Id, status: z.string(), approver: z.string(), feature: z.number().int(), action: z.string() });
export const JobOrApproval = z.object({ job: Job.nullable(), approval: Approval.nullable() });

export const ResultBody = z.record(z.string().max(80), z.json());
export const Result = z.object({
  id: Id,
  featureNo: z.number().int(),
  fileId: Id.nullable(),
  page: z.number().int(),
  body: ResultBody,
  source: z.enum(['engine', 'person']),
  state: z.enum(['draft', 'accepted', 'rejected']),
  createdBy: z.string(),
  decidedBy: z.string().nullable(),
  created: Iso,
});
export type Result = z.infer<typeof Result>;

const Family = z.object({ on: z.boolean(), count: z.number().int() });
export const features = {
  family: ep('GET', '/api/space/family-features', z.object({}), Family),
  setFamily: ep('PUT', '/api/space/family-features', z.object({ on: z.boolean() }), Family),
  list: ep('GET', '/api/features', z.object({}), z.object({ features: z.array(FeatureCard), counts: Counts })),
  detail: ep('GET', '/api/features/:n', z.object({}), FeatureDetail),
  runJob: ep('POST', '/api/features/:n/jobs', z.object({ fileIds: z.array(Id).max(50), options: Options.default({}) }), JobOrApproval),
  jobs: ep('GET', '/api/features/:n/jobs', z.object({}), z.object({ jobs: z.array(Job) })),
  saveResult: ep(
    'POST',
    '/api/features/:n/results',
    z.object({ fileId: Id.nullable().default(null), page: z.number().int().min(0).max(100000).default(0), body: ResultBody }),
    z.object({ result: Result.nullable(), approval: Approval.nullable() }),
  ),
  results: ep('GET', '/api/features/:n/results', z.object({ file: Id.optional() }), z.object({ results: z.array(Result) })),
  /** Every tool result about one file, from the tools this person may see, newest first. */
  fileResults: ep('GET', '/api/files/:id/results', z.object({}), z.object({ results: z.array(Result) })),
  exportResults: ep(
    'GET',
    '/api/features/:n/export',
    z.object({}),
    z.object({
      manifest: z.object({ feature: z.number().int(), count: z.number().int(), hiddenFiles: z.number().int(), exportedAt: Iso }),
      results: z.array(Result),
    }),
  ),
  settings: ep('GET', '/api/features/:n/settings', z.object({}), z.object({ values: Options })),
  saveSettings: ep('PUT', '/api/features/:n/settings', z.object({ values: Options }), z.object({ values: Options })),
  decide: ep(
    'POST',
    '/api/features/:n/results/:id/decision',
    z.object({ decision: z.enum(['accept', 'reject']), note: Text(300).default('') }),
    z.object({ result: Result }),
  ),
};
