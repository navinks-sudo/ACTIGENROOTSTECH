// One test per security finding from roots-demo-app/SECURITY_REVIEW.md. Findings 1, 2, 4, 5 and 7 are in auth.test.ts and library.test.ts.
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { createSpace, createUser } from '../src/accounts.ts';
import { Limiter } from '../src/limiter.ts';
import { call, newSpace, person, STRONG, start, type Harness, type Person } from './harness.ts';

const Id = z.object({ person: z.object({ id: z.string(), name: z.string(), living: z.boolean(), masked: z.boolean() }) });
const auditRows = (h: Harness, space: string, action: string): { target: string; actor: string | null }[] =>
  h.app.db.all<{ target: string; actor: string | null }>('SELECT target,actor FROM audit WHERE space_id=? AND action=?', space, action);

describe('finding 3: an administrator cannot take over a space without a trace', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('a reset and an added person are written to the history of the space they belong to', async () => {
    const space = newSpace(h);
    const admin = await person(h, space, 'Admin');
    const member = await person(h, space, 'Operator', 'Maeve Walsh');
    const reset = await call(h, admin, 'POST', `/api/admin/members/${member.id}/reset`);
    assert.equal(reset.status, 200);
    const add = await call(h, admin, 'POST', '/api/admin/members', {
      email: 'new.person@example.test',
      name: 'New Person',
      role: 'Viewer',
    });
    assert.equal(add.status, 200);
    assert.equal(auditRows(h, space, 'member.password_reset').length, 1);
    assert.equal(auditRows(h, space, 'member.added').length, 1);
    assert.equal(
      h.app.db.one<{ n: number }>(
        'SELECT COUNT(*) AS n FROM audit WHERE space_id IS NULL AND action IN (?,?)',
        'member.password_reset',
        'member.added',
      )?.n,
      0,
      'nothing is logged with no space',
    );
    // The person is told, and signed out everywhere.
    assert.equal(
      h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM mail_outbox WHERE recipient=? AND subject LIKE ?', member.email, '%reset%')?.n,
      1,
    );
    assert.equal((await call(h, member, 'GET', '/api/session')).status, 401);
  });
  it('an Admin of another space cannot reach the person at all', async () => {
    const a = newSpace(h);
    const b = newSpace(h);
    const adminB = await person(h, b, 'Admin');
    const victim = await person(h, a, 'Admin', 'Owner');
    assert.equal((await call(h, adminB, 'POST', `/api/admin/members/${victim.id}/reset`)).status, 404);
    assert.equal((await call(h, adminB, 'PATCH', `/api/admin/members/${victim.id}`, { status: 'disabled' })).status, 404);
  });
  it('an Operator cannot add or reset people', async () => {
    const space = newSpace(h);
    const op = await person(h, space, 'Operator');
    const other = await person(h, space, 'Viewer');
    assert.notEqual((await call(h, op, 'POST', `/api/admin/members/${other.id}/reset`)).status, 200);
    assert.notEqual(
      (await call(h, op, 'POST', '/api/admin/members', { email: 'x.y@example.test', name: 'X Y', role: 'Viewer' })).status,
      200,
    );
  });
});

describe('finding 6: a page checking for news does not keep a person signed in', () => {
  let h: Harness;
  let t = Date.now();
  before(async () => {
    h = await start({ ACTIGEN_IDLE_MINUTES: '1' }, { clock: () => t });
  });
  after(() => h.close());
  it('an unattended page signs out after the idle time, but real use keeps going', async () => {
    const space = newSpace(h);
    const idle = await person(h, space, 'Operator');
    const busy = await person(h, space, 'Operator');
    for (let i = 0; i < 4; i++) {
      t += 20_000;
      assert.equal((await call(h, idle, 'GET', '/api/session/ping')).status, i < 2 ? 200 : 401, `ping ${i}`);
      assert.equal((await call(h, busy, 'GET', '/api/session')).status, 200, `use ${i}`);
    }
    assert.equal((await call(h, busy, 'GET', '/api/session')).status, 200);
  });
});

describe('finding 8: weak passwords', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('refuses common and easy-to-guess passwords, accepts a good one', async () => {
    const space = newSpace(h);
    const p = await person(h, space, 'Operator', 'Maeve Walsh');
    for (const bad of ['Password1234', 'password123456', 'qwertyuiop12', '123456789012', 'aaaaaaaaaaaa', 'MaeveWalsh2026', 'short1A']) {
      assert.equal((await call(h, p, 'POST', '/api/auth/password', { current: STRONG, next: bad })).status, 400, bad);
    }
    assert.equal((await call(h, p, 'POST', '/api/auth/password', { current: STRONG, next: 'Copper-Kettle-9921-orbit' })).status, 200);
  });
});

describe('findings 9 and 10: the limiter is bounded and does not record a flood', () => {
  it('a flood of new keys does not undo a lockout (9)', () => {
    const l = new Limiter(100);
    for (let i = 0; i < 5; i++) assert.equal(l.hit('victim', 5, 60_000), true);
    assert.equal(l.hit('victim', 5, 60_000), false);
    for (let i = 0; i < 5000; i++) l.hit(`noise:${i}`, 5, 60_000);
    assert.ok(l.size <= 100, `size ${l.size}`);
    assert.equal(l.hit('victim', 5, 60_000), false, 'the lockout survived the flood');
  });
  it('refused tries are not recorded (10)', () => {
    const l = new Limiter();
    for (let i = 0; i < 5; i++) l.hit('k', 5, 60_000);
    for (let i = 0; i < 10_000; i++) assert.equal(l.hit('k', 5, 60_000), false);
    assert.equal(l.count('k', 60_000), 5);
  });
  it('old attempts leave the window', () => {
    let t = 1000;
    const l = new Limiter(10, () => t);
    for (let i = 0; i < 3; i++) l.hit('k', 3, 1000);
    assert.equal(l.hit('k', 3, 1000), false);
    t += 1500;
    assert.equal(l.hit('k', 3, 1000), true);
  });
});

describe('finding 11: a stranger cannot keep a person locked out', () => {
  it('wrong tries from one address do not stop the real person signing in from another', async () => {
    const h = await start({ ACTIGEN_TRUST_PROXY: '1', ACTIGEN_LOGIN_TRIES: '3' });
    try {
      const space = createSpace(h.app, { name: 'S', accountType: 'enterprise' });
      await createUser(h.app, { email: 'owner@example.test', name: 'Owner Person', spaceId: space, role: 'Admin', password: STRONG });
      h.app.db.run('UPDATE users SET must_change=0');
      const from = (ip: string, password: string): Promise<{ status: number }> =>
        call(h, null, 'POST', '/api/auth/login', { email: 'owner@example.test', password }, { 'x-forwarded-for': ip });
      for (const ip of ['9.9.9.1', '9.9.9.2', '9.9.9.3', '9.9.9.4'])
        for (let i = 0; i < 3; i++) assert.equal((await from(ip, 'not-the-password-1')).status, 401);
      assert.equal((await from('9.9.9.1', 'not-the-password-1')).status, 429, 'the attacker is stopped at that address');
      assert.equal((await from('8.8.8.8', STRONG)).status, 200, 'the real person gets in');
    } finally {
      await h.close();
    }
  });
});

describe('finding 12: face permission is the Admin’s alone', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('no one else can give or withdraw it', async () => {
    const space = newSpace(h, 'individual');
    const admin = await person(h, space, 'Admin');
    const made = Id.parse((await call(h, admin, 'POST', '/api/people', { name: 'Anne Walsh', born: '1890', died: '1960' })).body);
    for (const role of ['Operator', 'Checker', 'Viewer']) {
      const p = await person(h, space, role);
      const r = await call(h, p, 'PUT', `/api/people/${made.person.id}/face`, { allowed: true });
      assert.notEqual(r.status, 200, role);
    }
    assert.equal(h.app.db.one<{ f: number }>('SELECT face_permission AS f FROM people WHERE id=?', made.person.id)?.f, 0);
    assert.equal((await call(h, admin, 'PUT', `/api/people/${made.person.id}/face`, { allowed: true })).status, 200);
    assert.equal(auditRows(h, space, 'face.allowed').length, 1);
  });
});

describe('finding 13: temporary passwords end', () => {
  it('a temporary password does not work after its time', async () => {
    let t = Date.now();
    const h = await start({ ACTIGEN_TEMP_PASSWORD_HOURS: '2' }, { clock: () => t });
    try {
      const space = createSpace(h.app, { name: 'S', accountType: 'enterprise' });
      await createUser(h.app, {
        email: 'temp@example.test',
        name: 'Temp Person',
        spaceId: space,
        role: 'Operator',
        password: STRONG,
        temporary: true,
      });
      assert.equal((await call(h, null, 'POST', '/api/auth/login', { email: 'temp@example.test', password: STRONG })).status, 200);
      t += 3 * 3600_000;
      const late = await call(h, null, 'POST', '/api/auth/login', { email: 'temp@example.test', password: STRONG });
      assert.equal(late.status, 401);
      assert.match(JSON.stringify(late.body), /temp_expired/);
    } finally {
      await h.close();
    }
  });
});

describe('finding 14: one member cannot fill the space', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('people, links, events and items have a cap per space, and another space is not affected', async () => {
    const a = newSpace(h);
    const b = newSpace(h);
    for (const [key, v] of [
      ['limit.people', '3'],
      ['limit.events', '2'],
      ['limit.items', '2'],
    ] as const)
      h.app.db.run('INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?)', a, key, v);
    const pa = await person(h, a, 'Admin');
    const pb = await person(h, b, 'Admin');
    const ids: string[] = [];
    for (let i = 0; i < 3; i++)
      ids.push(Id.parse((await call(h, pa, 'POST', '/api/people', { name: `Person ${i}`, born: '1800' })).body).person.id);
    assert.equal((await call(h, pa, 'POST', '/api/people', { name: 'One too many' })).status, 413);
    assert.equal((await call(h, pb, 'POST', '/api/people', { name: 'Fine here' })).status, 200);
    const first = ids[0] ?? '';
    for (let i = 0; i < 2; i++)
      assert.equal((await call(h, pa, 'POST', `/api/people/${first}/events`, { year: 1850 + i, title: 'Event' })).status, 200);
    assert.equal((await call(h, pa, 'POST', `/api/people/${first}/events`, { year: 1900, title: 'Too many' })).status, 413);
    for (let i = 0; i < 2; i++) assert.equal((await call(h, pa, 'POST', '/api/features/146/items', { title: `Note ${i}` })).status, 200);
    assert.equal((await call(h, pa, 'POST', '/api/features/146/items', { title: 'Too many' })).status, 413);
  });
});

describe('finding 15: a strange address is a plain 400, not a crash', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  const raw = (path: string): Promise<number> =>
    new Promise((res, rej) => {
      const u = new URL(h.base);
      request({ host: u.hostname, port: u.port, path, method: 'GET' }, (r) => {
        r.resume();
        res(r.statusCode ?? 0);
      })
        .on('error', rej)
        .end();
    });
  it('answers 400 and keeps serving', async () => {
    for (const p of ['//', '//evil.example/x', '///', '/\\\\evil.example']) assert.ok([400, 404].includes(await raw(p)), p);
    assert.equal(await raw('//'), 400);
    assert.equal(await raw('/api/auth/ping-that-does-not-exist'), 404);
    assert.equal((await call(h, null, 'GET', '/api/session')).status, 401);
  });
});

describe('finding 16: anyone who might be alive is treated as alive', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let viewer: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin');
    viewer = await person(h, space, 'Viewer');
  });
  after(() => h.close());
  const add = async (body: Record<string, unknown>): Promise<string> =>
    Id.parse((await call(h, admin, 'POST', '/api/people', body)).body).person.id;
  it('no death date and a recent birth means living, even when nobody ticked "living"', async () => {
    const recent = await add({ name: 'Recent Walsh', born: '1951' });
    const unknown = await add({ name: 'Unknown Walsh' });
    const old = await add({ name: 'Old Walsh', born: '1850' });
    const gone = await add({ name: 'Gone Walsh', born: '1950', deceased: true });
    const child = await add({ name: 'Child Walsh', born: '1900', died: '1905', minor: true });
    const seen = async (id: string): Promise<{ id: string; living: boolean; masked: boolean; name: string }> =>
      Id.parse((await call(h, viewer, 'GET', `/api/people/${id}`)).body).person;
    const r = await seen(recent);
    assert.equal(r.masked, true);
    assert.equal(r.name, 'Living person');
    assert.equal((await seen(unknown)).masked, true);
    assert.equal((await seen(old)).masked, false);
    assert.equal((await seen(gone)).masked, false);
    assert.equal((await seen(child)).masked, true, 'a child stays private');
  });
  it('the tree file leaves out anyone who might be alive, and only an Admin can include them', async () => {
    const out = z
      .object({ text: z.string(), people: z.number(), leftOut: z.number() })
      .parse((await call(h, admin, 'GET', '/api/tree/gedcom')).body);
    assert.ok(
      !out.text.includes('Recent') && !out.text.includes('Unknown') && !out.text.includes('1951'),
      'living names and dates are not in the file',
    );
    assert.ok(out.text.includes('Old') && out.text.includes('Gone'));
    assert.ok(out.leftOut >= 3);
    const withAll = z.object({ text: z.string() }).parse((await call(h, admin, 'GET', '/api/tree/gedcom?living=1')).body);
    assert.ok(withAll.text.includes('Recent'));
    assert.notEqual((await call(h, viewer, 'GET', '/api/tree/gedcom')).status, 200);
  });
  it('a share link will not show a person who might be alive until an Admin opens them', async () => {
    const id = await add({ name: 'Shared Walsh', born: '1975' });
    assert.equal((await call(h, admin, 'POST', '/api/shares', { kind: 'family_link', targetType: 'person', targetId: id })).status, 403);
    assert.equal((await call(h, admin, 'POST', `/api/people/${id}/open`, { opened: true })).status, 200);
    assert.equal((await call(h, admin, 'POST', '/api/shares', { kind: 'family_link', targetType: 'person', targetId: id })).status, 200);
  });
});
