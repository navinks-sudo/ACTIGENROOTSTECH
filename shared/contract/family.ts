import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Name, Ok, Text } from '../schema.ts';

// Module 2, the family tree intake: people, places, dates and stated links from a reading result (Module 1's record shape), from typing or a
// list, or from words someone said (Module 4's transcript shape). Everything is a suggestion until a person accepts it; nothing enters the tree
// before that. The understanding is done by fixed, written rules (RULES_ENGINE), not by an AI engine.

/** [left, top, right, bottom] in pixels of the page picture. */
export const Box = z.tuple([z.number().min(0), z.number().min(0), z.number().min(0), z.number().min(0)]);
const Ref = Text(40).min(1);
const DateText = Text(40);

/** One reading result in Module 1's shape. source.file_id must be a file in this space. */
export const RecordIn = z.object({
  doc_type: Text(40).min(1),
  language: Text(12).optional(),
  full_text: Text(20_000).optional(),
  fields: z.array(z.object({ name: Text(60).min(1), value: Text(300), as_written: Text(300).optional(), box: Box.optional() })).max(200),
  source: z.object({ file_id: Id, file: Text(200).optional(), page: z.number().int().min(1).max(100_000).default(1) }),
});
export type RecordIn = z.infer<typeof RecordIn>;
/** One stretch of speech in Module 4's shape (times in milliseconds). */
export const Segment = z.object({
  from_ms: z.number().int().min(0).max(86_400_000),
  to_ms: z.number().int().min(0).max(86_400_000),
  speaker: Text(40).optional(),
  text: Text(2000),
  confidence: z.number().min(0).max(1).optional(),
});
export type Segment = z.infer<typeof Segment>;
export const Segments = z.array(Segment).min(1).max(200);
export const TypedPerson = z.object({ ref: Ref, name: Name, born: DateText.default(''), died: DateText.default('') });
export const TypedLink = z.object({ from: Ref, to: Ref, kind: z.enum(['parent', 'partner']) });
export const JobIn = z.discriminatedUnion('from', [
  z.object({ from: z.literal('record'), record: RecordIn }),
  z.object({
    from: z.literal('typed'),
    persons: z.array(TypedPerson).min(1).max(500),
    relationships: z.array(TypedLink).max(1000).default([]),
  }),
  z.object({ from: z.literal('speech'), segments: Segments, speakerPersonId: Id.nullable().default(null) }),
]);
export type JobIn = z.infer<typeof JobIn>;

/** Where a suggestion was seen: a box on a page of a file, or a stretch of a recording. */
export const Seen = z.object({
  fileId: Id.nullable(),
  fileName: z.string(),
  page: z.number().int().nullable(),
  box: Box.nullable(),
  fromMs: z.number().int().nullable(),
  toMs: z.number().int().nullable(),
  /** The words the suggestion came from, as written or said. */
  quote: z.string(),
});
export type Seen = z.infer<typeof Seen>;
export const Match = z.object({ personId: Id, name: z.string(), born: z.string(), score: z.number(), reasons: z.array(z.string()) });
export type Match = z.infer<typeof Match>;
export const SuggestedPerson = z.object({
  ref: z.string(),
  name: z.string(),
  born: z.string(),
  died: z.string(),
  /** Their part in the record, in plain words ("child", "father", "the speaker"). */
  part: z.string(),
  seen: Seen.nullable(),
  /** People already in the tree who may be the same person. The person chooses; nothing is merged by itself. */
  matches: z.array(Match),
});
export type SuggestedPerson = z.infer<typeof SuggestedPerson>;
export const SuggestedLink = z.object({
  ref: z.string(),
  from: z.string(),
  to: z.string(),
  kind: z.enum(['parent', 'partner']),
  /** Said with "might", "maybe" and the like: if accepted it is kept as a suggested link, not as a fact. */
  uncertain: z.boolean(),
  seen: Seen.nullable(),
});
export type SuggestedLink = z.infer<typeof SuggestedLink>;
export const SuggestedEvent = z.object({
  ref: z.string(),
  person: z.string(),
  title: z.string(),
  year: z.number().int(),
  date: z.string(),
  place: z.string(),
  seen: Seen.nullable(),
});
export type SuggestedEvent = z.infer<typeof SuggestedEvent>;

export const STATUSES = [
  'received',
  'transcribing',
  'understanding',
  'awaiting_confirm',
  'applying',
  'done',
  'failed',
  'cancelled',
] as const;
export const Status = z.enum(STATUSES);
export type Status = z.infer<typeof Status>;
export const RULES_ENGINE = { kind: 'rules', name: 'Simple written rules', version: '1' } as const;
export const Added = z.object({
  people: z.number().int(),
  links: z.number().int(),
  suggestedLinks: z.number().int(),
  events: z.number().int(),
  /** Facts kept beside a person already in the tree, because they disagree with what was there. */
  disagreements: z.number().int(),
  /** Accepted items that could not be saved, each with the reason. */
  skipped: z.array(z.string()),
});
export type Added = z.infer<typeof Added>;
export const Job = z.object({
  id: Id,
  from: z.enum(['record', 'typed', 'speech']),
  status: Status,
  title: z.string(),
  created: Iso,
  by: z.string(),
  segments: z.array(Segment).nullable(),
  persons: z.array(SuggestedPerson),
  links: z.array(SuggestedLink),
  events: z.array(SuggestedEvent),
  /** Sentences or fields the rules did not understand. The person is asked; nothing is guessed. */
  unclear: z.array(z.string()),
  /** Something was said about "my mother" and nobody said who is speaking. */
  needsSpeaker: z.boolean(),
  added: Added.nullable(),
  engine: z.object({ kind: z.string(), name: z.string(), version: z.string() }),
});
export type Job = z.infer<typeof Job>;
export const JobRow = Job.pick({ id: true, from: true, status: true, title: true, created: true, by: true }).extend({
  suggestions: z.number().int(),
});

export const ConfirmIn = z.object({
  persons: z
    .array(
      z.object({
        ref: Ref,
        action: z.enum(['new', 'same', 'reject']),
        /** With "same": the person already in the tree. */
        personId: Id.optional(),
        /** Corrections before saving. */
        name: Name.optional(),
        born: DateText.optional(),
        died: DateText.optional(),
      }),
    )
    .max(500),
  links: z.array(z.object({ ref: Ref, accept: z.boolean() })).max(1000),
  events: z.array(z.object({ ref: Ref, accept: z.boolean() })).max(1000),
});
export type ConfirmIn = z.infer<typeof ConfirmIn>;

export const Glance = z.object({
  people: z.number().int(),
  /** Left out of the counts below because they may be alive and this role sees them hidden. */
  hidden: z.number().int(),
  linked: z.number().int(),
  generations: z.number().int(),
  years: z.object({ from: z.number().int(), to: z.number().int() }).nullable(),
  places: z.array(z.object({ name: z.string(), events: z.number().int(), from: z.number().int(), to: z.number().int() })),
});
export type Glance = z.infer<typeof Glance>;

export const family = {
  jobs: ep('GET', '/api/family/jobs', Empty, z.object({ jobs: z.array(JobRow) })),
  add: ep('POST', '/api/family/jobs', JobIn, z.object({ job: Job })),
  job: ep('GET', '/api/family/jobs/:id', Empty, z.object({ job: Job })),
  /** The person fixed the words that were heard; the rules read them again. */
  transcript: ep('POST', '/api/family/jobs/:id/transcript', z.object({ segments: Segments }), z.object({ job: Job })),
  confirm: ep('POST', '/api/family/jobs/:id/confirm', ConfirmIn, z.object({ job: Job })),
  /** Removes the suggestions. What was already saved to the tree stays. */
  remove: ep('DELETE', '/api/family/jobs/:id', Empty, Ok),
  glance: ep('GET', '/api/family/glance', Empty, Glance),
};
