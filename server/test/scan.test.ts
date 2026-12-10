// Feature 2 (phone scan coach) and the restored copy from the Studio restoration page: both add a picture through the ordinary upload,
// so the server's role check on that feature is the guard. The coach is marked built; the browser does the measuring.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, PNG, start, upload, type Harness } from './harness.ts';

const Saved = z.object({ file: z.object({ id: z.string(), name: z.string(), collectionId: z.string().nullable() }) });
describe('phone scan coach and the restored copy', () => {
  let h: Harness;
  let space: string;
  before(async () => {
    h = await start();
    space = newSpace(h);
  });
  after(() => h.close());

  it('feature 2 is built and needs no engine', async () => {
    const op = await person(h, space, 'Operator');
    const r = await call(h, op, 'GET', '/api/features/2');
    const f = z.object({ feature: z.object({ status: z.string(), ai: z.boolean(), component: z.string() }) }).parse(r.body).feature;
    assert.deepEqual(f, { status: 'built', ai: false, component: 'scancoach' });
  });
  it('a taken picture is added for an Operator and refused for a Viewer and a Checker', async () => {
    const op = await person(h, space, 'Operator');
    const taken = await upload(h, op, 2, 'Phone scan.jpg', PNG);
    assert.equal(taken.status, 200, JSON.stringify(taken.body));
    assert.equal((await upload(h, await person(h, space, 'Viewer'), 2, 'x.png', PNG)).status, 403);
    assert.equal((await upload(h, await person(h, space, 'Checker'), 2, 'x.png', PNG)).status, 403);
  });
  it('the restored copy goes into the same project as a new file; a Checker cannot add it', async () => {
    const op = await person(h, space, 'Operator');
    const col = z
      .object({ collection: z.object({ id: z.string() }) })
      .parse((await call(h, op, 'POST', '/api/collections', { name: 'Letters' })).body).collection.id;
    const original = Saved.parse((await upload(h, op, 1, 'letter.png', PNG, { 'x-collection': col })).body).file;
    const copy = await upload(h, op, 1, 'letter (restored).jpg', PNG, { 'x-collection': col });
    assert.equal(copy.status, 200, JSON.stringify(copy.body));
    const saved = Saved.parse(copy.body).file;
    assert.notEqual(saved.id, original.id);
    assert.equal(saved.collectionId, col);
    const checker = await person(h, space, 'Checker');
    assert.equal((await upload(h, checker, 1, 'letter (restored).jpg', PNG, { 'x-collection': col })).status, 403);
  });
});
