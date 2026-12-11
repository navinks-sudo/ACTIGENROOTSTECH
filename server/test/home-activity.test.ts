import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { home } from '../../shared/contract/home.ts';
import { newId } from '../src/db.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

describe('Home time ribbon (GET /api/home/activity)', () => {
  let h: Harness;
  let space: string;
  let owner: Person;
  let stranger: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    owner = await person(h, space, 'Admin', 'Maeve');
    stranger = await person(h, newSpace(h, 'individual'), 'Admin', 'Olga');
    assert.equal((await upload(h, owner, 1, 'letter.png', PNG, { 'x-living': 'no' })).status, 200);
    const add = (name: string, died: string, at: string): void => {
      h.app.db.run('INSERT INTO people(id,space_id,name,died,created) VALUES(?,?,?,?,?)', newId(), space, name, died, at);
    };
    add('Nora Walsh', '1950', '2026-12-01T10:00:00.000Z');
    add('Kate Walsh', '', '2026-12-02T10:00:00.000Z');
  });
  after(() => h.close());

  it('lists real events from the records, newest first', async () => {
    const r = await call(h, owner, 'GET', '/api/home/activity');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const o = home.activity.out.parse(r.body);
    assert.ok(o.events.some((e) => e.kind === 'added' && e.text === 'letter added'));
    assert.ok(o.events.some((e) => e.kind === 'person' && e.text.startsWith('Nora Walsh')));
    const ats = o.events.map((e) => e.at);
    assert.deepEqual(ats, [...ats].sort().reverse());
  });

  it('shows nothing of another workspace, and refuses a signed-out visitor', async () => {
    const o = home.activity.out.parse((await call(h, stranger, 'GET', '/api/home/activity')).body);
    assert.equal(o.events.length, 0);
    const anon = await fetch(`${h.base}/api/home/activity`);
    assert.equal(anon.status, 401);
  });

  it('gives each recent picture the time it was added', async () => {
    const o = home.summary.out.parse((await call(h, owner, 'GET', '/api/home')).body);
    for (const x of o.recent) assert.ok(Date.parse(x.at) > 0);
  });
});
