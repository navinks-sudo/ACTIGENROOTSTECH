import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Ok } from '../schema.ts';

// Module 5, photos and album pages. An album page is cut into photos by a person drawing rectangles (finding them by itself needs an engine,
// which is not connected); each rectangle becomes a photo of its own and the page itself is never changed. A photo has a caption and tags a
// person types. Boxes are shares of the picture (0 to 1), like face boxes.

export const MAX_CUTS = 40;
export const MAX_TAGS = 30;
const Share = z.number().min(0).max(1);
const inside = (b: { x: number; y: number; w: number; h: number }): boolean => b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9;

export const AlbumPhoto = z.object({
  id: Id,
  /** The photo cut from the page: a file of its own. */
  fileId: Id,
  name: z.string(),
  x: Share,
  y: Share,
  w: Share,
  h: Share,
  by: z.string(),
  at: Iso,
});
export type AlbumPhoto = z.infer<typeof AlbumPhoto>;
export const AlbumOut = z.object({
  photos: z.array(AlbumPhoto),
  /** needs_review: no photo has been cut from this page yet, so a person draws the rectangles. */
  state: z.enum(['needs_review', 'done']),
  max: z.number().int(),
});
export type AlbumOut = z.infer<typeof AlbumOut>;
export const CutIn = z
  .object({ photoFileId: Id, x: Share, y: Share, w: Share.min(0.02), h: Share.min(0.02) })
  .refine(inside, 'The rectangle must be inside the page.');

export const Tag = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^<>]+$/, 'A tag cannot hold < or >.');
export const PhotoInfo = z.object({
  caption: z.string(),
  tags: z.array(z.string()),
  /** The album page this photo was cut from, if it was. */
  albumId: Id.nullable(),
});
export type PhotoInfo = z.infer<typeof PhotoInfo>;
export const PhotoInfoIn = z.object({
  caption: z.string().trim().max(500),
  tags: z.array(Tag).max(MAX_TAGS),
});

export const photos = {
  album: ep('GET', '/api/files/:id/album', Empty, AlbumOut),
  cut: ep('POST', '/api/files/:id/album', CutIn, z.object({ photo: AlbumPhoto })),
  uncut: ep('DELETE', '/api/album-photos/:id', Empty, Ok),
  info: ep('GET', '/api/files/:id/photo', Empty, PhotoInfo),
  saveInfo: ep('PUT', '/api/files/:id/photo', PhotoInfoIn, PhotoInfo),
  /** A file sent as a photo that is really a document (or the other way round). */
  kind: ep('POST', '/api/files/:id/kind', z.object({ kind: z.enum(['photo', 'paper']) }), z.object({ kind: z.enum(['photo', 'paper']) })),
  /** The space's switch for faces: off means no boxes are drawn or shown on any photo. */
  facesRule: ep('GET', '/api/space/faces', Empty, z.object({ allowed: z.boolean() })),
  setFacesRule: ep('PUT', '/api/space/faces', z.object({ allowed: z.boolean() }), z.object({ allowed: z.boolean() })),
};
