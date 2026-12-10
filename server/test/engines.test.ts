import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { engines } from '../../shared/contract/engines.ts';
import { newId, now } from '../src/db.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

describe('comparing reading engines', () => {
  let h: Harness;
  let space: string;
  let sample: string;
  let admin: Person;
  let operator: Person;
  let checker: Person;
  let viewer: Person;
  let solo: Person;
  let col: string;
  let sampleCol: string;
  const settings = { compare: true, extra: ['handwriting', 'careful'], skipAgreed: false, winner: null };
  before(async () => {
    h = await start();
    space = newSpace(h);
    sample = newSpace(h);
    h.app.db.run('UPDATE spaces SET sample=1 WHERE id=?', sample);
    admin = await person(h, space, 'Admin', 'Helen');
    operator = await person(h, space, 'Operator', 'Marcus');
    checker = await person(h, space, 'Checker', 'Priya');
    viewer = await person(h, space, 'Viewer', 'Tom');
    solo = await person(h, newSpace(h, 'individual'), 'Admin', 'Maeve');
    col = newId();
    sampleCol = newId();
    h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', col, space, 'Deeds', now());
    h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', sampleCol, sample, 'Letters', now());
    const sampleAdmin = await person(h, sample, 'Admin', 'Sam');
    const up = await upload(h, sampleAdmin, 1, 'letter.png', PNG, { 'x-collection': sampleCol, 'x-living': 'no' });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    sampleAdminId = sampleAdmin;
  });
  after(() => h.close());
  let sampleAdminId: Person;

  it('lists three engines with plain names, none connected, and no technical name when there is no engine', async () => {
    const r = engines.list.out.parse((await call(h, admin, 'GET', '/api/engines')).body);
    assert.deepEqual(
      r.engines.map((e) => e.name),
      ['Standard', 'Handwriting', 'Careful'],
    );
    assert.ok(r.engines.every((e) => e.status === 'not_connected' && e.technical === null && e.secondsPerPage === null));
    assert.equal(r.connected, false);
    assert.equal(r.may.configure, true);
  });

  it('is shown to an operator and a checker to choose, never to a viewer, and never in a personal space', async () => {
    for (const p of [operator, checker]) {
      const r = engines.list.out.parse((await call(h, p, 'GET', '/api/engines')).body);
      assert.equal(r.may.configure, false);
      assert.ok(r.engines.every((e) => e.technical === null));
    }
    assert.equal((await call(h, viewer, 'GET', '/api/engines')).status, 403);
    assert.equal((await call(h, solo, 'GET', '/api/engines')).status, 404);
  });

  it('cannot be switched on in a real workspace while no engine is connected, and only an admin may try', async () => {
    const r = await call(h, admin, 'PUT', `/api/collections/${col}/engines`, settings);
    assert.equal(r.status, 409);
    assert.equal((await call(h, operator, 'PUT', `/api/collections/${col}/engines`, settings)).status, 403);
    const off = engines.settings.out.parse((await call(h, admin, 'GET', `/api/collections/${col}/engines`)).body);
    assert.equal(off.compare, false);
    const trial = engines.trial.out.parse((await call(h, admin, 'POST', `/api/collections/${col}/engines/trial`)).body);
    assert.equal(trial.started, false);
    const c = engines.compare.out.parse((await call(h, admin, 'GET', `/api/collections/${col}/engines/compare`)).body);
    assert.equal(c.ready, false);
    assert.equal(c.pages.length, 0);
  });

  it('shows labelled sample readings in a sample workspace, and records who chose which engine in the audit chain', async () => {
    const put = await call(h, sampleAdminId, 'PUT', `/api/collections/${sampleCol}/engines`, settings);
    assert.equal(put.status, 200, JSON.stringify(put.body));
    const c = engines.compare.out.parse((await call(h, sampleAdminId, 'GET', `/api/collections/${sampleCol}/engines/compare`)).body);
    assert.equal(c.sample, true);
    assert.equal(c.ready, true);
    assert.deepEqual(c.engines, ['standard', 'handwriting', 'careful']);
    assert.equal(c.summary.fields, 3 * c.pages.length);
    const page = c.pages[0];
    const field = page?.fields[0];
    assert.ok(page && field);
    const value = field.outputs.handwriting ?? '';
    const bad = await call(h, sampleAdminId, 'POST', `/api/collections/${sampleCol}/engines/choose`, {
      page: page.key,
      field: field.field,
      engine: 'careful',
      value: 'Something nobody read',
    });
    assert.equal(bad.status, 400);
    const ok = await call(h, sampleAdminId, 'POST', `/api/collections/${sampleCol}/engines/choose`, {
      page: page.key,
      field: field.field,
      engine: 'handwriting',
      value,
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const after = engines.compare.out.parse(ok.body);
    assert.equal(after.summary.chosen, 1);
    assert.equal(after.pages[0]?.fields[0]?.chosen?.engine, 'handwriting');
    const row = h.app.db.one<{ detail: string }>("SELECT detail FROM audit WHERE space_id=? AND action='engines.choose'", sample);
    assert.ok(row?.detail.includes('handwriting'));
  });
});
