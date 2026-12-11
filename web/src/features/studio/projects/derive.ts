import type { StudioBatch, StudioProject } from '../../../../../shared/contract/studio.ts';

type Kind = StudioProject['kinds'][number];

/** What a file of each kind usually goes through. It describes the kind of work, not a setting someone chose. */
const STEPS: Record<Kind, string[]> = {
  paper: ['Read', 'tag', 'review'],
  text: ['Tag', 'review'],
  photo: ['Restore', 'faces', 'review'],
  tape: ['Denoise', 'transcribe', 'speakers'],
  film: ['Restore', 'understand', 'review'],
};
const KIND_WORD: Record<Kind, string> = { paper: 'Documents', text: 'Documents', photo: 'Photos', tape: 'Audio', film: 'Video' };

/** The steps shown for a project: those of its main kind of file. */
export const stepsFor = (kinds: StudioProject['kinds']): string[] => STEPS[kinds[0] ?? 'paper'];
/** "Documents", "Photos" and so on: the kinds in a project, written for a person. */
export const kindWords = (kinds: StudioProject['kinds']): string =>
  [...new Set(kinds.map((k) => KIND_WORD[k]))].join(', ') || 'No files yet';
/** Share of pages that a person has checked, as a whole percent. */
export const checkedPercent = (p: Pick<StudioProject, 'pages' | 'checkedPages'>): number =>
  p.pages === 0 ? 0 : Math.round((Math.min(p.checkedPages, p.pages) / p.pages) * 100);

export interface Attention {
  id: string;
  text: string;
  action: string;
  to: string;
  tone: 'amber' | 'red' | 'blue';
  icon: 'flag' | 'alert' | 'users';
}
/** The things that need a person, in the order they matter: pages waiting, runs that failed or could not start, people waiting to join. */
export function attentionFrom(projects: readonly StudioProject[], batches: readonly StudioBatch[], waitingToJoin: number): Attention[] {
  const out: Attention[] = [];
  for (const p of projects)
    if (p.draftPages > 0)
      out.push({
        id: `check-${p.id}`,
        text: `${p.name}: ${p.draftPages} ${p.draftPages === 1 ? 'page' : 'pages'} to check`,
        action: 'Review',
        to: '/studio/review',
        tone: 'amber',
        icon: 'flag',
      });
  const failed = batches.filter((b) => b.status === 'failed').length;
  if (failed > 0)
    out.push({
      id: 'failed',
      text: `${failed} ${failed === 1 ? 'run' : 'runs'} did not finish`,
      action: 'Look',
      to: '/studio/review',
      tone: 'red',
      icon: 'alert',
    });
  const stuck = batches.filter((b) => b.status === 'not_connected').length;
  if (stuck > 0)
    out.push({
      id: 'stuck',
      text: `${stuck} ${stuck === 1 ? 'run' : 'runs'} could not start: the reading engine is not connected`,
      action: 'Why',
      to: '/studio/reports',
      tone: 'red',
      icon: 'alert',
    });
  if (waitingToJoin > 0)
    out.push({
      id: 'join',
      text: `${waitingToJoin} ${waitingToJoin === 1 ? 'person is' : 'people are'} waiting to join`,
      action: 'Invite',
      to: '/admin/users/invite',
      tone: 'blue',
      icon: 'users',
    });
  return out;
}

/** A short "how long ago" in the words the page uses: "10 min", "2 h", "Yesterday", then the date. */
export function ago(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const min = Math.max(0, Math.round((nowMs - t) / 60_000));
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h`;
  if (min < 48 * 60) return 'Yesterday';
  return new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

/** The kinds of history entry that say what someone did with the records. Sign-ins and security events stay out of the activity list. */
const SAYS: [prefix: string, words: (target: string) => string][] = [
  ['collection.add', (t) => `created the project ${t}`],
  ['file.add', (t) => `added ${t}`],
  ['file.edit', (t) => `changed the details of ${t}`],
  ['file.remove', (t) => `removed ${t}`],
  ['file.living', (t) => `marked who is shown in ${t}`],
  ['job.start', () => 'started a run'],
  ['page.checked', () => 'checked a page'],
  ['page.saved', () => 'saved a page'],
  ['result.typed', () => 'saved a result by hand'],
  ['approval.asked', () => 'asked for an approval'],
  ['workflow.changed', () => 'changed a workflow'],
  ['export', () => 'exported records'],
  ['share.created', () => 'shared something'],
  ['invite.sent', (t) => `invited ${t}`],
  ['member.added', (t) => `added ${t} to the team`],
  ['person.added', (t) => `added ${t} to the people`],
  ['person.merged', () => 'merged two people'],
];
export function activityWords(action: string, target: string): string | null {
  const hit = SAYS.find(([p]) => action === p || action.startsWith(`${p}.`));
  return hit ? hit[1](target || 'something') : null;
}
export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

export interface PageGroup {
  id: 'waiting' | 'working' | 'person' | 'ready' | 'approved' | 'exported' | 'stopped';
  label: string;
  n: number;
}
const PAGE_GROUPS: [PageGroup['id'], string, string[]][] = [
  ['waiting', 'Waiting to start', ['uploaded']],
  ['working', 'Being worked on', ['checking', 'splitting', 'evaluating', 'restoring', 'reading', 'extracting', 'validating']],
  ['person', 'Needs a person', ['needs_review']],
  ['ready', 'Ready', ['ready']],
  ['approved', 'Approved', ['approved']],
  ['exported', 'Exported', ['exported']],
  ['stopped', 'Stopped', ['failed', 'rejected', 'cancelled']],
];
/** The page-run states in plain words, in the order a page goes through them. Every group is listed, with 0 where no page is. */
export const pageGroups = (states: Readonly<Record<string, number>>): PageGroup[] =>
  PAGE_GROUPS.map(([id, label, keys]) => ({ id, label, n: keys.reduce((n, k) => n + (states[k] ?? 0), 0) }));
