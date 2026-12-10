import type { WorkflowStep } from '../../../../../shared/contract/studio2.ts';

type Kind = WorkflowStep['kind'];
/** The ten steps a workflow can hold, in the order the palette shows them. */
export const STEP_KINDS: readonly { kind: Kind; label: string; hint: string }[] = [
  { kind: 'upload', label: 'Upload', hint: 'Files come in.' },
  { kind: 'restore', label: 'Restoration', hint: 'Clean up a picture.' },
  { kind: 'read', label: 'Reading', hint: 'Turn a picture of a page into words.' },
  { kind: 'tags', label: 'Tags', hint: 'Find names, places and dates.' },
  { kind: 'faces', label: 'Faces', hint: 'Find faces in photos.' },
  { kind: 'review', label: 'Review', hint: 'A person checks the result.' },
  { kind: 'export', label: 'Export', hint: 'Send it out as a file.' },
  { kind: 'condition', label: 'Condition', hint: 'Go one way or the other.' },
  { kind: 'approval', label: 'Approval', hint: 'A person says yes before it goes on.' },
  { kind: 'notify', label: 'Notify', hint: 'Tell someone.' },
];
export const stepLabel = (kind: Kind): string => STEP_KINDS.find((k) => k.kind === kind)?.label ?? kind;
/** Steps that need the reading engine to do their work. */
export const NEEDS_ENGINE: ReadonlySet<Kind> = new Set<Kind>(['restore', 'read', 'tags', 'faces']);

/** A short id, the same shape the server checks for. */
export const newStepId = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 8);

export const newStep = (kind: Kind): WorkflowStep => ({
  id: newStepId(),
  kind,
  note: '',
  when: kind === 'condition' ? { field: 'confidence', op: 'below', value: 80, yesTo: null } : null,
});
