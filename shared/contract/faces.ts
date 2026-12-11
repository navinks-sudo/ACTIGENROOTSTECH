import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Name, Ok } from '../schema.ts';

// Faces named by hand on a photo. A box is kept as shares of the picture (0 to 1), so it stays in place at any size the picture is shown.
// Nothing here finds a face by itself: that needs the AI engine, which is not connected.

export const MIN_SIDE = 0.02;
export const MAX_BOXES = 60;
const Share = z.number().min(0).max(1);
/** A little room for rounding, so a box drawn right to the edge is still inside. */
const inside = (b: { x: number; y: number; w: number; h: number }): boolean => b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9;

export const FaceTag = z.object({
  id: Id,
  personId: Id,
  /** As this role may see it: someone who might be alive shows as the word the space uses for them. */
  name: z.string(),
  x: Share,
  y: Share,
  w: Share,
  h: Share,
  by: z.string(),
  at: Iso,
});
export type FaceTag = z.infer<typeof FaceTag>;
export const FaceIn = z
  .object({
    x: Share,
    y: Share,
    w: Share.min(MIN_SIDE),
    h: Share.min(MIN_SIDE),
    /** An existing person, or a new name (which adds a person to the space). One of the two. */
    personId: Id.optional(),
    newName: Name.optional(),
    /** For a new name only: the person (or their family) agreed to have their face named. Only someone who may record that can say so. */
    agreed: z.boolean().default(false),
  })
  .refine(inside, 'The box must be inside the picture.')
  .refine((b) => !b.personId !== !b.newName, 'Choose a person or type a new name.');

export const FaceEvent = z.object({ action: z.enum(['named', 'removed']), name: z.string(), by: z.string(), at: Iso });
export type FaceEvent = z.infer<typeof FaceEvent>;

export const faces = {
  /** allowed: false when the space has switched faces off; then no boxes are listed. */
  list: ep(
    'GET',
    '/api/files/:id/faces',
    Empty,
    z.object({ tags: z.array(FaceTag), max: z.number().int(), allowed: z.boolean().default(true) }),
  ),
  /** Every box named and removed on this photo, oldest first (from the audit trail, so a removed name is still accounted for). */
  history: ep('GET', '/api/files/:id/faces/history', Empty, z.object({ events: z.array(FaceEvent) })),
  /** Feature 120: the person's picture is the box drawn around their face (no new image is made). Null takes it away. */
  picture: ep('PUT', '/api/people/:id/picture', z.object({ tagId: Id.nullable() }), Ok),
  /** On request: every face box of this person and their picture are deleted, and face permission is switched off. */
  forget: ep('DELETE', '/api/people/:id/face-data', Empty, z.object({ deletedBoxes: z.number().int(), deletedPicture: z.boolean() })),
  add: ep('POST', '/api/files/:id/faces', FaceIn, z.object({ tag: FaceTag })),
  remove: ep('DELETE', '/api/faces/:id', Empty, Ok),
};
