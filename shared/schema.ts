import { z } from 'zod';

// Shared by the server and the browser. One place for every shape that crosses the network.
const noControl = (s: string): boolean => !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s);
export const Text = (max: number): z.ZodString => z.string().trim().max(max).refine(noControl, 'Contains characters that are not allowed');
export const Name = Text(120).min(1);
export const Id = z.uuid();
export const Email = z
  .email()
  .max(254)
  .transform((v) => v.trim().toLowerCase());
export const Iso = z.string().max(40);

export const LEVELS = ['Full', 'Limited', 'View only', 'Request approval', 'Hidden'] as const;
export const Level = z.enum(LEVELS);
export type Level = z.infer<typeof Level>;
export const ACTIONS = ['view', 'run', 'correct', 'approve', 'export', 'admin'] as const;
export const Action = z.enum(ACTIONS);
export type Action = z.infer<typeof Action>;
export const RoleKey = z.string().min(1).max(60);
export const AccountType = z.enum(['individual', 'enterprise', 'archives']);
export type AccountType = z.infer<typeof AccountType>;
export const FeatureStatus = z.enum(['built', 'built_except_ai', 'not_built']);
export type FeatureStatus = z.infer<typeof FeatureStatus>;
export const Tag = z.enum(['Ready', 'Preview', 'Later']);

export const Empty = z.object({});
export const Ok = z.object({ ok: z.literal(true) });
export const Page = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});

/** What a refusal looks like. The screen draws the request-access card from it. */
export const Refusal = z.object({
  error: z.string(),
  code: z.string(),
  needs: z.string().optional(),
  approver: z.string().optional(),
  can_request: z.boolean().optional(),
  retry_after: z.number().optional(),
  /** The field a form should mark when the input was not accepted (its key, such as "email"). */
  field: z.string().optional(),
});
export type Refusal = z.infer<typeof Refusal>;

export const Decision = z.object({ level: Level, detail: z.string(), outcome: z.enum(['allow', 'limited', 'request', 'deny']) });
export type Decision = z.infer<typeof Decision>;
