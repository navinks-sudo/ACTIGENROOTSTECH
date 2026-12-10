import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { archive, RecordFields } from '../../shared/contract/archive.ts';
import { verifyChain } from '../src/audit.ts';
import { token, sha256 } from '../src/crypto.ts';
import { statusOf } from '../src/routes/archive.ts';
import { ARCHIVE_NAME, seedArchivesSample } from '../src/seed/archives.ts';
import { call, pngOf, start, STRONG, type Harness, type Person } from './harness.ts';

const PICTURES = [
  'lady_fixed',
  'wedding',
  'sisters',
  'picnic1946',
  'store',
  'home1946',
  'soldier',
  'elder',
  'donegal',
  'ellis',
  'census',
  'postcard',
  'mother',
  'archive',
  'microfilm',
];
/** Signs a seeded person in directly (the sign-in itself is tested elsewhere). */
function sessionFor(h: Harness, email: string): Person {
  const u = h.app.db.one<{ id: string }>('SELECT id FROM users WHERE email=?', email);
  assert.ok(u, `${email} should exist`);
  const raw = token(32);
  const csrf = token(24);
  const t = h.app.clock();
  h.app.db.run(
    'INSERT INTO sessions(id,user_id,csrf,stage,created,expires,seen,device,ip) VALUES(?,?,?,?,?,?,?,?,?)',
    sha256(raw),
    u.id,
    csrf,
    'full',
    t,
    t + 3600_000,
    t,
    'Test',
    '127.0.0.1',
  );
  return { id: u.id, email, cookie: `actigen=${raw}`, csrf };
}
const parse = <T extends z.ZodType>(s: T, v: unknown): z.output<T> => s.parse(v);
const get = async <O extends z.ZodType>(
  h: Harness,
  p: Person,
  e: { out: O },
  path: string,
): Promise<{ status: number; data: z.output<O> | null }> => {
  const r = await call(h, p, 'GET', path);
  return { status: r.status, data: r.status === 200 ? parse(e.out, r.body) : null };
};

describe('the sample archive (fictional, labelled sample)', () => {
  let h: Harness;
  let assets: string;
  let space: string;
  let collection: string;
  let ruth: Person;
  let daniel: Person;
  let mei: Person;
  let grace: Person;
  before(async () => {
    h = await start();
    assets = mkdtempSync(join(tmpdir(), 'actigen-assets-'));
    mkdirSync(assets, { recursive: true });
    PICTURES.forEach((n, i) => writeFileSync(join(assets, `${n}.webp`), pngOf(i + 1)));
    const made = await seedArchivesSample(h.app, assets, STRONG);
    assert.equal(made.length, 4);
    space = h.app.db.one<{ id: string }>('SELECT id FROM spaces WHERE name=?', ARCHIVE_NAME)?.id ?? '';
    collection =
      h.app.db.one<{ id: string }>('SELECT id FROM collections WHERE space_id=? AND name=?', space, 'Walsh and Adams papers')?.id ?? '';
    ruth = sessionFor(h, 'ruth.calder@larkfield.example.test');
    daniel = sessionFor(h, 'daniel.okoro@larkfield.example.test');
    mei = sessionFor(h, 'mei.lin@larkfield.example.test');
    grace = sessionFor(h, 'grace.whitlock@larkfield.example.test');
  });
  after(() => {
    rmSync(assets, { recursive: true, force: true });
    return h.close();
  });

  it('is an archives space marked sample, with the four roles', () => {
    const s = h.app.db.one<{ account_type: string; sample: number }>('SELECT account_type,sample FROM spaces WHERE id=?', space);
    assert.equal(s?.account_type, 'archives');
    assert.equal(s?.sample, 1);
    assert.match(ARCHIVE_NAME, /\(Sample\)$/);
    const roles = h.app.db.all<{ role: string }>('SELECT role FROM users WHERE space_id=? ORDER BY role', space).map((x) => x.role);
    assert.deepEqual(roles, ['Admin', 'Checker', 'Operator', 'Viewer']);
    assert.equal(h.app.db.all('SELECT 1 FROM collections WHERE space_id=?', space).length, 3);
  });
  it('says sample on every item and every record, and keeps references unique', () => {
    const notes = h.app.db.all<{ note: string; sample: number }>('SELECT note,sample FROM files WHERE space_id=?', space);
    assert.ok(notes.length >= 40);
    assert.ok(notes.every((n) => n.sample === 1 && /^Sample/.test(n.note)));
    const bodies = h.app.db
      .all<{ body: string }>('SELECT body FROM results WHERE space_id=? AND feature_no=159', space)
      .map((r) => RecordFields.parse(JSON.parse(r.body)));
    assert.ok(bodies.length > 30);
    assert.ok(bodies.every((b) => /\(sample\)/.test(b.rights) && /^[A-Z]{2}\/[A-Z]{2}\/\d{4}$/.test(b.reference)));
    assert.equal(new Set(bodies.map((b) => b.reference)).size, bodies.length);
  });
  it('keeps the audit chain whole', () => {
    assert.equal(verifyChain(h.app.db, space), null);
  });
  it('refuses to be seeded twice', async () => {
    await assert.rejects(() => seedArchivesSample(h.app, assets, STRONG), /already there/);
  });

  it('the wall counts come from the rows, and each role sees only what its role may', async () => {
    const q = `/api/archive/wall?collection=${collection}&limit=100`;
    const a = await get(h, ruth, archive.wall, q);
    assert.deepEqual(a.data?.counts, { items: 32, queued: 4, draft: 8, accepted: 20 });
    // A file that might show someone living stays hidden from the staff role until the Admin opens it (2 of the 32).
    const o = await get(h, daniel, archive.wall, q);
    assert.deepEqual(o.data?.counts, { items: 30, queued: 4, draft: 7, accepted: 19 });
    assert.equal((await call(h, grace, 'GET', q)).status, 403, 'a public viewer has no way into the working catalogue');
  });
  it('a collection with an access list is closed to everyone not on it, except the Admin', async () => {
    const reg =
      h.app.db.one<{ id: string }>('SELECT id FROM collections WHERE space_id=? AND name=?', space, 'Larkfield parish registers')?.id ?? '';
    const q = `/api/archive/wall?collection=${reg}`;
    assert.equal((await get(h, ruth, archive.wall, q)).data?.counts.items, 6);
    assert.equal((await get(h, daniel, archive.wall, q)).data?.counts.items, 6);
    assert.equal((await get(h, mei, archive.wall, q)).data?.counts.items, 6, 'Mei Lin is on the list, view only');
    h.app.db.run('DELETE FROM collection_access WHERE collection_id=? AND user_id=?', reg, mei.id);
    assert.equal((await get(h, mei, archive.wall, q)).data?.counts.items, 0, 'off the list she sees nothing');
  });

  it('the public catalogue shows only accepted, dated, old enough, unrestricted records', async () => {
    const r = await get(h, grace, archive.published, '/api/archive/published?limit=200');
    assert.equal(r.data?.open, true);
    assert.equal(r.data?.total, 21, 'accepted and older than 75 years, in the two open collections');
    const refs = r.data?.items.map((x) => x.reference) ?? [];
    assert.ok(!refs.some((x) => x.startsWith('LP/RG')), 'the parish registers have an access list');
    assert.equal(r.data?.withheld, 0, 'the public is not told how many are held back');
    const staff = await get(h, daniel, archive.published, '/api/archive/published?limit=200&preview=1');
    assert.equal(staff.data?.previewing, true);
    assert.ok((staff.data?.withheld ?? 0) > 0);
  });
  it('only an Admin changes the rules, and the change reaches the public view at once', async () => {
    const body = { closureYears: 75, publicCatalogue: false, readingRoom: true };
    assert.equal((await call(h, daniel, 'PUT', '/api/archive/rules', body)).status, 403);
    assert.equal((await call(h, grace, 'PUT', '/api/archive/rules', body)).status, 403);
    assert.equal((await call(h, ruth, 'PUT', '/api/archive/rules', body)).status, 200);
    const off = await get(h, grace, archive.published, '/api/archive/published');
    assert.deepEqual([off.data?.open, off.data?.total], [false, 0]);
    const asked = await get(h, grace, archive.published, '/api/archive/published?preview=1');
    assert.equal(asked.data?.previewing, false, 'a public viewer cannot ask for the staff preview');
    assert.equal(
      (await call(h, ruth, 'PUT', '/api/archive/rules', { closureYears: 0, publicCatalogue: true, readingRoom: true })).status,
      200,
    );
    const all = await get(h, grace, archive.published, '/api/archive/published?limit=200');
    assert.equal(all.data?.total, 22, 'with no closure period the 1974 photograph is open too');
    assert.equal(
      (await call(h, ruth, 'PUT', '/api/archive/rules', { closureYears: 200, publicCatalogue: true, readingRoom: true })).status,
      400,
    );
    await call(h, ruth, 'PUT', '/api/archive/rules', { closureYears: 75, publicCatalogue: true, readingRoom: true });
  });

  it('an edit is a new draft, and a second person accepts it', async () => {
    const wall = await get(h, ruth, archive.wall, `/api/archive/wall?collection=${collection}&limit=100`);
    const draft = wall.data?.items.find((x) => x.state === 'draft');
    assert.ok(draft);
    const cur = await get(h, ruth, archive.item, `/api/archive/items/${draft.id}`);
    const fields = {
      ...(cur.data?.record?.fields ?? { title: '', date: '', creator: '', extent: '', rights: '', reference: '' }),
      creator: 'Edited by hand (sample)',
    };
    assert.equal((await call(h, grace, 'PUT', `/api/archive/items/${draft.id}/record`, fields)).status, 403, 'a public viewer cannot edit');
    const saved = await call(h, ruth, 'PUT', `/api/archive/items/${draft.id}/record`, fields);
    assert.equal(saved.status, 200);
    const record = parse(archive.saveRecord.out, saved.body).record;
    assert.equal(record.state, 'draft');
    const queue = z
      .object({ items: z.array(z.object({ kind: z.string(), id: z.string(), title: z.string(), collection: z.string().nullable() })) })
      .parse((await call(h, mei, 'GET', '/api/admin/approvals')).body);
    const queued = queue.items.find((x) => x.kind === 'result' && x.id === record.resultId);
    assert.ok(queued?.title.startsWith('Catalogue record: '), 'the review queue names the item');
    assert.equal(queued?.collection, collection, 'and says which collection it is in, so the link opens the right record');
    const decide = (p: Person): Promise<{ status: number; body: unknown }> =>
      call(h, p, 'POST', `/api/features/159/results/${record.resultId}/decision`, { decision: 'accept' });
    assert.equal((await decide(ruth)).status, 403, 'the person who made the edit cannot accept it');
    assert.equal((await decide(daniel)).status, 403, 'staff may edit but not accept');
    assert.equal((await decide(mei)).status, 200, 'a volunteer checker can accept');
    const after = await get(h, ruth, archive.item, `/api/archive/items/${draft.id}`);
    assert.equal(after.data?.record?.state, 'accepted');
    assert.equal(after.data?.record?.fields.creator, 'Edited by hand (sample)');
  });
  it('a file that might show someone alive is never open, however old and accepted', () => {
    const base = { accepted: true, date: '1850', restricted: false };
    assert.equal(statusOf({ ...base, living: 'no' }, { closureYears: 75 }, 2026), 'open');
    assert.equal(statusOf({ ...base, living: 'opened' }, { closureYears: 75 }, 2026), 'open');
    assert.equal(statusOf({ ...base, living: 'yes' }, { closureYears: 75 }, 2026), 'restricted');
    assert.equal(statusOf({ ...base, living: 'unsure' }, { closureYears: 75 }, 2026), 'restricted');
  });
  it('collection details need the catalogue right to correct, not the upload right', async () => {
    const put = (p: Person): Promise<{ status: number }> =>
      call(h, p, 'PUT', `/api/archive/collections/${collection}`, { reference: 'LA/XX', depositor: 'Test', from: '1900', to: '1950' });
    assert.equal((await put(grace)).status, 403, 'a public viewer cannot change them');
    assert.equal((await put(ruth)).status, 200, 'the Admin can');
  });
  it('the catalogue export is for the Admin only, and it lists accepted records', async () => {
    assert.equal((await call(h, daniel, 'GET', `/api/archive/export?collection=${collection}`)).status, 403);
    const e = await get(h, ruth, archive.exportCatalogue, `/api/archive/export?collection=${collection}`);
    assert.equal(e.data?.rows.length, 21, '20 accepted, plus the one just accepted');
    assert.ok(e.data?.rows.every((r) => r.reference));
    h.app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?,'export.gate','admin_only') ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      space,
    );
    assert.equal((await call(h, daniel, 'GET', `/api/archive/export?collection=${collection}`)).status, 403);
    assert.equal((await call(h, ruth, 'GET', `/api/archive/export?collection=${collection}`)).status, 200);
    assert.equal(verifyChain(h.app.db, space), null, 'every change above is in the audit chain');
  });
});
