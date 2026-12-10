import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Ok, Text } from '../schema.ts';

// Studio and platform parts connected in the second Studio pass: who a review item was given to, saved workflows, exports of one project,
// what credits were spent on, and guest passes. Everything here is a real record in this database.

// ---- Review queue: assigning ----
/** Only a result waiting to be accepted, or a typed page waiting for a second look, can be given to someone. An access request is decided by an Admin. */
export const ReviewKind = z.enum(['result', 'page']);
export const ReviewItemRef = z.object({ kind: ReviewKind, id: Text(80).min(1) });
export const Assignment = z.object({
  kind: ReviewKind,
  id: z.string(),
  assignee: Id,
  assigneeName: z.string(),
  by: z.string(),
  at: Iso,
});
export const Assignable = z.object({ id: Id, name: z.string(), roleLabel: z.string(), me: z.boolean() });

// ---- Workflows ----
export const STEP_KINDS = ['upload', 'restore', 'read', 'tags', 'faces', 'review', 'export', 'condition', 'approval', 'notify'] as const;
export const StepKind = z.enum(STEP_KINDS);
const StepId = z.string().regex(/^[a-z0-9]{4,12}$/);
/** A simple condition: when it is true the file goes to another step; when it is not, it carries on to the next one. */
export const StepWhen = z.object({
  field: z.enum(['confidence', 'pages']),
  op: z.enum(['below', 'above']),
  value: z.number().min(0).max(100_000),
  yesTo: StepId.nullable(),
});
export const WorkflowStep = z.object({
  id: StepId,
  kind: StepKind,
  note: Text(120).default(''),
  when: StepWhen.nullable().default(null),
});
export const WorkflowIn = z.object({ name: Text(80).min(1), steps: z.array(WorkflowStep).min(1).max(30) }).superRefine((w, ctx) => {
  const ids = new Set(w.steps.map((s) => s.id));
  if (ids.size !== w.steps.length) ctx.addIssue({ code: 'custom', message: 'Two steps have the same id.' });
  for (const s of w.steps) {
    if ((s.kind === 'condition') !== (s.when !== null)) ctx.addIssue({ code: 'custom', message: 'Only a condition has a "when".' });
    if (s.when?.yesTo && (!ids.has(s.when.yesTo) || s.when.yesTo === s.id))
      ctx.addIssue({ code: 'custom', message: 'A condition must go to another step of this workflow.' });
  }
});
export const WorkflowOut = z.object({
  id: Id,
  name: z.string(),
  steps: z.array(WorkflowStep),
  by: z.string(),
  created: Iso,
  updated: Iso,
});
export type WorkflowStep = z.infer<typeof WorkflowStep>;

// ---- Guest passes ----
export const GuestPass = z.object({
  id: Id,
  label: z.string(),
  guests: z.number().int(),
  joined: z.number().int(),
  expires: Iso,
  state: z.enum(['open', 'full', 'ended', 'stopped']),
  created: Iso.nullable(),
});

export const studio2 = {
  assignments: ep(
    'GET',
    '/api/studio/review/assignments',
    Empty,
    z.object({
      assignments: z.array(Assignment),
      /** People who can open the review queue, so work can be given to them. A Checker sees only themselves. */
      people: z.array(Assignable),
      may: z.object({ assign: z.boolean(), anyone: z.boolean() }),
    }),
  ),
  assign: ep(
    'POST',
    '/api/studio/review/assign',
    // assignee null takes the items back (no one has them)
    z.object({ items: z.array(ReviewItemRef).min(1).max(200), assignee: Id.nullable() }),
    z.object({ changed: z.number().int(), unchanged: z.number().int() }),
  ),

  workflows: ep('GET', '/api/studio/workflows', Empty, z.object({ workflows: z.array(WorkflowOut), may: z.object({ edit: z.boolean() }) })),
  addWorkflow: ep('POST', '/api/studio/workflows', WorkflowIn, z.object({ workflow: WorkflowOut })),
  saveWorkflow: ep('PUT', '/api/studio/workflows/:id', WorkflowIn, z.object({ workflow: WorkflowOut })),
  removeWorkflow: ep('DELETE', '/api/studio/workflows/:id', Empty, Ok),

  creditsByKind: ep(
    'GET',
    '/api/credits/by-kind',
    Empty,
    z.object({
      month: z.string(),
      total: z.number().int(),
      kinds: z.array(z.object({ kind: z.string(), label: z.string(), credits: z.number().int() })),
    }),
  ),

  exportPreview: ep(
    'GET',
    '/api/studio/export/preview',
    z.object({ project: Id, living: z.enum(['0', '1']).default('0') }),
    z.object({
      files: z.number().int(),
      pages: z.number().int(),
      withWords: z.number().int(),
      leftOut: z.number().int(),
      bytes: z.number().int(),
      /** JPEG pictures with typed words: what the searchable PDF with the page picture can hold. */
      pictures: z.number().int(),
    }),
  ),
  exportProject: ep(
    'GET',
    '/api/studio/export',
    z.object({ format: z.enum(['zip', 'csv', 'pdf', 'search']), project: Id, living: z.enum(['0', '1']).default('0') }),
    z.void(),
  ),

  guestPasses: ep(
    'GET',
    '/api/guest-passes',
    Empty,
    // what a guest gets comes from the platform's own settings
    z.object({
      passes: z.array(GuestPass),
      guest: z.object({ credits: z.number().int(), files: z.number().int(), hours: z.number().int() }),
    }),
  ),
  addGuestPass: ep(
    'POST',
    '/api/guest-passes',
    z.object({ label: Text(60).min(1), guests: z.number().int().min(1).max(50), days: z.number().int().min(1).max(30) }),
    // the code is shown once; only a one-way copy is kept
    z.object({ id: Id, code: z.string(), path: z.string(), expires: Iso }),
  ),
  stopGuestPass: ep('DELETE', '/api/guest-passes/:id', Empty, Ok),
};
