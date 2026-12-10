import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { picturePdf, readJpeg } from '../src/recordExport.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

// A small JPEG: start, a JFIF header, a baseline frame header (3 wide, 2 high, colour), the scan and the end.
const JPEG = Buffer.from(
  'ffd8' + 'ffe000104a46494600010100000100010000' + 'ffc00011080002000303011100021101031101' + 'ffda0008010100003f00112233' + 'ffd9',
  'hex',
);
const FileOne = z.object({ file: z.object({ id: z.string() }) });
const Tag = z.object({ tag: z.object({ id: z.string(), personId: z.string(), name: z.string(), x: z.number() }) });
const Tags = z.object({ tags: z.array(z.object({ id: z.string(), name: z.string() })), max: z.number() });
const Made = z.object({ person: z.object({ id: z.string() }) });

/** Every object the cross-reference table names starts exactly where it says. */
function checkXref(pdf: Buffer): number {
  const text = pdf.toString('latin1');
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)?.[1]);
  assert.ok(text.startsWith('xref\n', start), 'startxref points at the table');
  const head = /^xref\n0 (\d+)\n/.exec(text.slice(start));
  const count = Number(head?.[1]);
  assert.ok(count > 3);
  let at = start + (head?.[0].length ?? 0) + 20; // past the free entry
  for (let n = 1; n < count; n++, at += 20) {
    const off = Number(text.slice(at, at + 10));
    assert.ok(text.startsWith(`${n} 0 obj`, off), `object ${n} at ${off}`);
  }
  return count;
}

describe('the searchable PDF with the page picture', () => {
  it('reads the size from the frame header and refuses what is not a JPEG', () => {
    const j = readJpeg(JPEG);
    assert.deepEqual([j?.width, j?.height, j?.parts], [3, 2, 3]);
    assert.equal(readJpeg(PNG), null);
    assert.equal(readJpeg(Buffer.from('ffd8ffda0008', 'hex')), null, 'no frame header');
  });
  it('one page per typed page, the picture drawn whole, the words invisible, offsets right', () => {
    const j = readJpeg(JPEG);
    assert.ok(j);
    const pdf = picturePdf([
      { picture: j, lines: ['Dear Mil (and all)', 'Ed.'] },
      { picture: j, lines: ['Page two', 'Zoë 中'] },
    ]);
    const text = pdf.toString('latin1');
    assert.ok(text.startsWith('%PDF-'));
    assert.equal((text.match(/\/DCTDecode/g) ?? []).length, 1, 'the picture is stored once');
    assert.ok(text.includes('/Width 3 /Height 2 /ColorSpace /DeviceRGB'));
    assert.ok(text.includes('3 Tr'), 'invisible text');
    assert.ok(text.includes('(Dear Mil \\(and all\\)) Tj'));
    assert.ok(text.includes('(Zo\xeb ?) Tj'), 'letters outside the basic set become ?');
    assert.equal((text.match(/\/Type \/Page /g) ?? []).length, 2);
    assert.ok(pdf.includes(JPEG), 'the JPEG bytes are placed as they are');
    checkXref(pdf);
  });
});

describe('naming faces by hand', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let member: Person;
  let viewer: Person;
  let photo: string;
  let agreed: string;
  let notAgreed: string;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin', 'Maeve Walsh');
    member = await person(h, space, 'Operator', 'Tom Walsh');
    viewer = await person(h, space, 'Viewer', 'Aunt Mary');
    photo = FileOne.parse((await upload(h, admin, 1, 'wedding.jpg', JPEG, { 'x-living': 'no' })).body).file.id;
    agreed = Made.parse((await call(h, admin, 'POST', '/api/people', { name: 'Nora Walsh', born: '1880', died: '1960' })).body).person.id;
    notAgreed = Made.parse((await call(h, admin, 'POST', '/api/people', { name: 'Ned Walsh', born: '1882', died: '1950' })).body).person.id;
    assert.equal((await call(h, admin, 'PUT', `/api/people/${agreed}/face`, { allowed: true })).status, 200);
  });
  after(() => h.close());

  it('a Member names a face, it is listed and on the person page, then removed, all in the audit trail', async () => {
    const r = await call(h, member, 'POST', `/api/files/${photo}/faces`, { x: 0.1, y: 0.2, w: 0.3, h: 0.3, personId: agreed });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const t = Tag.parse(r.body).tag;
    assert.equal(t.name, 'Nora Walsh');
    const list = Tags.parse((await call(h, member, 'GET', `/api/files/${photo}/faces`)).body);
    assert.deepEqual(
      list.tags.map((x) => x.name),
      ['Nora Walsh'],
    );
    assert.equal(list.max, 60);
    const page = z
      .object({ photos: z.array(z.object({ id: z.string(), name: z.string() })) })
      .parse((await call(h, admin, 'GET', `/api/people/${agreed}`)).body);
    assert.deepEqual(page.photos, [{ id: photo, name: 'wedding.jpg' }]);
    assert.equal((await call(h, member, 'DELETE', `/api/faces/${t.id}`)).status, 200);
    assert.equal(Tags.parse((await call(h, member, 'GET', `/api/files/${photo}/faces`)).body).tags.length, 0);
    const acts = h.app.db
      .all<{ action: string }>("SELECT action FROM audit WHERE space_id=? AND action LIKE 'face.%' ORDER BY seq", space)
      .map((a) => a.action);
    assert.deepEqual(acts, ['face.allowed', 'face.named', 'face.removed']);
  });
  it('a box outside the picture, too small, or with no one named is refused', async () => {
    for (const bad of [
      { x: 0.9, y: 0.1, w: 0.2, h: 0.2, personId: agreed },
      { x: 0.1, y: 0.1, w: 0.01, h: 0.2, personId: agreed },
      { x: -0.1, y: 0.1, w: 0.2, h: 0.2, personId: agreed },
      { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: agreed, newName: 'Both' },
    ])
      assert.equal((await call(h, member, 'POST', `/api/files/${photo}/faces`, bad)).status, 400, JSON.stringify(bad));
  });
  it('someone who has not allowed their face to be named is refused with a plain reason', async () => {
    const r = await call(h, member, 'POST', `/api/files/${photo}/faces`, { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: notAgreed });
    assert.equal(r.status, 403);
    assert.match((r.body as { error: string }).error, /Ned Walsh has not allowed their face to be named/);
  });
  it('a new name adds a person who agreed, but only an Admin can record that they agreed', async () => {
    const box = { x: 0.5, y: 0.5, w: 0.2, h: 0.2, newName: 'Kitty Walsh', agreed: true };
    assert.equal((await call(h, member, 'POST', `/api/files/${photo}/faces`, box)).status, 403);
    assert.equal((await call(h, admin, 'POST', `/api/files/${photo}/faces`, { ...box, agreed: false })).status, 403);
    assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM people WHERE name='Kitty Walsh'")?.n, 0, 'nothing half-made');
    const r = await call(h, admin, 'POST', `/api/files/${photo}/faces`, box);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const made = h.app.db.one<{ space_id: string; face_permission: number }>(
      'SELECT space_id,face_permission FROM people WHERE id=?',
      Tag.parse(r.body).tag.personId,
    );
    assert.deepEqual([made?.space_id, made?.face_permission], [space, 1]);
  });
  it('a Viewer is refused, another space cannot see the boxes, and a file that is not a photo has none', async () => {
    assert.equal((await call(h, viewer, 'GET', `/api/files/${photo}/faces`)).status, 403);
    const box = { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: agreed };
    assert.equal((await call(h, viewer, 'POST', `/api/files/${photo}/faces`, box)).status, 403);
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/files/${photo}/faces`)).status, 404);
    const mine = Tag.parse((await call(h, member, 'POST', `/api/files/${photo}/faces`, box)).body).tag.id;
    assert.equal((await call(h, other, 'DELETE', `/api/faces/${mine}`)).status, 404);
    const paper = FileOne.parse((await upload(h, admin, 1, 'letter.png', PNG, { 'x-living': 'no', 'x-kind': 'paper' })).body).file.id;
    assert.equal((await call(h, member, 'GET', `/api/files/${paper}/faces`)).status, 400);
  });
  it('at most 60 boxes on one photo', async () => {
    const have = Tags.parse((await call(h, member, 'GET', `/api/files/${photo}/faces`)).body).tags.length;
    for (let n = have; n < 60; n++)
      assert.equal(
        (await call(h, member, 'POST', `/api/files/${photo}/faces`, { x: 0.01, y: 0.01, w: 0.05, h: 0.05, personId: agreed })).status,
        200,
      );
    const r = await call(h, member, 'POST', `/api/files/${photo}/faces`, { x: 0.01, y: 0.01, w: 0.05, h: 0.05, personId: agreed });
    assert.equal(r.status, 413);
  });
  it('the record export makes the picture PDF for a JPEG and says plainly why not for anything else', async () => {
    assert.equal((await call(h, admin, 'PUT', `/api/files/${photo}/pages/1`, { text: 'Nora and Ned, June 1905' })).status, 200);
    const pv = z
      .object({ text: z.string() })
      .parse((await call(h, admin, 'GET', `/api/files/${photo}/export/preview?format=pdf&picture=1`)).body);
    assert.ok(pv.text.includes('Nora and Ned, June 1905'));
    const res = await fetch(`${h.base}/api/files/${photo}/export?format=pdf&picture=1`, { headers: { cookie: admin.cookie } });
    assert.equal(res.status, 200);
    const pdf = Buffer.from(await res.arrayBuffer());
    const text = pdf.toString('latin1');
    assert.ok(
      text.startsWith('%PDF-') && text.includes('/DCTDecode') && text.includes('3 Tr') && text.includes('(Nora and Ned, June 1905) Tj'),
    );
    checkXref(pdf);
    const png = FileOne.parse((await upload(h, admin, 1, 'scan.png', PNG, { 'x-living': 'no' })).body).file.id;
    const no = await call(h, admin, 'GET', `/api/files/${png}/export/preview?format=pdf&picture=1`);
    assert.equal(no.status, 400);
    assert.match((no.body as { error: string }).error, /Only JPEG pictures/);
  });
  it('the project export makes one searchable PDF of its JPEG pictures, and says why when it has none', async () => {
    const project = z
      .object({ collection: z.object({ id: z.string() }) })
      .parse((await call(h, admin, 'POST', '/api/collections', { name: 'Wedding album' })).body).collection.id;
    const url = `/api/studio/export?format=search&project=${project}`;
    const pic = FileOne.parse((await upload(h, admin, 1, 'album.jpg', JPEG, { 'x-living': 'no', 'x-collection': project })).body).file.id;
    const none = await call(h, admin, 'GET', url);
    assert.equal(none.status, 400, 'no typed words yet');
    assert.match((none.body as { error: string }).error, /Only JPEG pictures/);
    assert.equal((await call(h, admin, 'PUT', `/api/files/${pic}/pages/1`, { text: 'The whole family' })).status, 200);
    const res = await fetch(h.base + url, { headers: { cookie: admin.cookie } });
    assert.equal(res.status, 200);
    const pdf = Buffer.from(await res.arrayBuffer());
    assert.ok(pdf.toString('latin1').includes('(The whole family) Tj'));
    checkXref(pdf);
  });
});
