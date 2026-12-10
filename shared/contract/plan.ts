import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Ok } from '../schema.ts';

/**
 * The plan view. DISPLAY ONLY: nothing here changes what a role may do (the role matrix and the server decide that), and nothing is charged.
 * In a sample space the numbers are made up and say so. In a real space only what the app really counts is sent, and the trial is "not connected".
 */
export const Usage = z.object({
  key: z.string(),
  label: z.string(),
  used: z.number(),
  /** null = no limit set. */
  of: z.number().nullable(),
  unit: z.string(),
});
export const PlanSummary = z.object({
  /** True in a sample space: the plan, the trial and the numbers are prepared examples. */
  sample: z.boolean(),
  /** Index of the sample plan in TIERS (shared/samplePlan.ts). */
  planTier: z.number().int(),
  /** Feature numbers turned on as sample add-ons. Always empty in a real space. */
  addons: z.array(z.number().int()),
  /** True when this person may turn add-ons on and off (the same right as the Credits and plan screen). */
  canTurnOn: z.boolean(),
  /** null where no trial exists to count (a real space: billing is not connected). */
  trialDaysLeft: z.number().int().nullable(),
  /** What this space has used this month. Empty when this person may not see it. */
  usage: z.array(Usage),
});
export type PlanSummary = z.infer<typeof PlanSummary>;

export const plan = {
  summary: ep('GET', '/api/plan', Empty, PlanSummary),
  turnOn: ep('POST', '/api/plan/addons', z.object({ featureNo: z.number().int().min(1).max(161) }), Ok),
  turnOff: ep('DELETE', '/api/plan/addons/:n', Empty, Ok),
};
