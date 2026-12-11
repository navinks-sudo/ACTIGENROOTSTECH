import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, start, upload, type Harness, type Person } from './harness.ts';

// Module 5 photos: album pages cut into photos by hand, caption and tags, a document sent by mistake, the space's faces switch, a person's
// picture from a face box, and deleting a person's face data.
const JPEG = Buffer.from(
  'ffd8' + 'ffe000104a46494600010100000100010000' + 'ffc00011080002000303011100021101031101' + 'ffda0008010100003f00112233' + 'ffd9',
  'hex',
);
const FileOne = z.object({ file: z.object({ id: z.string() }) });
const Album = z.object({
  photos: z.array(z.object({ id: z.string(), fileId: z.string(), x: z.number(), by: z.string() })),
  state: z.string(),
  max: z.number(),
});
const Info = z.object({ caption: z.string(), tags: z.array(z.string()), albumId: z.string().nullable() });
const TagOne = z.object({ tag: z.object({ id: z.string() }) });
const Made = z.object({ person: z.object({ id: z.string() }) });
const Detail = z.object({
  picture: z.object({ fileId: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number() }).nullable(),
});

describe('Module 5 photos', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let member: Person;
  let viewer: Person;
  let page: string;
  const add = async (p: Person, feature: number, name: string, living = 'no'): Promise<string> =>
    FileOne.parse((await upload(h, p, feature, name, JPEG, { 'x-living': living })).body).file.id;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin', 'Maeve Walsh');
    member = await person(h, space, 'Operator', 'Tom Walsh');
    viewer = await person(h, space, 'Viewer', 'Aunt Mary');
    page = await add(admin, 1, 'album-page-3.jpg');
  });
  after(() => h.close());

  it('a page with no photos cut yet needs a person to draw the rectangles', async () => {
    const a = Album.parse((await call(h, member, 'GET', `/api/files/${page}/album`)).body);
    assert.deepEqual([a.photos.length, a.state, a.max], [0, 'needs_review', 40]);
  });

  it('four rectangles become four photos, each as private as the page, and the page is untouched', async () => {
    const boxes = [
      { x: 0.05, y: 0.05, w: 0.4, h: 0.4 },
      { x: 0.55, y: 0.05, w: 0.4, h: 0.4 },
      { x: 0.05, y: 0.55, w: 0.4, h: 0.4 },
      { x: 0.55, y: 0.55, w: 0.4, h: 0.4 },
    ];
    for (const [i, b] of boxes.entries()) {
      const piece = await add(member, 12, `album-page-3, photo ${i + 1}.jpg`);
      const r = await call(h, member, 'POST', `/api/files/${page}/album`, { photoFileId: piece, ...b });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(
        h.app.db.one<{ living: string }>('SELECT living FROM files WHERE id=?', piece)?.living,
        'no',
        'same living rule as the page',
      );
    }
    const a = Album.parse((await call(h, member, 'GET', `/api/files/${page}/album`)).body);
    assert.deepEqual([a.photos.length, a.state], [4, 'done']);
    assert.equal(a.photos[0]?.by, 'Tom Walsh');
    assert.equal(Info.parse((await call(h, admin, 'GET', `/api/files/${a.photos[0]?.fileId ?? ''}/photo`)).body).albumId, page);
    assert.equal(h.app.db.one<{ kind: string }>('SELECT kind FROM files WHERE id=?', page)?.kind, 'photo');
  });

  it('only the photo you just cut can be added, a Viewer cannot cut, and a box outside the page is refused', async () => {
    const someoneElses = await add(admin, 1, 'not-mine.jpg');
    assert.equal(
      (await call(h, member, 'POST', `/api/files/${page}/album`, { photoFileId: someoneElses, x: 0, y: 0, w: 0.2, h: 0.2 })).status,
      403,
    );
    assert.equal(
      (await call(h, viewer, 'POST', `/api/files/${page}/album`, { photoFileId: someoneElses, x: 0, y: 0, w: 0.2, h: 0.2 })).status,
      403,
    );
    const piece = await add(member, 12, 'edge.jpg');
    assert.equal(
      (await call(h, member, 'POST', `/api/files/${page}/album`, { photoFileId: piece, x: 0.9, y: 0, w: 0.2, h: 0.2 })).status,
      400,
    );
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/files/${page}/album`)).status, 404);
  });

  it('taking a photo back removes the cut-out photo only, by the person who cut it or an Admin', async () => {
    const a = Album.parse((await call(h, member, 'GET', `/api/files/${page}/album`)).body);
    const first = a.photos[0];
    assert.ok(first);
    const admin2 = await person(h, space, 'Operator', 'Liam Walsh');
    assert.equal((await call(h, admin2, 'DELETE', `/api/album-photos/${first.id}`)).status, 403);
    assert.equal((await call(h, admin, 'DELETE', `/api/album-photos/${first.id}`)).status, 200);
    assert.equal((await call(h, admin, 'GET', `/api/files/${first.fileId}/photo`)).status, 404);
    assert.equal(Album.parse((await call(h, member, 'GET', `/api/files/${page}/album`)).body).photos.length, 3);
    assert.equal(h.app.db.one<{ status: string }>('SELECT status FROM files WHERE id=?', page)?.status, 'active');
  });

  it('a caption and tags are typed by a person, kept once each, and a Viewer may read but not change them', async () => {
    const r = await call(h, member, 'PUT', `/api/files/${page}/photo`, {
      caption: 'Summer at Inch, 1952',
      tags: ['Beach', 'beach', 'Inch'],
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(Info.parse(r.body).tags, ['Beach', 'Inch']);
    assert.equal(Info.parse((await call(h, viewer, 'GET', `/api/files/${page}/photo`)).body).caption, 'Summer at Inch, 1952');
    assert.equal((await call(h, viewer, 'PUT', `/api/files/${page}/photo`, { caption: 'x', tags: [] })).status, 403);
    assert.equal((await call(h, member, 'PUT', `/api/files/${page}/photo`, { caption: 'x', tags: ['<b>'] })).status, 400);
  });

  it('a document sent by mistake is switched to a document, but not while a face on it is named', async () => {
    const letter = await add(admin, 1, 'letter-photo.jpg');
    const nora = Made.parse((await call(h, admin, 'POST', `/api/people`, { name: 'Nora Walsh', born: '1880', died: '1960' })).body).person
      .id;
    await call(h, admin, 'PUT', `/api/people/${nora}/face`, { allowed: true });
    const tag = TagOne.parse(
      (await call(h, admin, 'POST', `/api/files/${letter}/faces`, { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: nora })).body,
    ).tag.id;
    assert.equal((await call(h, member, 'POST', `/api/files/${letter}/kind`, { kind: 'paper' })).status, 409);
    await call(h, admin, 'DELETE', `/api/faces/${tag}`);
    assert.equal((await call(h, member, 'POST', `/api/files/${letter}/kind`, { kind: 'paper' })).status, 200);
    assert.equal((await call(h, member, 'GET', `/api/files/${letter}/faces`)).status, 400, 'a document has no faces');
    assert.equal((await call(h, viewer, 'POST', `/api/files/${letter}/kind`, { kind: 'photo' })).status, 403);
  });

  it('faces switched off for the space: no boxes are listed or drawn, and only an Admin switches it', async () => {
    const pic = await add(admin, 1, 'group.jpg');
    const nora = Made.parse((await call(h, admin, 'POST', `/api/people`, { name: 'Kate Walsh', born: '1890', died: '1970' })).body).person
      .id;
    await call(h, admin, 'PUT', `/api/people/${nora}/face`, { allowed: true });
    await call(h, admin, 'POST', `/api/files/${pic}/faces`, { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: nora });
    assert.equal((await call(h, member, 'PUT', '/api/space/faces', { allowed: false })).status, 403);
    assert.equal((await call(h, admin, 'PUT', '/api/space/faces', { allowed: false })).status, 200);
    const off = z
      .object({ tags: z.array(z.unknown()), allowed: z.boolean() })
      .parse((await call(h, member, 'GET', `/api/files/${pic}/faces`)).body);
    assert.deepEqual([off.tags.length, off.allowed], [0, false]);
    const r = await call(h, admin, 'POST', `/api/files/${pic}/faces`, { x: 0.5, y: 0.5, w: 0.2, h: 0.2, personId: nora });
    assert.equal((r.body as { code: string }).code, 'faces_off');
    assert.equal((await call(h, admin, 'PUT', '/api/space/faces', { allowed: true })).status, 200);
    assert.equal(z.object({ allowed: z.boolean() }).parse((await call(h, member, 'GET', '/api/space/faces')).body).allowed, true);
  });

  it('a face box becomes the person’s picture; withdrawing permission takes it away; deleting face data removes every box', async () => {
    const pic = await add(admin, 1, 'christening.jpg');
    const ann = Made.parse((await call(h, admin, 'POST', `/api/people`, { name: 'Ann Devlin', born: '1870', died: '1940' })).body).person
      .id;
    await call(h, admin, 'PUT', `/api/people/${ann}/face`, { allowed: true });
    const tag = TagOne.parse(
      (await call(h, member, 'POST', `/api/files/${pic}/faces`, { x: 0.3, y: 0.2, w: 0.2, h: 0.25, personId: ann })).body,
    ).tag.id;
    assert.equal((await call(h, viewer, 'PUT', `/api/people/${ann}/picture`, { tagId: tag })).status, 403);
    assert.equal((await call(h, member, 'PUT', `/api/people/${ann}/picture`, { tagId: tag })).status, 200);
    assert.deepEqual(Detail.parse((await call(h, admin, 'GET', `/api/people/${ann}`)).body).picture, {
      fileId: pic,
      x: 0.3,
      y: 0.2,
      w: 0.2,
      h: 0.25,
    });
    await call(h, admin, 'PUT', `/api/people/${ann}/face`, { allowed: false });
    assert.equal(Detail.parse((await call(h, admin, 'GET', `/api/people/${ann}`)).body).picture, null);
    assert.equal((await call(h, member, 'PUT', `/api/people/${ann}/picture`, { tagId: tag })).status, 403, 'not without permission');
    assert.equal((await call(h, member, 'DELETE', `/api/people/${ann}/face-data`)).status, 403);
    const gone = z.object({ deletedBoxes: z.number() }).parse((await call(h, admin, 'DELETE', `/api/people/${ann}/face-data`)).body);
    assert.equal(gone.deletedBoxes, 1);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM face_tags WHERE person_id=?', ann)?.n, 0);
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE space_id=? AND action='face.data_deleted'", space));
  });

  it('the history of a photo keeps names that were removed', async () => {
    const pic = await add(admin, 1, 'party.jpg');
    const ned = Made.parse((await call(h, admin, 'POST', `/api/people`, { name: 'Ned Walsh', born: '1882', died: '1950' })).body).person.id;
    await call(h, admin, 'PUT', `/api/people/${ned}/face`, { allowed: true });
    const tag = TagOne.parse(
      (await call(h, member, 'POST', `/api/files/${pic}/faces`, { x: 0.1, y: 0.1, w: 0.2, h: 0.2, personId: ned })).body,
    ).tag.id;
    await call(h, member, 'DELETE', `/api/faces/${tag}`);
    const ev = z
      .object({ events: z.array(z.object({ action: z.string(), name: z.string(), by: z.string() })) })
      .parse((await call(h, admin, 'GET', `/api/files/${pic}/faces/history`)).body).events;
    assert.deepEqual(
      ev.map((e) => `${e.action} ${e.name} by ${e.by}`),
      ['named Ned Walsh by Tom Walsh', 'removed Ned Walsh by Tom Walsh'],
    );
  });
});
