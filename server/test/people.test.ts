import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const P = z.object({ person: z.object({ id: z.string(), name: z.string() }) });
const mk = async (h: Harness, p: Person, name: string, born = '1850', died = '1900'): Promise<string> =>
  P.parse((await call(h, p, 'POST', '/api/people', { name, born, died })).body).person.id;
// A small JPEG that carries a made-up GPS block (an Exif segment), to prove the copy that leaves the space does not.
const JPEG_WITH_GPS = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  Buffer.from([0xff, 0xe1, 0x00, 0x10]),
  Buffer.from('Exif\0\0GPS-LOCATION'),
  Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x11, 0x22, 0x33, 0xff, 0xd9]),
]);

describe('people, tree, search', () => {
  let h: Harness;
  let admin: Person;
  before(async () => {
    h = await start();
    admin = await person(h, newSpace(h, 'individual'), 'Admin');
  });
  after(() => h.close());
  it('links parents and partners, and refuses a loop, a self-link and a repeat', async () => {
    const [a, b, c] = [await mk(h, admin, 'Ann Grandma'), await mk(h, admin, 'Bea Mother'), await mk(h, admin, 'Cal Child')];
    assert.equal((await call(h, admin, 'POST', '/api/links', { fromId: a, toId: b, kind: 'parent' })).status, 200);
    assert.equal((await call(h, admin, 'POST', '/api/links', { fromId: b, toId: c, kind: 'parent' })).status, 200);
    assert.equal((await call(h, admin, 'POST', '/api/links', { fromId: c, toId: a, kind: 'parent' })).status, 409, 'a loop');
    assert.equal((await call(h, admin, 'POST', '/api/links', { fromId: a, toId: a, kind: 'partner' })).status, 400);
    assert.equal((await call(h, admin, 'POST', '/api/links', { fromId: a, toId: b, kind: 'parent' })).status, 409);
    const d = z
      .object({ parents: z.array(z.object({ name: z.string() })), children: z.array(z.object({ name: z.string() })) })
      .parse((await call(h, admin, 'GET', `/api/people/${b}`)).body);
    assert.deepEqual([d.parents[0]?.name, d.children[0]?.name], ['Ann Grandma', 'Cal Child']);
    const t = z
      .object({ people: z.array(z.unknown()), links: z.array(z.unknown()), truncated: z.boolean() })
      .parse((await call(h, admin, 'GET', '/api/tree')).body);
    assert.ok(t.links.length >= 2 && t.people.length >= 3 && !t.truncated);
  });
  it('finds duplicates and merges them, keeping the other name as a spelling', async () => {
    const x = await mk(h, admin, 'Patrick Walsh', '1868', '1941');
    const y = await mk(h, admin, 'Patrik Walsh', '1868', '1941');
    const pairs = z
      .object({ pairs: z.array(z.object({ a: z.object({ id: z.string() }), b: z.object({ id: z.string() }) })) })
      .parse((await call(h, admin, 'GET', '/api/people-duplicates')).body);
    assert.ok(pairs.pairs.some((p) => [p.a.id, p.b.id].sort().join() === [x, y].sort().join()));
    assert.equal((await call(h, admin, 'POST', '/api/people-merge', { keep: x, remove: x })).status, 400);
    assert.equal((await call(h, admin, 'POST', '/api/people-merge', { keep: x, remove: y })).status, 200);
    assert.equal((await call(h, admin, 'GET', `/api/people/${y}`)).status, 404);
    const kept = z.object({ spellings: z.array(z.string()) }).parse((await call(h, admin, 'GET', `/api/people/${x}`)).body);
    assert.deepEqual(kept.spellings, ['Patrik Walsh']);
  });
  it('search finds people by another spelling, typed pages and events, and nothing from another space', async () => {
    const id = await mk(h, admin, 'Eleanor Hughes', '1903', '1990');
    assert.equal((await call(h, admin, 'POST', `/api/people/${id}/spellings`, { variant: 'Elinor Hughes' })).status, 200);
    assert.equal(
      (await call(h, admin, 'POST', `/api/people/${id}/events`, { year: 1921, title: 'Sailed to Boston', place: 'Liverpool' })).status,
      200,
    );
    const S = z.object({
      people: z.array(z.object({ id: z.string() })),
      events: z.array(z.unknown()),
      pages: z.array(z.unknown()),
      total: z.number(),
    });
    assert.ok(S.parse((await call(h, admin, 'GET', '/api/search?q=Elinor')).body).people.some((p) => p.id === id));
    assert.equal(S.parse((await call(h, admin, 'GET', '/api/search?q=Liverpool')).body).events.length, 1);
    const up = z.object({ file: z.object({ id: z.string() }) }).parse((await upload(h, admin, 1, 'letter.png', PNG)).body);
    assert.equal(
      (await call(h, admin, 'PUT', `/api/files/${up.file.id}/pages/1`, { text: 'Dear Mary, the harbour was grey today.' })).status,
      200,
    );
    assert.equal(S.parse((await call(h, admin, 'GET', '/api/search?q=harbour')).body).pages.length, 1);
    const other = await person(h, newSpace(h), 'Admin');
    assert.equal(S.parse((await call(h, other, 'GET', '/api/search?q=harbour')).body).total, 0);
    assert.equal((await call(h, admin, 'GET', '/api/search?q=%25%25')).status, 200, 'wild-card characters are plain text');
    assert.equal((await call(h, admin, 'GET', '/api/search?q=a')).status, 400, 'one letter is too short');
  });
  it('page text keeps every version and needs a second person to check it', async () => {
    const op = await person(
      h,
      admin.id ? (h.app.db.one<{ space_id: string }>('SELECT space_id FROM users WHERE id=?', admin.id)?.space_id ?? null) : null,
      'Checker',
      'Check Person',
    );
    const up = z.object({ file: z.object({ id: z.string() }) }).parse((await upload(h, admin, 1, 'p.png', PNG)).body);
    await call(h, admin, 'PUT', `/api/files/${up.file.id}/pages/1`, { text: 'first' });
    await call(h, admin, 'PUT', `/api/files/${up.file.id}/pages/1`, { text: 'second' });
    const v = z
      .object({ versions: z.array(z.object({ text: z.string() })) })
      .parse((await call(h, admin, 'GET', `/api/files/${up.file.id}/pages/1/versions`)).body);
    assert.deepEqual(
      v.versions.map((x) => x.text),
      ['second', 'first'],
    );
    assert.equal((await call(h, admin, 'POST', `/api/files/${up.file.id}/pages/1/check`)).status, 403, 'not your own page');
    assert.equal((await call(h, admin, 'PUT', `/api/files/${up.file.id}/pages/2`, { text: 'x' })).status, 404, 'no such page');
    assert.equal((await call(h, op, 'POST', `/api/files/${up.file.id}/pages/1/check`)).status, 200);
  });
});

describe('the tree file, both ways', () => {
  let h: Harness;
  let admin: Person;
  before(async () => {
    h = await start();
    admin = await person(h, newSpace(h, 'individual'), 'Admin');
  });
  after(() => h.close());
  it('what goes out comes back in with the same people and links, and bad files are refused', async () => {
    const a = await mk(h, admin, 'Ada Lovelace', '1815', '1852');
    const b = await mk(h, admin, 'William King', '1805', '1862');
    const c = await mk(h, admin, 'Byron King', '1836', '1862');
    await call(h, admin, 'POST', '/api/links', { fromId: a, toId: b, kind: 'partner' });
    await call(h, admin, 'POST', '/api/links', { fromId: a, toId: c, kind: 'parent' });
    await call(h, admin, 'POST', '/api/links', { fromId: b, toId: c, kind: 'parent' });
    const out = z.object({ text: z.string(), people: z.number() }).parse((await call(h, admin, 'GET', '/api/tree/gedcom')).body);
    assert.equal(out.people, 3);
    assert.ok(out.text.startsWith('0 HEAD') && out.text.trimEnd().endsWith('0 TRLR'));
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    const back = z
      .object({ people: z.number(), links: z.number() })
      .parse((await call(h, other, 'POST', '/api/tree/gedcom', { text: out.text })).body);
    assert.deepEqual(back, { people: 3, links: 3 });
    assert.equal((await call(h, other, 'POST', '/api/tree/gedcom', { text: 'this is not a tree file at all' })).status, 400);
    assert.equal(z.object({ total: z.number() }).parse((await call(h, other, 'GET', '/api/people')).body).total, 3);
  });
});

describe('sharing', () => {
  let h: Harness;
  let admin: Person;
  before(async () => {
    h = await start();
    admin = await person(h, newSpace(h, 'individual'), 'Admin');
  });
  after(() => h.close());
  const share = async (body: Record<string, unknown>): Promise<{ id: string; token: string }> => {
    const r = z
      .object({ share: z.object({ id: z.string() }), link: z.string() })
      .parse((await call(h, admin, 'POST', '/api/shares', body)).body);
    return { id: r.share.id, token: r.link.slice(r.link.lastIndexOf('/') + 1) };
  };
  it('a link opens one picture without the place it was taken, until it is withdrawn or ends', async () => {
    const up = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, admin, 1, 'trip.jpg', JPEG_WITH_GPS, { 'x-living': 'no' })).body);
    const s = await share({ kind: 'public_page', targetType: 'file', targetId: up.file.id, days: 3 });
    const page = await fetch(`${h.base}/api/s/${s.token}`);
    assert.equal(page.status, 200);
    const copy = Buffer.from(await (await fetch(`${h.base}/api/s/${s.token}/file`)).arrayBuffer());
    assert.ok(copy.length > 0 && !copy.includes(Buffer.from('GPS-LOCATION')), 'the place is gone from the shared copy');
    const own = Buffer.from(
      await (await fetch(`${h.base}/api/files/${up.file.id}/content`, { headers: { cookie: admin.cookie } })).arrayBuffer(),
    );
    assert.ok(own.includes(Buffer.from('GPS-LOCATION')), 'the original is untouched');
    assert.equal((await fetch(`${h.base}/api/s/not-a-real-link-at-all`)).status, 404);
    assert.equal((await call(h, admin, 'DELETE', `/api/shares/${s.id}`)).status, 200);
    assert.equal((await fetch(`${h.base}/api/s/${s.token}`)).status, 404);
    const s2 = await share({ kind: 'family_link', targetType: 'file', targetId: up.file.id, days: 1 });
    h.app.db.run('UPDATE shares SET expires=?', Date.now() - 1000);
    assert.equal((await fetch(`${h.base}/api/s/${s2.token}`)).status, 404);
  });
  it('a file that might show someone alive cannot be shared; the tree link hides the living; a person link shows only that person', async () => {
    const up = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, admin, 1, 'cousin.png', PNG, { 'x-living': 'unsure' })).body);
    assert.equal(
      (await call(h, admin, 'POST', '/api/shares', { kind: 'family_link', targetType: 'file', targetId: up.file.id })).status,
      403,
    );
    const old = await mk(h, admin, 'Old Ancestor', '1800', '1860');
    await mk(h, admin, 'Alive Cousin', '1990', '');
    const t = await share({ kind: 'family_link', targetType: 'tree', targetId: 'tree' });
    const tree = z
      .object({ people: z.array(z.object({ name: z.string() })) })
      .parse(await (await fetch(`${h.base}/api/s/${t.token}`)).json());
    const names = tree.people.map((x) => x.name);
    assert.ok(names.includes('Old Ancestor') && !names.includes('Alive Cousin'));
    const p = await share({ kind: 'family_link', targetType: 'person', targetId: old });
    assert.equal(z.object({ title: z.string() }).parse(await (await fetch(`${h.base}/api/s/${p.token}`)).json()).title, 'Old Ancestor');
    const viewer = await person(
      h,
      h.app.db.one<{ space_id: string }>('SELECT space_id FROM users WHERE id=?', admin.id)?.space_id ?? null,
      'Operator',
    );
    assert.equal(
      (await call(h, viewer, 'POST', '/api/shares', { kind: 'public_page', targetType: 'person', targetId: old })).status,
      403,
      'a public page is not allowed for this role',
    );
  });
});
