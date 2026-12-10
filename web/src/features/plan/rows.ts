import type { FeatureCard } from '../../../../shared/contract/features.ts';
import type { PlanSummary } from '../../../../shared/contract/plan.ts';
import { isOn, PLAN_ROWS, TIERS, type PlanRow } from '../../../../shared/samplePlan.ts';

/** One line of the Features page: the sample plan's row, what the signed-in role may do with that tool, and whether the sample plan has it on. */
export interface FeatureRow {
  plan: PlanRow;
  /** null if the server did not list this tool for the person: treated as not theirs to open. */
  card: FeatureCard | null;
  on: boolean;
  /** On because a sample add-on was turned on, not because the plan includes it. */
  addon: boolean;
}

export function featureRows(s: PlanSummary, cards: readonly FeatureCard[]): FeatureRow[] {
  const byNo = new Map(cards.map((c) => [c.no, c]));
  const addons = new Set(s.addons);
  return PLAN_ROWS.map((plan) => ({
    plan,
    card: byNo.get(plan.no) ?? null,
    on: isOn(plan, s.planTier, addons),
    addon: addons.has(plan.no) && plan.tier > s.planTier,
  }));
}

export const tierName = (i: number): string => TIERS[i]?.name ?? 'Archive';
export const money = (n: number): string => `$${n}`;
