import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Name, Ok, Text } from '../schema.ts';
import { PersonOut } from './people.ts';

// The research desk of the Studio (S5-21, S5-22, S5-23, S5-25): facts with their sources, merging two profiles, proof reports and research projects.
// Nothing here is read or worked out by an engine. Weights come from the kind of source, by a fixed rule that is shown to the person.

export const FIELDS = ['Birth year', 'Birth place', 'Married', 'Lived', 'Name', 'Died', 'Died place', 'Occupation', 'Parents'] as const;
export const Field = z.enum(FIELDS);
export type Field = z.infer<typeof Field>;
export const KINDS = ['original', 'derived', 'caption', 'told'] as const;
export const Kind = z.enum(KINDS);
export type Kind = z.infer<typeof Kind>;
export const KIND_WORDS: Record<Kind, string> = {
  original: 'Original record',
  derived: 'Worked out from another record',
  caption: 'Caption or note',
  told: 'Told or remembered',
};
export const Weight = z.enum(['Strong', 'Fair', 'Weak']);
export type Weight = z.infer<typeof Weight>;
/** How much a kind of source counts, in words. The same rule is written on the page. */
export const WEIGHT_OF: Record<Kind, Weight> = { original: 'Strong', derived: 'Fair', caption: 'Fair', told: 'Weak' };

export const Rules = z.object({ recordsBeatMemory: z.boolean(), originalBeatsDerived: z.boolean(), askBeforeMerging: z.boolean() });
export type Rules = z.infer<typeof Rules>;

const FileRef = z.object({ id: Id, name: z.string() });
export const Fact = z.object({
  id: Id,
  value: z.string(),
  kind: Kind,
  weight: Weight,
  file: FileRef.nullable(),
  /** The file is there but this person may not see it. */
  fileHidden: z.boolean(),
  /** Where in the source: "line 14", "at 0:41". */
  cite: z.string(),
  note: z.string(),
  by: z.string(),
  at: Iso,
});
export type Fact = z.infer<typeof Fact>;
export const Group = z.object({
  field: Field,
  status: z.enum(['single', 'agreed', 'conflict', 'settled', 'both']),
  rows: z.array(Fact),
  /** The person's decision: the fact they accepted, or null evidence when they said both are true. */
  choice: z.object({ evidenceId: Id.nullable(), by: z.string(), at: Iso }).nullable(),
  /** The fact the rules favour while the conflict is open. Only a suggestion. */
  suggested: Id.nullable(),
});
export type Group = z.infer<typeof Group>;
export const Evidence = z.object({
  person: PersonOut,
  /** When this profile was merged into another one, the other one: the old address still leads there. */
  movedTo: Id.nullable(),
  groups: z.array(Group),
  counts: z.object({ facts: z.number().int(), open: z.number().int(), settled: z.number().int() }),
  rules: Rules,
  history: z.array(z.object({ at: Iso, by: z.string(), text: z.string() })),
  may: z.object({ add: z.boolean(), decide: z.boolean(), rules: z.boolean() }),
});
export type Evidence = z.infer<typeof Evidence>;

export const ProofReport = z.object({
  person: PersonOut,
  field: Field,
  question: z.string(),
  sources: z.array(
    z.object({
      letter: z.string(),
      value: z.string(),
      kind: Kind,
      weight: Weight,
      file: FileRef.nullable(),
      fileHidden: z.boolean(),
      cite: z.string(),
    }),
  ),
  analysis: z.string(),
  conclusion: z.string(),
  /** Each part says whether it is still the template's wording or a person's own. */
  edited: z.object({ question: z.boolean(), analysis: z.boolean(), conclusion: z.boolean() }),
  strength: z.enum(['Strong', 'Fair', 'Weak', 'None']),
  checklist: z.array(z.object({ id: z.string(), label: z.string(), ok: z.boolean() })),
  editedBy: z.string().nullable(),
  editedAt: Iso.nullable(),
  checkedBy: z.string().nullable(),
  checkedAt: Iso.nullable(),
  may: z.object({ edit: z.boolean(), check: z.boolean(), download: z.boolean() }),
});
export type ProofReport = z.infer<typeof ProofReport>;

export const Side = z.object({
  id: Id,
  code: z.string(),
  name: z.string(),
  born: z.string(),
  died: z.string(),
  notes: z.string(),
  events: z.number().int(),
  files: z.number().int(),
  spellings: z.number().int(),
  facts: z.number().int(),
  sample: z.boolean(),
});
export type Side = z.infer<typeof Side>;
export const Pair = z.object({ a: Side, b: Side, reasons: z.array(z.string()) });
export const Take = z.enum(['keep', 'remove']);
export const MergeRecord = z.object({
  id: Id,
  keepId: Id,
  keepName: z.string(),
  goneName: z.string(),
  by: z.string(),
  at: Iso,
  undoneBy: z.string().nullable(),
  undoneAt: Iso.nullable(),
});
export type MergeRecord = z.infer<typeof MergeRecord>;

export const Note = z.object({
  id: Id,
  kind: z.enum(['note', 'task']),
  body: z.string(),
  done: z.boolean(),
  personId: Id.nullable(),
  personName: z.string().nullable(),
  by: z.string(),
  at: Iso,
  doneBy: z.string().nullable(),
});
export type Note = z.infer<typeof Note>;
export const ProjectBrief = z.object({
  id: Id,
  name: z.string(),
  question: z.string(),
  people: z.number().int(),
  openConflicts: z.number().int(),
  notes: z.number().int(),
  openTasks: z.number().int(),
  created: Iso,
});
export type ProjectBrief = z.infer<typeof ProjectBrief>;
export const Project = z.object({
  project: ProjectBrief,
  people: z.array(z.object({ id: Id, name: z.string(), born: z.string(), died: z.string(), conflicts: z.number().int() })),
  conflicts: z.array(
    z.object({
      personId: Id,
      personName: z.string(),
      field: Field,
      a: z.object({ value: z.string(), kind: Kind }),
      b: z.object({ value: z.string(), kind: Kind }),
      state: z.enum(['Open', 'Spelling', 'Resolved']),
    }),
  ),
  gapYears: z.number().int(),
  gaps: z.array(
    z.object({
      personId: Id,
      personName: z.string(),
      from: z.object({ year: z.number().int(), title: z.string() }),
      to: z.object({ year: z.number().int(), title: z.string() }),
      years: z.number().int(),
    }),
  ),
  places: z.array(z.object({ place: z.string(), count: z.number().int(), current: z.string().nullable() })),
  notes: z.array(Note),
  missing: z.array(z.object({ personId: Id, name: z.string(), items: z.array(z.string()) })),
  rules: Rules,
  may: z.object({ edit: z.boolean(), delete: z.boolean() }),
});
export type Project = z.infer<typeof Project>;

const Format = z.enum(['pdf', 'docx']);
export const research = {
  evidence: ep('GET', '/api/research/people/:id/evidence', Empty, Evidence),
  addFact: ep(
    'POST',
    '/api/research/people/:id/facts',
    z.object({
      field: Field,
      value: Text(200).min(1),
      kind: Kind,
      fileId: Id.nullable().default(null),
      cite: Text(120).default(''),
      note: Text(500).default(''),
    }),
    z.object({ fact: Fact }),
  ),
  removeFact: ep('DELETE', '/api/research/facts/:id', Empty, Ok),
  /** Accept one fact, say both are true (evidenceId null with both), or reopen the question (neither). */
  decide: ep(
    'POST',
    '/api/research/people/:id/decisions',
    z.object({ field: Field, evidenceId: Id.nullable().default(null), both: z.boolean().default(false) }),
    Evidence,
  ),
  rules: ep('GET', '/api/research/rules', Empty, z.object({ rules: Rules })),
  setRules: ep('PUT', '/api/research/rules', Rules, z.object({ rules: Rules })),

  proof: ep('GET', '/api/research/people/:id/proof', z.object({ field: Field.default('Birth year') }), ProofReport),
  saveProof: ep(
    'PUT',
    '/api/research/people/:id/proof',
    z.object({ field: Field, question: Text(400), analysis: Text(4000), conclusion: Text(1000) }),
    ProofReport,
  ),
  checkProof: ep('POST', '/api/research/people/:id/proof/check', z.object({ field: Field, checked: z.boolean() }), ProofReport),
  proofFile: ep(
    'GET',
    '/api/research/people/:id/proof/download',
    z.object({ field: Field.default('Birth year'), format: Format }),
    z.void(),
  ),

  pairs: ep('GET', '/api/research/duplicates', Empty, z.object({ pairs: z.array(Pair), dismissed: z.number().int() })),
  mergeView: ep(
    'GET',
    '/api/research/merge',
    z.object({ a: Id, b: Id }),
    z.object({ a: Side, b: Side, reasons: z.array(z.string()), rules: Rules, may: z.object({ merge: z.boolean(), dismiss: z.boolean() }) }),
  ),
  merge: ep(
    'POST',
    '/api/research/merge',
    z.object({
      keep: Id,
      remove: Id,
      take: z.object({ name: Take, born: Take, died: Take, notes: Take }),
      confirmed: z.boolean().default(false),
    }),
    z.object({ mergeId: Id, person: PersonOut }),
  ),
  merges: ep('GET', '/api/research/merges', Empty, z.object({ merges: z.array(MergeRecord) })),
  undoMerge: ep('POST', '/api/research/merges/:id/undo', Empty, z.object({ person: PersonOut })),
  notSame: ep('POST', '/api/research/not-same', z.object({ a: Id, b: Id }), Ok),

  projects: ep(
    'GET',
    '/api/research/projects',
    Empty,
    z.object({ projects: z.array(ProjectBrief), may: z.object({ create: z.boolean() }) }),
  ),
  createProject: ep(
    'POST',
    '/api/research/projects',
    z.object({ name: Name, question: Text(300).default('') }),
    z.object({ project: ProjectBrief }),
  ),
  project: ep('GET', '/api/research/projects/:id', z.object({ gap: z.coerce.number().int().min(2).max(100).default(10) }), Project),
  editProject: ep(
    'PATCH',
    '/api/research/projects/:id',
    z.object({ name: Name.optional(), question: Text(300).optional() }),
    z.object({ project: ProjectBrief }),
  ),
  deleteProject: ep('DELETE', '/api/research/projects/:id', Empty, Ok),
  addPerson: ep('POST', '/api/research/projects/:id/people', z.object({ personId: Id }), Ok),
  removePerson: ep('DELETE', '/api/research/projects/:id/people/:pid', Empty, Ok),
  setPlace: ep('PUT', '/api/research/projects/:id/places', z.object({ old: Name, current: Text(120) }), Ok),
  addNote: ep(
    'POST',
    '/api/research/projects/:id/notes',
    z.object({ kind: z.enum(['note', 'task']), body: Text(2000).min(1), personId: Id.nullable().default(null) }),
    z.object({ note: Note }),
  ),
  setNote: ep('PATCH', '/api/research/notes/:id', z.object({ done: z.boolean() }), z.object({ note: Note })),
  removeNote: ep('DELETE', '/api/research/notes/:id', Empty, Ok),
  report: ep('GET', '/api/research/projects/:id/report', z.object({ format: Format }), z.void()),

  /** The workspace's name, for the first-run guide. */
  workspace: ep(
    'GET',
    '/api/workspace',
    Empty,
    z.object({ name: z.string(), sample: z.boolean(), may: z.object({ rename: z.boolean() }) }),
  ),
  rename: ep('PATCH', '/api/workspace', z.object({ name: Name }), z.object({ name: z.string() })),
};
