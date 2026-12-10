import { z } from 'zod';
import {
  archive,
  CATALOGUE_FEATURE,
  RecordFields,
  type CatalogueRecord,
  type CollectionInfo,
  type PublicStatus,
  type RulesOut,
  type WallItem,
} from '../../../shared/contract/archive.ts';
import { decideFeature, type Actor } from '../authz.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import type { Routes } from '../router.ts';
import { fileVisible } from './features.ts';

// The catalogue of an archive: one record per item, kept as results of feature 159. Nothing is counted in advance;
// every number on the wall, in the rules view and in the public catalogue is worked out here from the rows.

interface Rules {
  closureYears: number;
  publicCatalogue: boolean;
  readingRoom: boolean;
}
const settingOf = (app: App, space: string, key: string): string | undefined =>
  app.db.one<{ value: string }>('SELECT value FROM space_settings WHERE space_id=? AND key=?', space, key)?.value;
function rulesOf(app: App, space: string): Rules {
  const years = Number(settingOf(app, space, 'archive.closure_years'));
  return {
    closureYears: Number.isInteger(years) && years >= 0 && years <= 150 ? years : 75,
    // Off until an Admin says otherwise: nothing is public by default.
    publicCatalogue: settingOf(app, space, 'archive.public_catalogue') === 'on',
    readingRoom: settingOf(app, space, 'archive.reading_room') !== 'off',
  };
}
const Details = z.object({ reference: z.string(), depositor: z.string(), from: z.string(), to: z.string() });
function collectionInfo(app: App, space: string, id: string): CollectionInfo {
  const c = app.db.one<{ id: string; name: string }>('SELECT id,name FROM collections WHERE id=? AND space_id=?', id, space);
  if (!c) throw new HttpError(404, 'That collection is not here.', 'not_found');
  const raw = settingOf(app, space, `archive.collection.${id}`);
  const d = Details.safeParse(raw ? JSON.parse(raw) : {});
  return {
    id: c.id,
    name: c.name,
    reference: d.success ? d.data.reference : '',
    depositor: d.success ? d.data.depositor : '',
    from: d.success ? d.data.from : '',
    to: d.success ? d.data.to : '',
    restricted: !!app.db.one('SELECT 1 AS x FROM collection_access WHERE collection_id=?', id),
  };
}

/** The four-digit year in a date as people write it ("about 1885", "1919 (from the caption)"), or null. */
export const yearOf = (date: string): number | null => {
  const m = /\b(\d{4})\b/.exec(date);
  return m ? Number(m[1]) : null;
};
export function statusOf(
  o: { accepted: boolean; date: string; restricted: boolean; living: string },
  rules: Pick<Rules, 'closureYears'>,
  thisYear: number,
): PublicStatus {
  if (!o.accepted) return 'not_accepted';
  // A file that might show someone alive is held back like a restricted collection, whoever is asking.
  if (o.restricted || (o.living !== 'no' && o.living !== 'opened')) return 'restricted';
  const y = yearOf(o.date);
  // No date means no way to tell how old it is, so it is held back.
  if (y === null) return 'no_date';
  return y > thisYear - rules.closureYears ? 'closed' : 'open';
}

interface Row {
  id: string;
  name: string;
  kind: string;
  living: string;
  collection_id: string | null;
  collection_name: string | null;
  cur_id: string | null;
  cur_body: string | null;
  cur_state: 'draft' | 'accepted' | null;
  cur_source: 'engine' | 'person' | null;
  cur_by: string | null;
  cur_decided: string | null;
  cur_at: string | null;
  acc_body: string | null;
}
/** The newest record that is not rejected (the one being worked on) and the newest accepted one (the one the public may see), per file. */
const ROWS = `SELECT f.id,f.name,f.kind,f.living,f.collection_id,c.name AS collection_name,
  cur.id AS cur_id,cur.body AS cur_body,cur.state AS cur_state,cur.source AS cur_source,cur.created_by AS cur_by,cur.decided_by AS cur_decided,cur.created AS cur_at,
  acc.body AS acc_body
  FROM files f LEFT JOIN collections c ON c.id=f.collection_id
  LEFT JOIN results cur ON cur.id=(SELECT x.id FROM results x WHERE x.space_id=f.space_id AND x.feature_no=${CATALOGUE_FEATURE} AND x.file_id=f.id AND x.state!='rejected' ORDER BY x.created DESC,x.rowid DESC LIMIT 1)
  LEFT JOIN results acc ON acc.id=(SELECT x.id FROM results x WHERE x.space_id=f.space_id AND x.feature_no=${CATALOGUE_FEATURE} AND x.file_id=f.id AND x.state='accepted' ORDER BY x.created DESC,x.rowid DESC LIMIT 1)`;
const FIELDS_EMPTY = { title: '', date: '', creator: '', extent: '', rights: '', reference: '' };
const fieldsOf = (body: string | null): RecordFields => {
  const r = RecordFields.safeParse({
    ...FIELDS_EMPTY,
    ...z
      .record(z.string(), z.unknown())
      .catch({})
      .parse(body ? JSON.parse(body) : {}),
  });
  return r.success ? r.data : FIELDS_EMPTY;
};

/** Every active file of the space this person may see, optionally of one collection, with the record state worked out. */
function load(
  app: App,
  actor: Actor,
  space: string,
  only: { collection?: string; file?: string } = {},
): { row: Row; item: WallItem; date: string; restricted: boolean }[] {
  const rules = rulesOf(app, space);
  const year = new Date(app.clock()).getUTCFullYear();
  const lists = new Set(
    app.db.all<{ collection_id: string }>('SELECT DISTINCT collection_id FROM collection_access').map((x) => x.collection_id),
  );
  const rows = app.db.all<Row>(
    `${ROWS} WHERE f.space_id=? AND f.status='active' ${only.collection ? 'AND f.collection_id=?' : ''} ${only.file ? 'AND f.id=?' : ''} ORDER BY c.name,f.created,f.rowid`,
    space,
    ...(only.collection ? [only.collection] : []),
    ...(only.file ? [only.file] : []),
  );
  return rows
    .filter((r) => fileVisible(app, actor, r))
    .map((row) => {
      const cur = row.cur_body ? fieldsOf(row.cur_body) : null;
      const acc = row.acc_body ? fieldsOf(row.acc_body) : null;
      const restricted = !!row.collection_id && lists.has(row.collection_id);
      const status = statusOf({ accepted: !!acc, date: acc?.date ?? '', restricted, living: row.living }, rules, year);
      const kind = z.enum(['paper', 'photo', 'tape', 'film', 'text']).catch('paper').parse(row.kind);
      return {
        row,
        date: acc?.date ?? '',
        restricted,
        item: {
          id: row.id,
          name: row.name,
          kind,
          reference: cur?.reference || null,
          title: cur?.title || null,
          fields: cur,
          state: row.cur_state ?? 'none',
          status,
        },
      };
    });
}
const who = (app: App, id: string | null): string | null =>
  id ? (app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone') : null;
function recordOf(app: App, row: Row): CatalogueRecord | null {
  if (!row.cur_id || !row.cur_state || !row.cur_by) return null;
  return {
    resultId: row.cur_id,
    fields: fieldsOf(row.cur_body),
    source: row.cur_source ?? 'person',
    state: row.cur_state,
    by: who(app, row.cur_by) ?? 'Someone',
    byId: row.cur_by,
    decidedBy: who(app, row.cur_decided),
    at: row.cur_at ?? now(),
  };
}
const rulesOut = (app: App, actor: Actor, space: string): RulesOut => {
  const all = load(app, actor, space);
  const n = (s: PublicStatus): number => all.filter((x) => x.item.status === s).length;
  const names = new Map(
    app.db
      .all<{ id: string; name: string }>('SELECT id,name FROM collections WHERE space_id=? ORDER BY name', space)
      .map((c) => [c.id, c.name]),
  );
  return {
    ...rulesOf(app, space),
    impact: {
      total: all.length,
      open: n('open'),
      notAccepted: n('not_accepted'),
      noDate: n('no_date'),
      closed: n('closed'),
      restricted: n('restricted'),
    },
    collections: [...names].map(([id, name]) => ({
      id,
      name,
      items: all.filter((x) => x.row.collection_id === id).length,
      people: app.db
        .all<{ name: string; role: string; level: string }>(
          'SELECT u.name,u.role,a.level FROM collection_access a JOIN users u ON u.id=a.user_id WHERE a.collection_id=? ORDER BY u.name',
          id,
        )
        .map((p) => ({ name: p.name, role: p.role, level: p.level })),
    })),
  };
};

export function archiveRoutes(r: Routes): void {
  r.add(archive.wall, { guard: { feature: CATALOGUE_FEATURE, action: 'view' } }, async (c, i) => {
    const collection = collectionInfo(c.app, c.spaceId, i.collection);
    const all = load(c.app, c.actor, c.spaceId, { collection: i.collection }).map((x) => x.item);
    const n = (s: WallItem['state']): number => all.filter((x) => x.state === s).length;
    return {
      collection,
      items: all.slice(i.offset, i.offset + i.limit),
      total: all.length,
      counts: { items: all.length, queued: n('none'), draft: n('draft'), accepted: n('accepted') },
    };
  });

  r.add(archive.item, { guard: { feature: CATALOGUE_FEATURE, action: 'view' } }, async (c) => {
    const hit = load(c.app, c.actor, c.spaceId, { file: c.params.id ?? '' })[0];
    if (!hit) throw new HttpError(404, 'That item is not here.', 'not_found');
    return { item: hit.item, record: recordOf(c.app, hit.row), collection: hit.row.collection_name ?? '' };
  });

  // A person's edit is always a new draft. A second person accepts it (features/:n/results/:id/decision), as for every other checked result.
  r.add(archive.saveRecord, { guard: { feature: CATALOGUE_FEATURE, action: 'correct' } }, async (c, i) => {
    const hit = load(c.app, c.actor, c.spaceId, { file: c.params.id ?? '' })[0];
    if (!hit) throw new HttpError(404, 'That item is not here.', 'not_found');
    const id = newId();
    const at = now();
    c.app.db.run(
      'INSERT INTO results(id,space_id,job_id,feature_no,file_id,page,body,source,state,created_by,decided_by,created) VALUES(?,?,NULL,?,?,0,?,?,?,?,NULL,?)',
      id,
      c.spaceId,
      CATALOGUE_FEATURE,
      hit.row.id,
      JSON.stringify(i),
      'person',
      'draft',
      c.user.id,
      at,
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'catalogue.saved',
      target: hit.row.id,
      detail: { reference: i.reference },
      rid: c.rid,
    });
    return {
      record: {
        resultId: id,
        fields: i,
        source: 'person' as const,
        state: 'draft' as const,
        by: c.user.name,
        byId: c.user.id,
        decidedBy: null,
        at,
      },
    };
  });

  r.add(archive.saveCollection, { guard: { feature: CATALOGUE_FEATURE, action: 'correct' } }, async (c, i) => {
    collectionInfo(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run(
      'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
      c.spaceId,
      `archive.collection.${c.params.id}`,
      JSON.stringify(i),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'collection.details',
      target: c.params.id ?? '',
      rid: c.rid,
    });
    return { collection: collectionInfo(c.app, c.spaceId, c.params.id ?? '') };
  });

  // The export gate (S10-11) is applied by the guard: when the Admin has closed it, nobody else gets this far.
  r.add(archive.exportCatalogue, { guard: { feature: CATALOGUE_FEATURE, action: 'export' } }, async (c, i) => {
    collectionInfo(c.app, c.spaceId, i.collection);
    const all = load(c.app, c.actor, c.spaceId, { collection: i.collection });
    const rows = all.filter((x) => x.row.acc_body).map((x) => fieldsOf(x.row.acc_body));
    const total = c.app.db.one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM files WHERE space_id=? AND collection_id=? AND status='active'",
      c.spaceId,
      i.collection,
    )?.n;
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export',
      target: `catalogue ${i.collection}`,
      detail: { count: rows.length },
      rid: c.rid,
    });
    return { exportedAt: now(), hidden: Math.max(0, (total ?? 0) - all.length), rows };
  });

  r.add(archive.rules, { guard: { platform: 'privacy.rules', action: 'view' } }, async (c) => rulesOut(c.app, c.actor, c.spaceId));
  r.add(archive.setRules, { guard: { platform: 'privacy.rules', action: 'admin' } }, async (c, i) => {
    const put = (key: string, value: string): void =>
      void c.app.db.run(
        'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
        c.spaceId,
        key,
        value,
      );
    put('archive.closure_years', String(i.closureYears));
    put('archive.public_catalogue', i.publicCatalogue ? 'on' : 'off');
    put('archive.reading_room', i.readingRoom ? 'on' : 'off');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'archive.rules',
      target: 'access rules',
      detail: { ...i },
      rid: c.rid,
    });
    return rulesOut(c.app, c.actor, c.spaceId);
  });

  // What the public catalogue shows: accepted records that are old enough, dated, in a collection with no access list, and not about someone who may be alive.
  r.add(archive.published, { guard: { feature: 156, action: 'view' } }, async (c, i) => {
    const rules = rulesOf(c.app, c.spaceId);
    const staff = decideFeature(c.app, c.actor, CATALOGUE_FEATURE, 'view').level !== 'Hidden';
    const previewing = i.preview === '1' && staff;
    const base = { open: rules.publicCatalogue && rules.readingRoom, previewing, closureYears: rules.closureYears };
    if (!base.open && !previewing) return { ...base, items: [], total: 0, withheld: 0 };
    const all = load(c.app, c.actor, c.spaceId, i.collection ? { collection: i.collection } : {});
    const open = all.filter((x) => x.item.status === 'open');
    const q = i.q?.toLowerCase();
    const rows = open
      .map((x) => ({ x, f: fieldsOf(x.row.acc_body) }))
      .filter(({ f }) => !q || `${f.title} ${f.reference} ${f.creator} ${f.date}`.toLowerCase().includes(q))
      .sort((a, b) => a.f.reference.localeCompare(b.f.reference));
    return {
      ...base,
      items: rows.slice(i.offset, i.offset + i.limit).map(({ x, f }) => ({
        id: x.row.id,
        collection: x.row.collection_name ?? '',
        reference: f.reference,
        title: f.title,
        date: f.date,
        extent: f.extent,
      })),
      total: rows.length,
      withheld: previewing ? all.filter((x) => x.item.status !== 'open').length : 0,
    };
  });
}
