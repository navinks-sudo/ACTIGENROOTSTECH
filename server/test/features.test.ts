import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { balanceOf } from '../src/credits.ts';
import type { Engine } from '../src/engine.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileOut = z.object({ file: z.object({ id: z.string() }) });
const Job = z.object({ job: z.object({ id: z.string(), status: z.string(), message: z.string(), credits: z.number() }).nullable() });
const Res = z.object({ result: z.object({ id: z.string(), state: z.string(), source: z.string() }).nullable() });
const FEATURE = 36; // Photo upscale: a task that needs the engine

describe('the feature engine without an engine', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'enterprise', 50);
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('every one of the 161 features has a page that answers', async () => {
    await call(h, admin, 'PUT', '/api/space/family-features', { on: true }); // family features are off for an organisation by default
    const list = z
      .object({
        features: z.array(z.object({ no: z.number(), route: z.string(), status: z.string() })),
        counts: z.object({ total: z.number() }),
      })
      .parse((await call(h, admin, 'GET', '/api/features')).body);
    assert.equal(list.features.length, 161);
    assert.equal(new Set(list.features.map((f) => f.route)).size, 161, 'every feature has its own route');
    for (const f of list.features) assert.equal((await call(h, admin, 'GET', `/api/features/${f.no}`)).status, 200, `feature ${f.no}`);
  });
  it('says "not connected", saves the job and charges nothing', async () => {
    const f = FileOut.parse((await upload(h, admin, 1, 'a.png', PNG)).body);
    const before = balanceOf(h.app.db, space);
    const r = await call(h, admin, 'POST', `/api/features/${FEATURE}/jobs`, { fileIds: [f.file.id], options: { strength: 'gentle' } });
    assert.equal(r.status, 200);
    const job = Job.parse(r.body).job;
    assert.equal(job?.status, 'not_connected');
    assert.match(job?.message ?? '', /not connected/i);
    assert.deepEqual(balanceOf(h.app.db, space), before);
    assert.equal(
      z.object({ jobs: z.array(z.unknown()) }).parse((await call(h, admin, 'GET', `/api/features/${FEATURE}/jobs`)).body).jobs.length,
      1,
    );
  });
  it('lets a person type the result, and a second person must check it', async () => {
    const other = await person(h, space, 'Admin', 'Second Admin');
    const saved = Res.parse(
      (await call(h, admin, 'POST', `/api/features/${FEATURE}/results`, { body: { text: 'Typed result' } })).body,
    ).result;
    assert.equal(saved?.source, 'person');
    assert.equal(
      (await call(h, admin, 'POST', `/api/features/${FEATURE}/results/${saved?.id}/decision`, { decision: 'accept' })).status,
      403,
      'not your own',
    );
    assert.equal(
      (await call(h, other, 'POST', `/api/features/${FEATURE}/results/${saved?.id}/decision`, { decision: 'accept' })).status,
      200,
    );
    const exp = z
      .object({ results: z.array(z.unknown()), manifest: z.object({ count: z.number() }) })
      .parse((await call(h, admin, 'GET', `/api/features/${FEATURE}/export`)).body);
    assert.equal(exp.manifest.count, 1);
  });
  it('lists the tool results of one file, and only in its own space', async () => {
    const f = FileOut.parse((await upload(h, admin, 1, 'b.png', PNG)).body);
    await call(h, admin, 'POST', `/api/features/${FEATURE}/results`, { fileId: f.file.id, body: { text: 'About b' } });
    const mine = z.object({ results: z.array(z.object({ featureNo: z.number(), fileId: z.string().nullable() })) });
    const got = mine.parse((await call(h, admin, 'GET', `/api/files/${f.file.id}/results`)).body).results;
    assert.deepEqual(
      got.map((x) => [x.featureNo, x.fileId]),
      [[FEATURE, f.file.id]],
    );
    const stranger = await person(h, newSpace(h), 'Admin');
    assert.equal((await call(h, stranger, 'GET', `/api/files/${f.file.id}/results`)).status, 404);
  });
  it('another space sees none of it', async () => {
    const other = await person(h, newSpace(h), 'Admin');
    const r = z.object({ results: z.array(z.unknown()) }).parse((await call(h, other, 'GET', `/api/features/${FEATURE}/results`)).body);
    assert.equal(r.results.length, 0);
  });
});

describe('the feature engine with a connected engine (a test stand-in)', () => {
  const ok: Engine = {
    name: 'test',
    connected: true,
    run: (req) => Promise.resolve(req.files.map((f) => ({ fileId: f.id, page: 1, body: { text: `read ${f.name}` } }))),
  };
  let fail = false;
  const engine: Engine = { name: 'test', connected: true, run: (req) => (fail ? Promise.reject(new Error('boom')) : ok.run(req)) };
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start({}, { engine });
    space = newSpace(h, 'enterprise', 10);
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  const wait = async (id: string): Promise<string> => {
    for (let i = 0; i < 50; i++) {
      const s = h.app.db.one<{ status: string }>('SELECT status FROM jobs WHERE id=?', id)?.status ?? '';
      if (s === 'done' || s === 'failed') return s;
      await new Promise((r) => setTimeout(r, 20));
    }
    return 'timeout';
  };
  it('holds credits, stores drafts and settles', async () => {
    const f = FileOut.parse((await upload(h, admin, 1, 'a.png', PNG)).body);
    const job = Job.parse((await call(h, admin, 'POST', `/api/features/${FEATURE}/jobs`, { fileIds: [f.file.id] })).body).job;
    assert.equal(await wait(job?.id ?? ''), 'done');
    assert.deepEqual(balanceOf(h.app.db, space), { balance: 9, reserved: 0, available: 9 });
    const rows = z
      .object({ results: z.array(z.object({ state: z.string(), source: z.string() })) })
      .parse((await call(h, admin, 'GET', `/api/features/${FEATURE}/results`)).body);
    assert.deepEqual(
      rows.results.map((x) => [x.state, x.source]),
      [['draft', 'engine']],
    );
  });
  it('gives the credits back when the engine fails', async () => {
    fail = true;
    const f = FileOut.parse((await upload(h, admin, 1, 'b.png', PNG)).body);
    const job = Job.parse((await call(h, admin, 'POST', `/api/features/${FEATURE}/jobs`, { fileIds: [f.file.id] })).body).job;
    assert.equal(await wait(job?.id ?? ''), 'failed');
    assert.equal(balanceOf(h.app.db, space).balance, 9);
    assert.equal(balanceOf(h.app.db, space).reserved, 0);
    fail = false;
  });
  it('refuses when there are not enough credits, and charges nothing', async () => {
    h.app.db.run('UPDATE accounts SET balance=0 WHERE space_id=?', space);
    const f = FileOut.parse((await upload(h, admin, 1, 'c.png', PNG)).body);
    const job = Job.parse((await call(h, admin, 'POST', `/api/features/${FEATURE}/jobs`, { fileIds: [f.file.id] })).body).job;
    assert.equal(job?.status, 'failed');
    assert.equal(balanceOf(h.app.db, space).reserved, 0);
  });
  it('stops a person at their monthly limit', async () => {
    h.app.db.run('UPDATE accounts SET balance=100 WHERE space_id=?', space);
    const p2 = await person(h, space, 'Admin', 'Limited Admin');
    h.app.db.run('INSERT INTO credit_limits(space_id,subject,monthly) VALUES(?,?,2)', space, p2.id);
    const f = FileOut.parse((await upload(h, p2, 1, 'd.png', PNG)).body);
    const statuses: string[] = [];
    for (let i = 0; i < 3; i++) {
      const job = Job.parse((await call(h, p2, 'POST', `/api/features/${FEATURE}/jobs`, { fileIds: [f.file.id] })).body).job;
      statuses.push(job?.status === 'failed' ? 'failed' : await wait(job?.id ?? ''));
    }
    assert.deepEqual(statuses, ['done', 'done', 'failed']);
  });
});
