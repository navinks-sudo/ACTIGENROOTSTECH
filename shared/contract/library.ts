import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Name, Ok, Page, Text } from '../schema.ts';

export const FileOut = z.object({
  id: Id,
  name: z.string(),
  ext: z.string(),
  mime: z.string(),
  kind: z.enum(['paper', 'photo', 'tape', 'film', 'text']),
  size: z.number().int(),
  living: z.enum(['yes', 'no', 'unsure', 'opened']),
  scan: z.enum(['clean', 'not_scanned']),
  pages: z.number().int(),
  collectionId: Id.nullable(),
  note: z.string(),
  created: Iso,
  sample: z.boolean(),
});
export type FileOut = z.infer<typeof FileOut>;
export const Collection = z.object({ id: Id, name: z.string(), files: z.number().int() });
export const PageText = z.object({
  page: z.number().int(),
  text: z.string(),
  state: z.enum(['draft', 'checked']),
  by: z.string(),
  at: Iso,
});
export const Quota = z.object({
  usedBytes: z.number().int(),
  usedFiles: z.number().int(),
  limitBytes: z.number().int(),
  limitFiles: z.number().int(),
});

export const library = {
  files: ep(
    'GET',
    '/api/files',
    Page.extend({
      collection: Id.optional(),
      q: Text(100).optional(),
      kind: z.enum(['paper', 'photo', 'tape', 'film', 'text']).optional(),
    }),
    z.object({ files: z.array(FileOut), total: z.number().int(), quota: Quota }),
  ),
  file: ep('GET', '/api/files/:id', z.object({}), z.object({ file: FileOut, pages: z.array(PageText) })),
  upload: ep('POST', '/api/features/:n/upload', z.object({}), z.object({ file: FileOut })),
  content: ep('GET', '/api/files/:id/content', z.object({ inline: z.enum(['0', '1']).default('1') }), z.void()),
  savePage: ep('PUT', '/api/files/:id/pages/:page', z.object({ text: z.string().max(100_000) }), z.object({ page: PageText })),
  checkPage: ep('POST', '/api/files/:id/pages/:page/check', z.object({}), z.object({ page: PageText })),
  history: ep(
    'GET',
    '/api/files/:id/pages/:page/versions',
    z.object({}),
    z.object({ versions: z.array(z.object({ text: z.string(), by: z.string(), at: Iso })) }),
  ),
  edit: ep(
    'PATCH',
    '/api/files/:id',
    z.object({ note: Text(500).optional(), collectionId: Id.nullable().optional() }),
    z.object({ file: FileOut }),
  ),
  living: ep('POST', '/api/files/:id/living', z.object({ living: z.enum(['yes', 'no', 'unsure', 'opened']) }), z.object({ file: FileOut })),
  collections: ep('GET', '/api/collections', z.object({}), z.object({ collections: z.array(Collection) })),
  addCollection: ep('POST', '/api/collections', z.object({ name: Name }), z.object({ collection: Collection })),
  remove: ep('DELETE', '/api/files/:id', z.object({}), Ok),
};
