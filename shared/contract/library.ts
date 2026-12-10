import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Name, Ok, Page, Text } from '../schema.ts';
import { DocPage } from './studio.ts';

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

/** The four ways one record can be taken out: a spreadsheet, a Word file, a PDF and the family tree file. */
export const EXPORT_FORMATS = ['csv', 'docx', 'pdf', 'ged'] as const;
export const ExportFormat = z.enum(EXPORT_FORMATS);
export type ExportFormat = z.infer<typeof ExportFormat>;
const ExportAsk = z.object({
  format: ExportFormat,
  /** "1" adds the source note (where the file comes from) at the end. */
  notes: z.enum(['0', '1']).default('1'),
  /** "1" lets an Owner include a file that might show someone alive. The tree file never includes people who might be alive. */
  living: z.enum(['0', '1']).default('0'),
  /** PDF only: "1" puts the picture of the file on each page, with the typed words hidden on top so it can be searched. JPEG pictures only. */
  picture: z.enum(['0', '1']).default('0'),
});
export const ExportPreview = z.object({
  format: ExportFormat,
  filename: z.string(),
  /** What the file will hold, as plain text. For Word and PDF it is the words in the order they appear. */
  text: z.string(),
  truncated: z.boolean(),
  pages: z.number().int(),
  /** The tree file only: people included, and people who might be alive and are left out. Null for the other formats. */
  people: z.number().int().nullable(),
  leftOut: z.number().int().nullable(),
});
export type ExportPreview = z.infer<typeof ExportPreview>;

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
  file: ep(
    'GET',
    '/api/files/:id',
    z.object({}),
    // steps: where each page stands in its newest page run (none when the file was never run)
    z.object({ file: FileOut, pages: z.array(PageText), steps: z.array(DocPage).default([]) }),
  ),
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
  /** What an export of this record would hold. Makes no file and asks for no approval. */
  exportPreview: ep('GET', '/api/files/:id/export/preview', ExportAsk, ExportPreview),
  /** The export itself, as a file (a stream, so the answer is not JSON). The server checks the role, the export gate and the living-people rule. */
  exportRecord: ep('GET', '/api/files/:id/export', ExportAsk, z.void()),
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
