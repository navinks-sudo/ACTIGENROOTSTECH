import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Page, Text } from '../schema.ts';

/** The catalogue record of a file is a result of this numbered feature ("Catalogue record"). */
export const CATALOGUE_FEATURE = 159;

/** The six fields of a catalogue record, in the order the screen shows them. */
export const RecordFields = z.object({
  title: Text(300),
  date: Text(80),
  creator: Text(200),
  extent: Text(120),
  rights: Text(300),
  reference: Text(60),
});
export type RecordFields = z.infer<typeof RecordFields>;
export const FIELD_LABELS: readonly (readonly [keyof RecordFields, string])[] = [
  ['title', 'Title'],
  ['date', 'Date'],
  ['creator', 'Creator'],
  ['extent', 'Extent'],
  ['rights', 'Rights'],
  ['reference', 'Reference'],
];

/** none: no record yet. draft: a record someone still has to accept. accepted: checked and accepted. */
export const RecordState = z.enum(['none', 'draft', 'accepted']);
/** Why an item is or is not in the public catalogue. */
export const PublicStatus = z.enum(['open', 'not_accepted', 'no_date', 'closed', 'restricted']);
export type PublicStatus = z.infer<typeof PublicStatus>;

export const WallItem = z.object({
  id: Id,
  name: z.string(),
  kind: z.enum(['paper', 'photo', 'tape', 'film', 'text']),
  reference: z.string().nullable(),
  title: z.string().nullable(),
  /** The current record's six fields, for the Table view. Null when there is no record yet. */
  fields: RecordFields.nullable(),
  state: RecordState,
  status: PublicStatus,
});
export type WallItem = z.infer<typeof WallItem>;
export const Counts = z.object({ items: z.number().int(), queued: z.number().int(), draft: z.number().int(), accepted: z.number().int() });
export const CollectionInfo = z.object({
  id: Id,
  name: z.string(),
  reference: z.string(),
  depositor: z.string(),
  from: z.string(),
  to: z.string(),
  restricted: z.boolean(),
});
export type CollectionInfo = z.infer<typeof CollectionInfo>;
export const CatalogueRecord = z.object({
  resultId: Id,
  fields: RecordFields,
  /** engine: made by an AI engine. person: typed by a person. In this build only people make records. */
  source: z.enum(['engine', 'person']),
  state: z.enum(['draft', 'accepted']),
  by: z.string(),
  byId: Id,
  decidedBy: z.string().nullable(),
  at: Iso,
});
export type CatalogueRecord = z.infer<typeof CatalogueRecord>;

export const Rules = z.object({
  closureYears: z.number().int().min(0).max(150),
  publicCatalogue: z.boolean(),
  readingRoom: z.boolean(),
});
export const RulesOut = Rules.extend({
  impact: z.object({
    total: z.number().int(),
    open: z.number().int(),
    notAccepted: z.number().int(),
    noDate: z.number().int(),
    closed: z.number().int(),
    restricted: z.number().int(),
  }),
  collections: z.array(
    z.object({
      id: Id,
      name: z.string(),
      items: z.number().int(),
      people: z.array(z.object({ name: z.string(), role: z.string(), level: z.string() })),
    }),
  ),
});
export type RulesOut = z.infer<typeof RulesOut>;

export const PublicRow = z.object({
  id: Id,
  collection: z.string(),
  reference: z.string(),
  title: z.string(),
  date: z.string(),
  extent: z.string(),
});

export const archive = {
  wall: ep(
    'GET',
    '/api/archive/wall',
    Page.extend({ collection: Id }),
    z.object({ collection: CollectionInfo, items: z.array(WallItem), total: z.number().int(), counts: Counts }),
  ),
  item: ep(
    'GET',
    '/api/archive/items/:id',
    z.object({}),
    z.object({ item: WallItem, record: CatalogueRecord.nullable(), collection: z.string() }),
  ),
  saveRecord: ep('PUT', '/api/archive/items/:id/record', RecordFields, z.object({ record: CatalogueRecord })),
  saveCollection: ep(
    'PUT',
    '/api/archive/collections/:id',
    z.object({ reference: Text(60), depositor: Text(200), from: Text(20), to: Text(20) }),
    z.object({ collection: CollectionInfo }),
  ),
  exportCatalogue: ep(
    'GET',
    '/api/archive/export',
    z.object({ collection: Id }),
    z.object({ exportedAt: Iso, hidden: z.number().int(), rows: z.array(RecordFields) }),
  ),
  rules: ep('GET', '/api/archive/rules', z.object({}), RulesOut),
  setRules: ep('PUT', '/api/archive/rules', Rules, RulesOut),
  published: ep(
    'GET',
    '/api/archive/published',
    Page.extend({ collection: Id.optional(), q: Text(100).optional(), preview: z.enum(['0', '1']).default('0') }),
    z.object({
      open: z.boolean(),
      previewing: z.boolean(),
      closureYears: z.number().int(),
      items: z.array(PublicRow),
      total: z.number().int(),
      withheld: z.number().int(),
    }),
  ),
};
