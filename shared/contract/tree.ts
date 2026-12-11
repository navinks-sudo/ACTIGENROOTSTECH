import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Ok, Text } from '../schema.ts';
import { LinkOut, PersonIn, PersonOut } from './people.ts';

// The family tree viewer's own calls. The people and links come from people.tree; these add what each card shows, the person each member
// starts the tree with, adding a relative in one step, and the PDF of the picture of the tree the browser drew.

/** What one card on the tree shows besides the name and dates. Everything is counted from real rows; a hidden person gets zeros. */
export const TreeCard = z.object({
  id: Id,
  /** Where they were born, or the first place their events name. Empty when nothing says. */
  place: z.string(),
  /** Files this role may open that their events or links come from. */
  sources: z.number().int(),
  /** Photos this role may open with a box drawn around their face. */
  photos: z.number().int(),
  /** Family tree suggestions still waiting for a yes or no that name this person as a possible match. */
  hints: z.number().int(),
  picture: z.object({ fileId: Id, x: z.number(), y: z.number(), w: z.number(), h: z.number() }).nullable(),
});
export type TreeCard = z.infer<typeof TreeCard>;

export const RELATIONS = ['father', 'mother', 'parent', 'spouse', 'child', 'sibling'] as const;
export const Relation = z.enum(RELATIONS);
export type Relation = z.infer<typeof Relation>;
export const RelativeIn = z
  .object({
    relation: Relation,
    /** Someone already in the tree, or else `person` to add a new one. */
    existingId: Id.optional(),
    person: PersonIn.optional(),
    /** For a child: their other parent, when it is known. */
    otherParentId: Id.optional(),
  })
  .refine((v) => (v.existingId ? 1 : 0) + (v.person ? 1 : 0) === 1, { error: 'Choose someone in the tree or give a new name.' });
export type RelativeIn = z.input<typeof RelativeIn>;

export const tree = {
  cards: ep('GET', '/api/tree/cards', Empty, z.object({ cards: z.array(TreeCard), home: Id.nullable() })),
  /** "Start the tree with …": kept for this member only. Null goes back to the tree's own choice. */
  setHome: ep('PUT', '/api/tree/home', z.object({ personId: Id.nullable() }), Ok),
  /** Adds a father, mother, parent, spouse, child or sibling (a new person or one already in the tree) and the links, in one step. */
  addRelative: ep('POST', '/api/people/:id/relatives', RelativeIn, z.object({ person: PersonOut, links: z.array(LinkOut) })),
  /** The browser sends the JPEG picture of the tree it drew (the body); the answer is that picture as a one-page PDF. */
  pdf: ep('POST', '/api/tree/pdf', z.object({ title: Text(120).default('Family tree') }), z.void()),
};
