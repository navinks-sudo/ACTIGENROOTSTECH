import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { studio } from '../../shared/contract/studio.ts';
import { newId, now } from '../src/db.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

describe('the Studio overview', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let viewer: Person;
  let colId: string;
  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin', 'Helen');
    viewer = await person(h, space, 'Viewer', 'Tom');
    colId = newId();
    h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', colId, space, 'Deeds', now());
    const up = await upload(h, admin, 1, 'deed.png', PNG, { 'x-collection': colId, 'x-living': 'no' });
    assert.equal(up.status, 200, JSON.stringify(up.body));
  });
  after(() => h.close());

  it('counts the real files and pages of each project, and names the person who added most of them', async () => {
    const r = await call(h, admin, 'GET', '/api/studio/overview');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const o = studio.overview.out.parse(r.body);
    assert.equal(o.projects.length, 1);
    assert.equal(o.projects[0]?.name, 'Deeds');
    assert.equal(o.projects[0]?.files, 1);
    assert.equal(o.projects[0]?.lead, 'Helen');
    assert.equal(o.totals.files, 1);
    assert.equal(o.totals.running, 0);
    assert.equal(o.trend.files.length, 14);
    assert.equal(o.trend.files[13], 1);
    assert.equal(o.projects[0]?.lastActivity, o.projects[0]?.lastAdded);
    assert.deepEqual(o.pageStates, {});
  });

  it('lists a person with a custom role in the people panel, under the custom role\u2019s name', async () => {
    const reader = await person(h, space, 'Viewer', 'Mara');
    const id = newId();
    h.app.db.run(
      'INSERT INTO custom_roles(id,space_id,name,base,cells,created_by,created) VALUES(?,?,?,?,?,?,?)',
      id,
      space,
      'Volunteer reader',
      'Viewer',
      '{}',
      admin.id,
      now(),
    );
    h.app.db.run('UPDATE users SET role=? WHERE id=?', `custom:${id}`, reader.id);
    const o = studio.overview.out.parse((await call(h, admin, 'GET', '/api/studio/overview')).body);
    assert.equal(o.people.find((x) => x.id === reader.id)?.roleLabel, 'Volunteer reader');
  });

  it('counts checks waiting and batches running from the records, and shows running batches first', async () => {
    const f = h.app.db.one<{ id: string }>('SELECT id FROM files WHERE space_id=?', space);
    h.app.db.run(
      "INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,'draft',?,?)",
      f?.id ?? '',
      1,
      space,
      'x',
      admin.id,
      now(),
    );
    for (const [status, at] of [
      ['done', '2026-01-01T00:00:00.000Z'],
      ['running', '2025-01-01T00:00:00.000Z'],
    ] as const)
      h.app.db.run(
        'INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created,finished) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        newId(),
        space,
        16,
        JSON.stringify([f?.id]),
        '{}',
        status,
        '',
        0,
        admin.id,
        at,
        null,
      );
    const o = studio.overview.out.parse((await call(h, viewer, 'GET', '/api/studio/overview')).body);
    assert.equal(o.totals.draftPages, 1);
    assert.equal(o.totals.waiting, 1);
    assert.equal(o.totals.running, 1);
    assert.equal(o.batches[0]?.status, 'running', 'the running batch comes first even though it is older');
    assert.equal(o.batches[0]?.files, 1);
  });

  it('keeps a project with a list of people hidden from someone who is not on it', async () => {
    h.app.db.run('INSERT INTO collection_access(space_id,collection_id,user_id,level) VALUES(?,?,?,?)', space, colId, admin.id, 'Full');
    const seen = studio.overview.out.parse((await call(h, viewer, 'GET', '/api/studio/overview')).body);
    assert.equal(seen.projects.length, 0);
    assert.equal(seen.totals.files, 0);
    const mine = studio.overview.out.parse((await call(h, admin, 'GET', '/api/studio/overview')).body);
    assert.equal(mine.projects.length, 1);
  });

  it('is refused for a signed-out visitor', async () => {
    assert.equal((await call(h, null, 'GET', '/api/studio/overview')).status, 401);
  });

  it('counts what each person added and typed, from the records, with their role in Studio words', async () => {
    const o = studio.overview.out.parse((await call(h, admin, 'GET', '/api/studio/overview')).body);
    const helen = o.people.find((p) => p.id === admin.id);
    assert.equal(helen?.filesAdded, 1);
    assert.equal(helen?.pagesTyped, 1);
    assert.equal(helen?.roleLabel, 'Admin');
    assert.equal(o.people.find((p) => p.id === viewer.id)?.filesAdded, 0);
  });

  it('gives one batch with its real files, and refuses a batch of another space or one that is not there', async () => {
    const running = h.app.db.one<{ id: string }>("SELECT id FROM jobs WHERE space_id=? AND status='running'", space);
    const r = await call(h, admin, 'GET', `/api/studio/batches/${running?.id ?? ''}`);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const d = studio.batch.out.parse(r.body);
    assert.equal(d.batch.status, 'running');
    assert.equal(d.files.length, 1);
    assert.equal(d.files[0]?.draftPages, 1);
    assert.equal(d.project?.name, 'Deeds');
    assert.equal(d.hidden, 0);
    assert.equal((await call(h, admin, 'GET', '/api/studio/batches/not-a-batch')).status, 404);
    const stranger = await person(h, newSpace(h), 'Admin', 'Zed');
    assert.equal((await call(h, stranger, 'GET', `/api/studio/batches/${running?.id ?? ''}`)).status, 404);
  });

  it('counts a file the viewer may not see as hidden, not as a file', async () => {
    const running = h.app.db.one<{ id: string }>("SELECT id FROM jobs WHERE space_id=? AND status='running'", space);
    const d = studio.batch.out.parse((await call(h, viewer, 'GET', `/api/studio/batches/${running?.id ?? ''}`)).body);
    assert.equal(d.files.length, 0);
    assert.equal(d.hidden, 1);
  });
});
