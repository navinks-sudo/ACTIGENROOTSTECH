// The words of Module 3's Studio view that do not need a screen: the profile names and the workflow read stage by stage from a stored result.
import type { Profile, StudioResult } from '../../../../../shared/contract/restoration.ts';
import type { PipelineStep } from '../../../motion/PipelineSteps.tsx';

export const PROFILES: readonly (readonly [Profile, string])[] = [
  ['document', 'Page'],
  ['certificate', 'Certificate'],
  ['photo', 'Photo'],
  ['film_frame', 'Film frame'],
];

/** The workflow of the specification, stage by stage, read from a stored result. */
export function stagesOf(r: StudioResult | null, running: boolean): PipelineStep[] {
  const names = ['Identify', 'Measure', 'Plan', 'Try settings', 'Measure again', 'Decide', 'Keep'];
  if (running) return names.map((label, i) => ({ id: label, label, state: i === 0 ? 'running' : 'waiting' }));
  if (!r) return names.map((label) => ({ id: label, label, state: 'waiting' }));
  const rep = r.report;
  const skipped = r.decision === 'skipped';
  const tried = rep.steps.length;
  return [
    { id: 'id', label: names[0] ?? '', state: 'done', detail: PROFILES.find(([p]) => p === r.profile)?.[1] ?? r.profile },
    {
      id: 'ev',
      label: names[1] ?? '',
      state: rep.before.score === null ? 'notConnected' : 'done',
      detail: `Score ${rep.before.score ?? 'not measured'}`,
    },
    {
      id: 'pl',
      label: names[2] ?? '',
      state: skipped ? 'skipped' : 'done',
      detail: skipped ? 'Good already' : `${new Set(rep.steps.map((s) => s.op)).size} steps chosen`,
    },
    { id: 'tu', label: names[3] ?? '', state: skipped ? 'skipped' : 'done', detail: `${tried} tries, ${rep.attempts} of 8 measurements` },
    { id: 're', label: names[4] ?? '', state: skipped ? 'skipped' : 'done', detail: `Score ${rep.after?.score ?? 'not measured'}` },
    {
      id: 'de',
      label: names[5] ?? '',
      state: 'done',
      detail: r.decision === 'enhanced' ? `${r.label}: at least 5 points better and safe` : rep.reason || 'Original kept',
    },
    {
      id: 'ke',
      label: names[6] ?? '',
      state: 'done',
      detail: r.image ? 'Copy kept beside the original' : 'Nothing new to keep; original unchanged',
    },
  ];
}
