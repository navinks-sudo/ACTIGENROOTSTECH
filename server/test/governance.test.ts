// The platform screens S10-01 to S10-17, over real HTTP.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { verifyChain } from '../src/audit.ts';
import { newId, now } from '../src/db.ts';
import { call, newSpace, person, STRONG, start, type Harness, type Person } from './harness.ts';

const Rolesy = z.object({
  classes: z.array(
    z.object({
      key: z.string(),
      locked: z.boolean(),
      cells: z.record(z.string(), z.object({ level: z.string(), default: z.string(), changed: z.boolean() })),
    }),
  ),
  roles: z.array(z.object({ key: z.string() })),
});
const Pending = z.object({ approval: z.object({ id: z.string(), status: z.string() }).nullable() });

describe('S10 roles, custom roles, navigation', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('a space can change what a role gets for a whole kind of record, and it takes effect', async () => {
    const viewer = await person(h, space, 'Viewer');
    const roles = Rolesy.parse((await call(h, admin, 'GET', '/api/admin/roles')).body);
    // A feature whose Viewer cell is the same as the class default, so the space's change reaches it.
    const target = h.app.db.all<{ no: number; class_key: string; level: string; def: string }>(
      "SELECT f.no,f.class_key,p.level,d.level AS def FROM features f JOIN feature_permissions p ON p.feature_no=f.no AND p.role='Viewer' JOIN class_defaults d ON d.class_key=f.class_key AND d.role='Viewer' JOIN classes c ON c.key=f.class_key WHERE p.level=d.level AND c.locked=0 AND p.level='Hidden' LIMIT 1",
    )[0];
    assert.ok(target, 'a hidden class exists for Viewer');
    assert.equal((await call(h, viewer, 'GET', `/api/features/${target.no}`)).status, 403);
    assert.equal(
      (await call(h, admin, 'PUT', '/api/admin/roles/cell', { role: 'Viewer', classKey: target.class_key, level: 'View only' })).status,
      200,
    );
    assert.equal((await call(h, viewer, 'GET', `/api/features/${target.no}`)).status, 200);
    const after = Rolesy.parse((await call(h, admin, 'GET', '/api/admin/roles')).body);
    assert.equal(after.classes.find((c) => c.key === target.class_key)?.cells.Viewer?.changed, true);
    assert.equal(roles.roles.length >= 4, true);
    assert.equal(
      (await call(h, admin, 'PUT', '/api/admin/roles/cell', { role: 'Viewer', classKey: target.class_key, level: 'Hidden' })).status,
      200,
      'put back',
    );
    assert.equal((await call(h, viewer, 'GET', `/api/features/${target.no}`)).status, 403);
  });
  it('always-private kinds cannot be opened up, the Admin row cannot change, other roles cannot change rules', async () => {
    assert.equal(
      (await call(h, admin, 'PUT', '/api/admin/roles/cell', { role: 'Viewer', classKey: 'biometric', level: 'Full' })).status,
      403,
    );
    assert.equal(
      (await call(h, admin, 'PUT', '/api/admin/roles/cell', { role: 'Admin', classKey: 'capture', level: 'Hidden' })).status,
      403,
    );
    const op = await person(h, space, 'Operator');
    assert.notEqual(
      (await call(h, op, 'PUT', '/api/admin/roles/cell', { role: 'Viewer', classKey: 'capture', level: 'Full' })).status,
      200,
    );
    assert.equal((await call(h, op, 'GET', '/api/admin/roles')).status, 403);
  });
  it('a custom role is bounded by the person who makes it and by the always-private rule', async () => {
    assert.equal(
      (await call(h, admin, 'POST', '/api/admin/roles/custom', { name: 'Peeker', base: 'Viewer', cells: { biometric: 'Full' } })).status,
      403,
    );
    const made = await call(h, admin, 'POST', '/api/admin/roles/custom', {
      name: 'Reader only',
      base: 'Viewer',
      cells: { read: 'View only' },
    });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.equal((await call(h, admin, 'POST', '/api/admin/roles/custom', { name: 'Reader only', base: 'Viewer', cells: {} })).status, 409);
    const id = z.object({ id: z.string() }).parse(made.body).id;
    const nav = z
      .object({ items: z.array(z.object({ key: z.string() })), hidden: z.number() })
      .parse((await call(h, admin, 'GET', `/api/admin/nav-preview/custom:${id}`)).body);
    assert.ok(nav.items.length > 0 && nav.hidden > 0, 'a smaller menu for a smaller role');
    const navAdmin = z
      .object({ items: z.array(z.object({ key: z.string() })), hidden: z.number() })
      .parse((await call(h, admin, 'GET', '/api/admin/nav-preview/Admin')).body);
    assert.ok(navAdmin.items.length > nav.items.length);
    assert.equal((await call(h, admin, 'DELETE', `/api/admin/roles/custom/${id}`)).status, 200);
  });
});

describe('S10 invitations and approvals', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('an Admin invites, the person sets a password and signs in', async () => {
    const r = await call(h, admin, 'POST', '/api/admin/invites', { email: 'newcomer@example.test', role: 'Viewer', mfaRequired: false });
    assert.equal(r.status, 200);
    const link = z.object({ link: z.string() }).parse(r.body).link;
    const tok = link.slice(link.lastIndexOf('/') + 1);
    assert.equal(
      (await call(h, null, 'POST', '/api/auth/invite/accept', { token: tok, name: 'Newcomer Person', password: 'Password1234' })).status,
      400,
      'a weak password is refused',
    );
    assert.equal(
      (await call(h, null, 'POST', '/api/auth/invite/accept', { token: tok, name: 'Newcomer Person', password: 'Quiet-Meadow-7731-glass' }))
        .status,
      200,
    );
    assert.equal(
      (await call(h, null, 'POST', '/api/auth/invite/accept', { token: tok, name: 'Again', password: 'Quiet-Meadow-7731-glass' })).status,
      404,
      'a link works once',
    );
    const login = await call(h, null, 'POST', '/api/auth/login', { email: 'newcomer@example.test', password: 'Quiet-Meadow-7731-glass' });
    assert.equal(login.status, 200);
  });
  it('an Operator’s invitation waits for an Admin, then works once', async () => {
    const op = await person(h, space, 'Operator');
    const first = await call(h, op, 'POST', '/api/admin/invites', { email: 'second@example.test', role: 'Viewer', mfaRequired: false });
    assert.equal(first.status, 202);
    const approval = Pending.parse(first.body).approval;
    assert.equal(approval?.status, 'pending');
    assert.equal(
      (await call(h, op, 'POST', '/api/admin/invites', { email: 'second@example.test', role: 'Viewer', mfaRequired: false })).status,
      202,
      'asking again does not make a second request',
    );
    assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM requests WHERE requester=? AND status='pending'", op.id)?.n, 1);
    assert.equal(
      (await call(h, op, 'POST', `/api/admin/requests/${approval?.id}/decision`, { decision: 'approve' })).status,
      403,
      'the Operator cannot approve their own',
    );
    assert.equal((await call(h, admin, 'POST', `/api/admin/requests/${approval?.id}/decision`, { decision: 'approve' })).status, 200);
    assert.equal(
      (await call(h, op, 'POST', '/api/admin/invites', { email: 'second@example.test', role: 'Viewer', mfaRequired: false })).status,
      200,
    );
    assert.equal(
      (await call(h, op, 'POST', '/api/admin/invites', { email: 'third@example.test', role: 'Viewer', mfaRequired: false })).status,
      202,
      'the approval was used up',
    );
    assert.equal(
      (await call(h, op, 'POST', '/api/admin/invites', { email: 'x@example.test', role: 'Admin', mfaRequired: false })).status,
      202,
    );
  });
  it('a Viewer can ask for access to something hidden, an Admin decides, and the access ends', async () => {
    const viewer = await person(h, space, 'Viewer');
    const hidden =
      h.app.db.one<{ no: number }>(
        "SELECT f.no FROM features f JOIN feature_permissions p ON p.feature_no=f.no AND p.role='Viewer' JOIN classes c ON c.key=f.class_key WHERE p.level='Hidden' AND c.locked=0 LIMIT 1",
      )?.no ?? 0;
    assert.equal((await call(h, viewer, 'GET', `/api/features/${hidden}`)).status, 403);
    const ask = await call(h, viewer, 'POST', '/api/requests', {
      feature: hidden,
      wants: 'View only',
      days: 2,
      reason: 'I help with the family tree',
    });
    assert.equal(ask.status, 200);
    const id = z.object({ request: z.object({ id: z.string() }) }).parse(ask.body).request.id;
    assert.equal(
      (await call(h, viewer, 'POST', '/api/requests', { feature: hidden, wants: 'View only', days: 2, reason: 'again please' })).status,
      409,
    );
    assert.notEqual((await call(h, viewer, 'GET', '/api/requests?scope=inbox')).status, 200, 'a Viewer has no inbox');
    const inbox = z
      .object({ requests: z.array(z.object({ id: z.string(), status: z.string() })) })
      .parse((await call(h, admin, 'GET', '/api/requests?scope=inbox')).body);
    assert.ok(inbox.requests.some((x) => x.id === id && x.status === 'pending'));
    assert.equal((await call(h, admin, 'POST', `/api/admin/requests/${id}/decision`, { decision: 'approve', days: 2 })).status, 200);
    assert.equal((await call(h, viewer, 'GET', `/api/features/${hidden}`)).status, 200);
    h.app.db.run('UPDATE grants SET expires=? WHERE user_id=?', Date.now() - 1000, viewer.id);
    assert.equal((await call(h, viewer, 'GET', `/api/features/${hidden}`)).status, 403, 'it ends');
    const locked =
      h.app.db.one<{ no: number }>('SELECT f.no FROM features f JOIN classes c ON c.key=f.class_key WHERE c.locked=1 LIMIT 1')?.no ?? 0;
    assert.equal(
      (await call(h, viewer, 'POST', '/api/requests', { feature: locked, wants: 'View only', days: 1, reason: 'please let me' })).status,
      403,
      'always-private kinds cannot be asked for',
    );
  });
  it('the review queue lists what waits for a second person', async () => {
    const op = await person(h, space, 'Operator');
    await call(h, op, 'POST', '/api/features/37/results', { body: { text: 'typed' } });
    const q = z
      .object({ items: z.array(z.object({ kind: z.string(), mine: z.boolean() })) })
      .parse((await call(h, admin, 'GET', '/api/admin/approvals')).body);
    assert.ok(q.items.some((x) => x.kind === 'result' && !x.mine));
  });
});

describe('S10 audit, sessions, keys, export gate, support, privacy, credits', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual', 25);
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('the audit log shows everything to an Admin and only their own to others, and it cannot be changed', async () => {
    const op = await person(h, space, 'Operator');
    await call(h, admin, 'POST', '/api/people', { name: 'Anne Walsh', born: '1890', died: '1950' });
    await call(h, op, 'POST', '/api/people', { name: 'Tom Walsh', born: '1890', died: '1950' });
    const A = z.object({ rows: z.array(z.object({ action: z.string() })), limitedToYou: z.boolean(), total: z.number() });
    const all = A.parse((await call(h, admin, 'GET', '/api/admin/audit?action=person.')).body);
    const mine = A.parse((await call(h, op, 'GET', '/api/admin/audit?action=person.')).body);
    assert.equal(all.total, 2);
    assert.equal(mine.total, 1);
    assert.equal(mine.limitedToYou, true);
    assert.equal(z.object({ intact: z.boolean() }).parse((await call(h, admin, 'GET', '/api/admin/audit/verify')).body).intact, true);
    assert.throws(() => h.app.db.run("UPDATE audit SET action='x' WHERE space_id=?", space), /cannot be changed/);
    assert.throws(() => h.app.db.run('DELETE FROM audit WHERE space_id=?', space), /cannot be changed/);
    assert.equal(verifyChain(h.app.db, space), null);
  });
  it('sessions: an Admin sees and ends anyone’s, others only their own', async () => {
    const op = await person(h, space, 'Operator');
    const viewer = await person(h, space, 'Viewer');
    const S = z.object({ sessions: z.array(z.object({ id: z.string(), user: z.string() })), all: z.boolean() });
    const seen = S.parse((await call(h, admin, 'GET', '/api/sessions')).body);
    assert.equal(seen.all, true);
    const viewerSession = seen.sessions.find((s) => s.user === 'Test Person' && s.id !== '');
    assert.ok(viewerSession);
    const mine = S.parse((await call(h, op, 'GET', '/api/sessions')).body);
    assert.equal(mine.all, false);
    assert.equal(mine.sessions.length, 1);
    const adminOnes = seen.sessions.filter((s) => s.id).map((s) => s.id);
    assert.equal((await call(h, op, 'DELETE', `/api/sessions/${adminOnes[0]}`)).status, 404, 'cannot end someone else’s');
    const target = h.app.db.one<{ id: string }>('SELECT id FROM sessions WHERE user_id=?', viewer.id)?.id;
    assert.equal((await call(h, admin, 'DELETE', `/api/sessions/${target}`)).status, 200);
    assert.equal((await call(h, viewer, 'GET', '/api/session')).status, 401);
  });
  it('API keys: the secret is shown once and only its fingerprint is kept', async () => {
    const r = await call(h, admin, 'POST', '/api/admin/api-keys', { name: 'Backup job', scopes: ['files.read'] });
    assert.equal(r.status, 200);
    const made = z.object({ secret: z.string(), key: z.object({ id: z.string() }) }).parse(r.body);
    assert.match(made.secret, /^agk_/);
    const list = JSON.stringify((await call(h, admin, 'GET', '/api/admin/api-keys')).body);
    assert.ok(!list.includes(made.secret));
    assert.equal(
      h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM api_keys WHERE key_hash=?', made.secret)?.n,
      0,
      'the secret itself is not stored',
    );
    assert.equal((await call(h, admin, 'POST', '/api/admin/api-keys', { name: 'Bad', scopes: ['everything'] })).status, 400);
    assert.equal((await call(h, admin, 'DELETE', `/api/admin/api-keys/${made.key.id}`)).status, 200);
    const op = await person(h, space, 'Operator');
    assert.equal((await call(h, op, 'GET', '/api/admin/api-keys')).status, 403);
  });
  it('the export gate can shut out everyone but the Admin from even asking', async () => {
    const op = await person(h, space, 'Operator');
    const before = (await call(h, op, 'GET', '/api/features/151/export')).status;
    assert.equal(before, 202, 'by default an Operator may ask');
    assert.equal((await call(h, admin, 'PUT', '/api/admin/export-gate', { mode: 'admin_only' })).status, 200);
    assert.equal((await call(h, op, 'GET', '/api/features/151/export')).status, 403);
    assert.equal((await call(h, admin, 'PUT', '/api/admin/export-gate', { mode: 'roles' })).status, 200);
  });
  it('break-glass support access: asked for, limited in time, written down, and ended', async () => {
    const staff = await person(h, null, 'Support', 'Sam Support');
    const G = z.object({ grant: z.object({ id: z.string(), active: z.boolean() }) });
    assert.equal((await call(h, staff, 'GET', '/api/features/76', undefined, { 'x-space-id': space })).status, 403, 'no pass, no access');
    assert.equal(
      (await call(h, admin, 'POST', '/api/admin/support', { staffId: staff.id, reason: 'Help with an import', hours: 2 })).status,
      400,
      'consent is required',
    );
    const g = await call(h, admin, 'POST', '/api/admin/support', {
      staffId: staff.id,
      reason: 'Help with an import',
      hours: 99,
      consent: true,
    });
    assert.equal(g.status, 400, 'more than 24 hours is refused');
    const ok = G.parse(
      (await call(h, admin, 'POST', '/api/admin/support', { staffId: staff.id, reason: 'Help with an import', consent: true })).body,
    );
    const row = h.app.db.one<{ expires: number; created: string }>('SELECT expires,created FROM support_grants WHERE id=?', ok.grant.id);
    assert.ok(row && row.expires - Date.now() <= 3600_000 + 5000, 'the default is one hour');
    assert.equal((await call(h, staff, 'GET', '/api/people', undefined, { 'x-space-id': space })).status, 200);
    assert.ok(
      (h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action='support.access'", space)?.n ?? 0) >= 1,
      'every request is in the history',
    );
    assert.equal(
      (await call(h, staff, 'GET', '/api/people', undefined, { 'x-space-id': newSpace(h) })).status,
      403,
      'only the space that opened the pass',
    );
    const spaces = z
      .object({ spaces: z.array(z.object({ id: z.string() })) })
      .parse((await call(h, staff, 'GET', '/api/support/spaces')).body);
    assert.deepEqual(
      spaces.spaces.map((s) => s.id),
      [space],
    );
    assert.equal((await call(h, admin, 'DELETE', `/api/admin/support/${ok.grant.id}`)).status, 200);
    assert.equal((await call(h, staff, 'GET', '/api/people', undefined, { 'x-space-id': space })).status, 403);
  });
  it('privacy rules: who sees people who might be alive', async () => {
    const viewer = await person(h, space, 'Viewer');
    const made = z
      .object({ person: z.object({ id: z.string() }) })
      .parse((await call(h, admin, 'POST', '/api/people', { name: 'Maeve Walsh', born: '1960' })).body);
    const name = async (): Promise<string> =>
      z.object({ person: z.object({ name: z.string() }) }).parse((await call(h, viewer, 'GET', `/api/people/${made.person.id}`)).body)
        .person.name;
    assert.equal(await name(), 'Living person');
    assert.equal((await call(h, admin, 'PUT', '/api/admin/privacy', { hideFrom: ['Admin'] })).status, 400);
    assert.equal((await call(h, admin, 'PUT', '/api/admin/privacy', { hideFrom: [] })).status, 200);
    assert.equal(await name(), 'Maeve Walsh');
    assert.equal((await call(h, admin, 'PUT', '/api/admin/privacy', { hideFrom: ['Viewer'] })).status, 200);
    assert.equal(await name(), 'Living person');
    const who = z
      .object({ people: z.array(z.object({ name: z.string(), seesLiving: z.boolean(), areas: z.array(z.unknown()) })) })
      .parse((await call(h, admin, 'GET', '/api/admin/who-can-look')).body);
    assert.ok(who.people.length >= 3 && who.people.some((p) => !p.seesLiving));
  });
  it('credits by role: balance, limits, and a plain history', async () => {
    const op = await person(h, space, 'Operator');
    const C = z.object({
      balance: z.number(),
      available: z.number(),
      limits: z.array(z.object({ subject: z.string(), monthly: z.number() })),
      ledger: z.array(z.unknown()),
      canChange: z.boolean(),
    });
    const s = C.parse((await call(h, admin, 'GET', '/api/credits')).body);
    assert.equal(s.balance, 25);
    assert.equal(s.canChange, true);
    assert.equal((await call(h, admin, 'PUT', '/api/credits/limits', { subject: 'Operator', monthly: 5 })).status, 200);
    assert.equal(C.parse((await call(h, admin, 'GET', '/api/credits')).body).limits.find((l) => l.subject === 'Operator')?.monthly, 5);
    assert.equal((await call(h, admin, 'PUT', '/api/credits/limits', { subject: newId(), monthly: 5 })).status, 404);
    const opView = C.parse((await call(h, op, 'GET', '/api/credits')).body);
    assert.equal(opView.canChange, false);
    assert.notEqual((await call(h, op, 'PUT', '/api/credits/limits', { subject: 'Viewer', monthly: 99 })).status, 200);
    void now;
    void STRONG;
  });
});
