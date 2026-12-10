// The screens S5-15 to S5-17, S5-28, S5-29 and S10-16: what the server says to each role, over real HTTP.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { admin } from '../../shared/contract/admin.ts';
import { newId, now } from '../src/db.ts';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

const parse = <T extends z.ZodType>(schema: T, body: unknown): z.output<T> => schema.parse(body);

describe('S10-16 the menu of every role in every kind of account', () => {
  let h: Harness;
  let boss: Person;
  before(async () => {
    h = await start();
    boss = await person(h, newSpace(h, 'archives'), 'Admin');
  });
  after(() => h.close());
  it('an Admin gets Individual, Enterprise and Archives, each with its roles, built by the real menu function', async () => {
    const r = await call(h, boss, 'GET', '/api/admin/nav-matrix');
    assert.equal(r.status, 200);
    const { accounts } = parse(admin.navMatrix.out, r.body);
    assert.deepEqual(
      accounts.map((a) => a.account),
      ['individual', 'enterprise', 'archives'],
    );
    const roles = (a: string): string[] => accounts.find((x) => x.account === a)?.rows.map((x) => x.role) ?? [];
    assert.deepEqual(roles('individual'), ['Admin', 'Operator', 'Checker', 'Viewer', 'Guest']);
    assert.deepEqual(roles('archives'), ['Admin', 'Operator', 'Checker', 'Viewer', 'Support']);
    const row = (a: string, role: string) => accounts.find((x) => x.account === a)?.rows.find((x) => x.role === role);
    assert.equal(row('individual', 'Admin')?.label, 'Owner');
    assert.equal(row('archives', 'Admin')?.label, 'Admin');
    assert.equal(row('individual', 'Admin')?.items[0]?.key, 'nav.home');
    assert.ok(
      row('individual', 'Checker')?.items.some((i) => i.key === 'nav.check'),
      'an Individual checker opens Check readings',
    );
    assert.ok(
      row('archives', 'Admin')?.items.some((i) => i.key === 'nav.collections'),
      'an Archives admin has Collections',
    );
    assert.ok(!row('enterprise', 'Admin')?.items.some((i) => i.key === 'nav.collections'), 'an Enterprise admin does not');
    assert.ok(
      row('enterprise', 'Admin')?.items.some((i) => i.key === 'admin.overview'),
      'the admin overview is in a Studio admin menu',
    );
    const viewer = row('archives', 'Viewer')?.items ?? [];
    const top = row('archives', 'Admin')?.items ?? [];
    assert.ok(viewer.length > 0 && viewer.length < top.length, 'a viewer has a smaller menu than an Admin');
    assert.ok(!viewer.some((i) => ['admin.roles', 'admin.invite', 'admin.apikeys', 'admin.credits', 'admin.overview'].includes(i.key)));
  });
  it('platform support has no menu and says why; the matrix agrees with the real menu for the same role and account', async () => {
    const { accounts } = parse(admin.navMatrix.out, (await call(h, boss, 'GET', '/api/admin/nav-matrix')).body);
    const support = accounts.find((a) => a.account === 'archives')?.rows.find((r) => r.role === 'Support');
    assert.deepEqual(support?.items, []);
    assert.match(support?.note ?? '', /pass/);
    // The Admin of an archive sees, for the Admin row of Archives, the same pages as the real menu lists.
    const me = parse(z.object({ nav: z.array(z.object({ key: z.string() })) }), (await call(h, boss, 'GET', '/api/session')).body);
    const row = accounts.find((a) => a.account === 'archives')?.rows.find((r) => r.role === 'Admin');
    assert.deepEqual(
      row?.items.map((i) => i.key),
      me.nav.map((i) => i.key),
    );
  });
  it('only an Admin may see it: every other role is refused in plain words', async () => {
    const space = boss ? h.app.db.one<{ space_id: string }>('SELECT space_id FROM users WHERE id=?', boss.id)?.space_id : null;
    for (const role of ['Operator', 'Checker', 'Viewer']) {
      const p = await person(h, space ?? null, role);
      const r = await call(h, p, 'GET', '/api/admin/nav-matrix');
      assert.equal(r.status, 403, role);
    }
    assert.equal((await call(h, null, 'GET', '/api/admin/nav-matrix')).status, 401);
  });
});

describe('S5-28 volunteers and checking', () => {
  let h: Harness;
  let space: string;
  let boss: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'archives');
    boss = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('lists Checker accounts with what each accepted, and open invitations for a Checker', async () => {
    const mei = await person(h, space, 'Checker', 'Mei Tan');
    await person(h, space, 'Viewer', 'Grace Viewer');
    h.app.db.run(
      "INSERT INTO results(id,space_id,job_id,feature_no,file_id,page,body,source,state,created_by,decided_by,created) VALUES(?,?,NULL,153,NULL,0,'{}','person','accepted',?,?,?)",
      newId(),
      space,
      boss.id,
      mei.id,
      now(),
    );
    assert.equal((await call(h, boss, 'POST', '/api/admin/invites', { email: 'new.checker@example.test', role: 'Checker' })).status, 200);
    const r = parse(admin.team.out, (await call(h, boss, 'GET', '/api/admin/team')).body);
    assert.deepEqual(
      r.volunteers.map((v) => v.name),
      ['Mei Tan'],
      'only Checkers are volunteers',
    );
    assert.equal(r.volunteers[0]?.checked, 1);
    assert.deepEqual(
      r.invited.map((i) => i.email),
      ['new.checker@example.test'],
    );
  });
  it('an Operator may look (feature 154 is Request approval for them); a Checker and a Viewer are refused', async () => {
    assert.equal((await call(h, await person(h, space, 'Operator'), 'GET', '/api/admin/team')).status, 200);
    assert.equal((await call(h, await person(h, space, 'Checker'), 'GET', '/api/admin/team')).status, 403);
    assert.equal((await call(h, await person(h, space, 'Viewer'), 'GET', '/api/admin/team')).status, 403);
  });
  it('never lists another space’s people', async () => {
    const other = newSpace(h, 'archives');
    await person(h, other, 'Checker', 'Other Space Checker');
    const r = parse(admin.team.out, (await call(h, boss, 'GET', '/api/admin/team')).body);
    assert.ok(!r.volunteers.some((v) => v.name === 'Other Space Checker'));
  });
});

describe('S5-29 platform admin is for ACTIGEN staff only', () => {
  let h: Harness;
  let space: string;
  before(async () => {
    h = await start();
    space = newSpace(h, 'archives');
  });
  after(() => h.close());
  it('platform support (no space, no pass) gets counts, names, states and prices', async () => {
    const staff = await person(h, null, 'Support', 'Sam Support');
    h.app.db.run(
      "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created,finished) VALUES(?,?,153,'[]','{}','failed','x',0,?,?,?)",
      newId(),
      space,
      staff.id,
      now(),
      now(),
    );
    const r = await call(h, staff, 'GET', '/api/operator/overview');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const d = parse(admin.operator.out, r.body);
    assert.ok(d.accounts.some((a) => a.id === space && a.accountType === 'archives'));
    assert.equal(d.tiles.failedLastHour, 1);
    assert.ok(d.prices.length > 0);
    // Counts and names only: nothing in the answer is a file name, a person's e-mail or a record.
    assert.ok(!JSON.stringify(r.body).includes('@example.test'), 'no e-mail address in the platform overview');
  });
  it('every customer role gets the same plain refusal, and cannot ask for it', async () => {
    for (const role of ['Admin', 'Operator', 'Checker', 'Viewer']) {
      const p = await person(h, space, role);
      const r = await call(h, p, 'GET', '/api/operator/overview');
      assert.equal(r.status, 403, role);
      assert.match(JSON.stringify(r.body), /ACTIGEN staff only/);
      assert.match(JSON.stringify(r.body), /"can_request":false/, role);
    }
    assert.equal((await call(h, null, 'GET', '/api/operator/overview')).status, 401);
  });
  it('the permission is Full for Support and Hidden for every other role in the permission table', () => {
    const cells = h.app.db.all<{ role: string; level: string }>(
      "SELECT role,level FROM platform_permissions WHERE key='platform.operator'",
    );
    assert.equal(cells.length, 6);
    for (const c of cells) assert.equal(c.level, c.role === 'Support' ? 'Full' : 'Hidden', c.role);
  });
  it('the menu of no customer role links to the platform page', async () => {
    const { accounts } = parse(admin.navMatrix.out, (await call(h, await person(h, space, 'Admin'), 'GET', '/api/admin/nav-matrix')).body);
    for (const a of accounts) for (const r of a.rows) assert.ok(!r.items.some((i) => i.to === '/operator'), `${a.account} ${r.role}`);
  });
});
