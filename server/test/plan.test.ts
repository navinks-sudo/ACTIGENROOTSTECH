import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { createSpace } from '../src/accounts.ts';
import { balanceOf } from '../src/credits.ts';
import { PLAN_ROWS, SAMPLE_TIER } from '../../shared/samplePlan.ts';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

const Summary = z.object({
  sample: z.boolean(),
  addons: z.array(z.number()),
  canTurnOn: z.boolean(),
  trialDaysLeft: z.number().nullable(),
  usage: z.array(z.object({ key: z.string(), of: z.number().nullable() })),
});
const Menu = z.object({ nav: z.array(z.object({ key: z.string(), to: z.string() })) });
const summary = async (h: Harness, p: Person): Promise<z.infer<typeof Summary>> =>
  Summary.parse((await call(h, p, 'GET', '/api/plan')).body);
const menu = async (h: Harness, p: Person): Promise<string[]> =>
  Menu.parse((await call(h, p, 'GET', '/api/session')).body).nav.map((i) => i.to);
const extra = PLAN_ROWS.find((r) => r.tier > SAMPLE_TIER)?.no ?? 0;

describe('sample plan: Features page and Plan page data', () => {
  let h: Harness;
  let sample: string;
  let owner: Person;
  let member: Person;
  let viewer: Person;
  let real: string;
  let realOwner: Person;
  before(async () => {
    h = await start();
    sample = createSpace(h.app, { name: 'Sample family', accountType: 'individual', sample: true, credits: 50 });
    owner = await person(h, sample, 'Admin');
    member = await person(h, sample, 'Operator');
    viewer = await person(h, sample, 'Viewer');
    real = newSpace(h, 'individual');
    realOwner = await person(h, real, 'Admin');
  });
  after(() => h.close());

  it('a sample space shows a sample trial and sample numbers, and the owner may turn add-ons on', async () => {
    const s = await summary(h, owner);
    assert.deepEqual([s.sample, s.canTurnOn, s.trialDaysLeft, s.addons], [true, true, 12, []]);
    assert.ok(s.usage.some((u) => u.key === 'pages' && u.of === 2000));
  });
  it('Turn on records one sample add-on, once, with an audit line and no charge', async () => {
    const before = balanceOf(h.app.db, sample);
    assert.equal((await call(h, owner, 'POST', '/api/plan/addons', { featureNo: extra })).status, 200);
    assert.equal((await call(h, owner, 'POST', '/api/plan/addons', { featureNo: extra })).status, 200);
    assert.deepEqual((await summary(h, owner)).addons, [extra]);
    assert.equal(
      h.app.db.all("SELECT 1 FROM audit WHERE space_id=? AND action='plan.addon.on'", sample).length,
      1,
      'one audit line, not two',
    );
    const after = balanceOf(h.app.db, sample);
    assert.deepEqual(after, before, 'nothing is charged');
    assert.equal((await call(h, owner, 'DELETE', `/api/plan/addons/${extra}`)).status, 200);
    assert.deepEqual((await summary(h, owner)).addons, []);
  });
  it('a feature the plan already has cannot be added again, and a made-up number is refused', async () => {
    assert.equal((await call(h, owner, 'POST', '/api/plan/addons', { featureNo: 1 })).status, 400);
    assert.equal((await call(h, owner, 'POST', '/api/plan/addons', { featureNo: 999 })).status, 400);
  });
  it('people without billing rights cannot turn anything on, and the plan view says so', async () => {
    assert.equal((await call(h, member, 'POST', '/api/plan/addons', { featureNo: extra })).status, 403);
    assert.equal((await call(h, viewer, 'POST', '/api/plan/addons', { featureNo: extra })).status, 403);
    assert.equal((await summary(h, member)).canTurnOn, false);
    assert.equal((await call(h, null, 'GET', '/api/plan')).status, 401);
  });
  it('a real space says billing is not connected: no trial, real counts only, and Turn on is refused', async () => {
    const s = await summary(h, realOwner);
    assert.deepEqual([s.sample, s.trialDaysLeft, s.addons], [false, null, []]);
    assert.ok(s.usage.length > 0 && s.usage.every((u) => u.key !== 'questions'));
    const r = await call(h, realOwner, 'POST', '/api/plan/addons', { featureNo: extra });
    assert.equal(r.status, 409);
    assert.equal(h.app.db.all('SELECT 1 FROM sample_addons WHERE space_id=?', real).length, 0);
  });
  it('one space never sees or changes another space', async () => {
    await call(h, owner, 'POST', '/api/plan/addons', { featureNo: extra });
    assert.deepEqual((await summary(h, realOwner)).addons, []);
    assert.equal((await call(h, realOwner, 'DELETE', `/api/plan/addons/${extra}`)).status, 200);
    assert.deepEqual((await summary(h, owner)).addons, [extra], 'the other space was not touched');
  });
  it('the menu lists Features for the owner and the member, Plan & billing only for who may see billing, and neither for the viewer', async () => {
    const o = await menu(h, owner);
    assert.ok(o.includes('/app/features') && o.includes('/app/plan'));
    assert.ok(
      ['/app/research', '/app/stories', '/app/memory-fun'].every((p) => o.includes(p)),
      'the pages that exist are listed',
    );
    assert.ok(
      ['/app/profiles', '/app/time-lens', '/app/phone-capture', '/app/connect'].every((p) => !o.includes(p)),
      'pages not built yet are not linked',
    );
    const m = await menu(h, member);
    assert.ok(m.includes('/app/features') && !m.includes('/app/plan'));
    const v = await menu(h, viewer);
    assert.ok(!v.includes('/app/features') && !v.includes('/app/plan'));
  });
});
