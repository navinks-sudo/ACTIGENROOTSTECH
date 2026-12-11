import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Name, Ok, Page, Text } from '../schema.ts';

const DateText = Text(40);
/** The sex a person was recorded with. The tree draws it as a shape (square, circle, diamond), never by colour alone. */
export const SEXES = ['female', 'male', 'unknown'] as const;
export const Sex = z.enum(SEXES);
export type Sex = z.infer<typeof Sex>;
export const PersonOut = z.object({
  id: Id,
  name: z.string(),
  born: z.string(),
  died: z.string(),
  deceased: z.boolean(),
  minor: z.boolean(),
  opened: z.boolean(),
  /** Treated as living: name and dates are hidden from the roles the space chose, and left out of the tree file. */
  living: z.boolean(),
  masked: z.boolean(),
  facePermission: z.boolean(),
  notes: z.string(),
  sample: z.boolean(),
  /** "unknown" for a person this role sees hidden. */
  sex: Sex.default('unknown'),
});
export type PersonOut = z.infer<typeof PersonOut>;
export const LinkOut = z.object({
  id: Id,
  fromId: Id,
  toId: Id,
  kind: z.enum(['parent', 'partner']),
  state: z.enum(['confirmed', 'suggested']),
});
export const EventOut = z.object({
  id: Id,
  personId: Id,
  year: z.number().int(),
  title: z.string(),
  place: z.string(),
  fileId: Id.nullable(),
});
export const PersonDetail = z.object({
  person: PersonOut,
  parents: z.array(PersonOut),
  partners: z.array(PersonOut),
  children: z.array(PersonOut),
  links: z.array(LinkOut),
  events: z.array(EventOut),
  spellings: z.array(z.string()),
  files: z.array(z.object({ id: Id, name: z.string() })),
  /** Photos this person is named in, by a box someone drew around their face. */
  photos: z.array(z.object({ id: Id, name: z.string() })),
  /** Feature 120: the person's picture, cut from a face box (shares of the photo). Null when none was chosen. */
  picture: z.object({ fileId: Id, x: z.number(), y: z.number(), w: z.number(), h: z.number() }).nullable().default(null),
  /** The record or the moment of a recording each link was saved from, when it came from one (family tree intake). */
  linkSources: z.array(
    z.object({
      linkId: Id,
      file: z.object({ id: Id, name: z.string() }).nullable(),
      page: z.number().int().nullable(),
      fromMs: z.number().int().nullable(),
      toMs: z.number().int().nullable(),
      quote: z.string(),
    }),
  ),
});
export const PersonIn = z.object({
  name: Name,
  born: DateText.default(''),
  died: DateText.default(''),
  deceased: z.boolean().default(false),
  minor: z.boolean().default(false),
  notes: Text(2000).default(''),
  // No default, so an edit that leaves it out keeps what was recorded.
  sex: Sex.optional(),
});
export type PersonIn = z.input<typeof PersonIn>;
/** A change to a person: only the fields sent change. No defaults here, so leaving born/died/notes out keeps what was recorded. */
export const PersonPatch = z
  .object({
    name: Name,
    born: DateText,
    died: DateText,
    deceased: z.boolean(),
    minor: z.boolean(),
    notes: Text(2000),
    sex: Sex,
  })
  .partial();
export const SearchOut = z.object({
  people: z.array(z.object({ id: Id, name: z.string(), born: z.string(), why: z.string() })),
  files: z.array(z.object({ id: Id, name: z.string(), kind: z.string() })),
  pages: z.array(z.object({ fileId: Id, fileName: z.string(), page: z.number().int(), snippet: z.string() })),
  events: z.array(z.object({ id: Id, personId: Id, personName: z.string(), year: z.number().int(), title: z.string() })),
  total: z.number().int(),
});
export const ShareOut = z.object({
  id: Id,
  kind: z.enum(['family_link', 'public_page']),
  targetType: z.string(),
  targetId: z.string(),
  created: Iso,
  expires: Iso,
  views: z.number().int(),
  revoked: z.boolean(),
  createdBy: z.string(),
});
export const Item = z.object({
  id: Id,
  featureNo: z.number().int(),
  title: z.string(),
  body: z.string(),
  state: z.string(),
  owner: z.string(),
  created: Iso,
});

export const people = {
  list: ep(
    'GET',
    '/api/people',
    Page.extend({ q: Text(100).optional() }),
    z.object({ people: z.array(PersonOut), total: z.number().int() }),
  ),
  get: ep('GET', '/api/people/:id', Empty, PersonDetail),
  add: ep('POST', '/api/people', PersonIn, z.object({ person: PersonOut })),
  edit: ep('PATCH', '/api/people/:id', PersonPatch, z.object({ person: PersonOut })),
  remove: ep('DELETE', '/api/people/:id', Empty, Ok),
  open: ep('POST', '/api/people/:id/open', z.object({ opened: z.boolean() }), z.object({ person: PersonOut })),
  face: ep('PUT', '/api/people/:id/face', z.object({ allowed: z.boolean() }), z.object({ person: PersonOut })),
  link: ep('POST', '/api/links', z.object({ fromId: Id, toId: Id, kind: z.enum(['parent', 'partner']) }), z.object({ link: LinkOut })),
  unlink: ep('DELETE', '/api/links/:id', Empty, Ok),
  addEvent: ep(
    'POST',
    '/api/people/:id/events',
    z.object({
      year: z.number().int().min(0).max(2200),
      title: Text(200).min(1),
      place: Text(200).default(''),
      fileId: Id.nullable().default(null),
    }),
    z.object({ event: EventOut }),
  ),
  removeEvent: ep('DELETE', '/api/events/:id', Empty, Ok),
  addSpelling: ep('POST', '/api/people/:id/spellings', z.object({ variant: Name }), z.object({ spellings: z.array(z.string()) })),
  removeSpelling: ep('DELETE', '/api/people/:id/spellings', z.object({ variant: Name }), z.object({ spellings: z.array(z.string()) })),
  duplicates: ep(
    'GET',
    '/api/people-duplicates',
    Empty,
    z.object({ pairs: z.array(z.object({ a: PersonOut, b: PersonOut, why: z.string() })) }),
  ),
  merge: ep('POST', '/api/people-merge', z.object({ keep: Id, remove: Id }), z.object({ person: PersonOut })),
  tree: ep('GET', '/api/tree', Empty, z.object({ people: z.array(PersonOut), links: z.array(LinkOut), truncated: z.boolean() })),
  gedcom: ep(
    'GET',
    '/api/tree/gedcom',
    z.object({ living: z.enum(['0', '1']).default('0') }),
    z.object({ text: z.string(), people: z.number().int(), leftOut: z.number().int() }),
  ),
  importGedcom: ep(
    'POST',
    '/api/tree/gedcom',
    z.object({ text: z.string().min(10).max(240_000) }),
    z.object({ people: z.number().int(), links: z.number().int() }),
  ),
  timeline: ep('GET', '/api/timeline', Empty, z.object({ events: z.array(EventOut.extend({ personName: z.string() })) })),
  search: ep('GET', '/api/search', z.object({ q: Text(100).min(2) }), SearchOut),

  shares: ep('GET', '/api/shares', Empty, z.object({ shares: z.array(ShareOut) })),
  addShare: ep(
    'POST',
    '/api/shares',
    z.object({
      kind: z.enum(['family_link', 'public_page']),
      targetType: z.enum(['person', 'file', 'tree']),
      targetId: Text(60),
      days: z.number().int().min(1).max(90).default(14),
    }),
    z.object({ share: ShareOut, link: z.string() }),
  ),
  revokeShare: ep('DELETE', '/api/shares/:id', Empty, Ok),
  openShare: ep(
    'GET',
    '/api/s/:token',
    Empty,
    z.object({
      kind: z.string(),
      title: z.string(),
      person: PersonOut.nullable(),
      file: z.object({ id: Id, name: z.string(), kind: z.string() }).nullable(),
      people: z.array(PersonOut),
      /** A shared Ask answer: the question, the answer and its sources by name. `open` is true only for a file that is itself shared. */
      answer: z
        .object({
          question: z.string(),
          text: z.string(),
          engine: z.string(),
          sources: z.array(z.object({ n: z.number().int(), title: z.string(), open: z.boolean() })),
        })
        .nullable(),
      spaceName: z.string(),
      expires: Iso,
    }),
  ),
  shareFile: ep('GET', '/api/s/:token/file', Empty, z.void()),
  /** A source file of a shared answer, only while that file has a share of its own. */
  shareSource: ep('GET', '/api/s/:token/sources/:n', Empty, z.void()),

  items: ep('GET', '/api/features/:n/items', Empty, z.object({ items: z.array(Item) })),
  addItem: ep(
    'POST',
    '/api/features/:n/items',
    z.object({ title: Text(200).min(1), body: Text(5000).default('') }),
    z.object({ item: Item }),
  ),
  setItem: ep('PATCH', '/api/features/:n/items/:id', z.object({ state: z.enum(['open', 'done', 'archived']) }), z.object({ item: Item })),
  removeItem: ep('DELETE', '/api/features/:n/items/:id', Empty, Ok),
};
