import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

const Detail = z.looseObject({ feature: z.looseObject({ level: z.string() }) });
const levelOf = async (h: Harness, p: Person, n: number): Promise<string> => {
  const r = await call(h, p, 'GET', `/api/features/${n}`);
  return r.status === 403 ? 'Hidden' : Detail.parse(r.body).feature.level;
};
const TALK = 114; // Talk with Grandpa: a family feature
const TREE = 81; // Family tree: a research tool that stays on

describe('family features for organisations and archives', () => {
  let h: Harness;
  let org: Person;
  let arc: Person;
  let fam: Person;
  let op: Person;
  before(async () => {
    h = await start();
    const s = newSpace(h, 'enterprise');
    org = await person(h, s, 'Admin');
    op = await person(h, s, 'Operator');
    arc = await person(h, newSpace(h, 'archives'), 'Admin');
    fam = await person(h, newSpace(h, 'individual'), 'Admin');
  });
  after(() => h.close());
  it('are hidden by default for an organisation and an archive, not for a family', async () => {
    assert.equal(await levelOf(h, org, TALK), 'Hidden');
    assert.equal(await levelOf(h, arc, TALK), 'Hidden');
    assert.equal(await levelOf(h, fam, TALK), 'Full');
    assert.equal(await levelOf(h, org, TREE), 'Full');
  });
  it('come back when the Admin switches them on, and only the Admin may', async () => {
    assert.equal((await call(h, op, 'PUT', '/api/space/family-features', { on: true })).status, 403);
    const r = await call(h, org, 'PUT', '/api/space/family-features', { on: true });
    assert.equal(r.status, 200);
    assert.deepEqual(z.object({ on: z.boolean(), count: z.number() }).parse(r.body), { on: true, count: 31 });
    assert.equal(await levelOf(h, org, TALK), 'Full');
    assert.equal(await levelOf(h, arc, TALK), 'Hidden', 'another space is not changed');
  });
});
