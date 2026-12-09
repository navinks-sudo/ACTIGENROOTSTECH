import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { createSpace, createUser } from '../src/accounts.ts';
import { audit, verifyChain } from '../src/audit.ts';
import { addCredits, balanceOf, hold, release, settle } from '../src/credits.ts';
import { code, verify } from '../src/totp.ts';
import { base32, newSecret } from '../src/totp.ts';
import { call, login, newSpace, person, rotate, STRONG, start, type Harness } from './harness.ts';

describe('two-step codes (RFC 6238)', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  it('matches the published test values', () => {
    for (const [t, want] of [
      [59, '287082'],
      [1111111109, '081804'],
      [1111111111, '050471'],
      [1234567890, '005924'],
      [2000000000, '279037'],
      [20000000000, '353130'],
    ] as const)
      assert.equal(code(secret, t * 1000), want, `t=${t}`);
  });
  it('accepts one step either side, refuses a code used before, refuses the rest', () => {
    const at = 1_700_000_000_000;
    const now = code(secret, at);
    const step = verify(secret, now, at);
    assert.notEqual(step, null);
    assert.equal(verify(secret, now, at, step ?? 0), null, 'the same code twice');
    assert.notEqual(verify(secret, code(secret, at - 30_000), at), null);
    assert.equal(verify(secret, code(secret, at - 120_000), at), null);
    assert.equal(verify(secret, '12345', at), null);
    assert.equal(newSecret().length >= 32, true);
  });
});

describe('two-step sign-in over HTTP', () => {
  let h: Harness;
  before(async () => {
    h = await start({ ACTIGEN_LOGIN_TRIES: '50' });
  });
  after(() => h.close());
  it('a required second step must be set up, then asked for every time, and a code cannot be reused', async () => {
    const space = createSpace(h.app, { name: 'S', accountType: 'enterprise' });
    await createUser(h.app, {
      email: 'secure@example.test',
      name: 'Secure Admin',
      spaceId: space,
      role: 'Admin',
      password: STRONG,
      mfaRequired: true,
    });
    h.app.db.run('UPDATE users SET must_change=0');
    const first = await login(h, 'secure@example.test', STRONG);
    assert.equal((first.body as { stage: string }).stage, 'mfa');
    const half = first.p;
    assert.ok(half);
    assert.equal((await call(h, half, 'GET', '/api/files')).status, 401, 'half signed in reaches nothing');
    const start1 = z.object({ secret: z.string(), uri: z.string() }).parse((await call(h, half, 'POST', '/api/auth/mfa/start')).body);
    assert.match(start1.uri, /^otpauth:\/\/totp\//);
    assert.equal((await call(h, half, 'POST', '/api/auth/mfa/confirm', { code: '000000' })).status, 401);
    const done = await call(h, half, 'POST', '/api/auth/mfa/confirm', { code: code(start1.secret, Date.now()) });
    assert.equal(done.status, 200);
    const recovery = z.object({ recovery: z.array(z.string()) }).parse(done.body).recovery;
    assert.equal(recovery.length, 8);
    const full = rotate(half, done);
    assert.equal((await call(h, full, 'GET', '/api/session')).status, 200);
    assert.equal((await call(h, half, 'GET', '/api/session')).status, 401, 'the half session was replaced');
    // The next sign-in asks for a code again.
    const second = await login(h, 'secure@example.test', STRONG);
    assert.equal((second.body as { stage: string }).stage, 'mfa');
    assert.ok(second.p);
    assert.equal((await call(h, second.p, 'POST', '/api/auth/mfa/start')).status, 400, 'the secret cannot be replaced');
    const used = code(start1.secret, Date.now());
    // The first code was already used at set-up; wait is not possible, so the same step is refused.
    assert.equal(
      (await call(h, second.p, 'POST', '/api/auth/mfa', { code: code(start1.secret, Date.now()) })).status,
      401,
      'a code from the same 30 seconds is refused',
    );
    const viaRecovery = await call(h, second.p, 'POST', '/api/auth/mfa', { code: recovery[0] ?? '' });
    assert.equal(viaRecovery.status, 200);
    const third = await login(h, 'secure@example.test', STRONG);
    assert.ok(third.p);
    assert.equal((await call(h, third.p, 'POST', '/api/auth/mfa', { code: recovery[0] ?? '' })).status, 401, 'a recovery code works once');
    void used;
  });
});

describe('browser safety headers and request checks', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('sends strict headers, sets a safe cookie, and refuses changes without the token or from another site', async () => {
    const space = newSpace(h);
    const p = await person(h, space, 'Admin');
    const r = await call(h, p, 'GET', '/api/session');
    const csp = r.headers.get('content-security-policy') ?? '';
    assert.match(csp, /default-src 'none'|default-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp), csp);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(r.headers.get('permissions-policy'));
    assert.ok(r.headers.get('cross-origin-opener-policy'));
    assert.match(r.headers.get('cache-control') ?? '', /no-store/);
    const bare = { ...p, csrf: '' };
    assert.equal((await call(h, bare, 'POST', '/api/people', { name: 'No Token' })).status, 403);
    assert.equal((await call(h, p, 'POST', '/api/people', { name: 'Other Site' }, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await call(h, p, 'POST', '/api/people', { name: 'Cross Site' }, { 'sec-fetch-site': 'cross-site' })).status, 403);
    assert.equal((await call(h, p, 'POST', '/api/people', { name: 'Fine Person' })).status, 200);
    const li = await call(h, null, 'POST', '/api/auth/login', { email: 'nobody@example.test', password: 'x' });
    assert.equal(li.status, 401);
  });
  it('the sign-in cookie is HttpOnly and strict, and a password change replaces every session', async () => {
    const space = createSpace(h.app, { name: 'C', accountType: 'enterprise' });
    await createUser(h.app, { email: 'rot@example.test', name: 'Rot Person', spaceId: space, role: 'Operator', password: STRONG });
    h.app.db.run("UPDATE users SET must_change=0 WHERE email='rot@example.test'");
    const a = await login(h, 'rot@example.test', STRONG);
    const b = await login(h, 'rot@example.test', STRONG);
    assert.ok(a.p && b.p);
    const change = await call(h, a.p, 'POST', '/api/auth/password', { current: STRONG, next: 'Copper-Kettle-9921-orbit' });
    assert.equal(change.status, 200);
    assert.equal((await call(h, b.p, 'GET', '/api/session')).status, 401, 'the other device was signed out');
    assert.equal((await call(h, a.p, 'GET', '/api/session')).status, 401, 'the old cookie no longer works');
    assert.equal((await call(h, rotate(a.p, change), 'GET', '/api/session')).status, 200);
    const sc =
      (await call(h, null, 'POST', '/api/auth/login', { email: 'rot@example.test', password: 'Copper-Kettle-9921-orbit' })).headers.get(
        'set-cookie',
      ) ?? '';
    assert.match(sc, /HttpOnly/);
    assert.match(sc, /SameSite=Strict/);
    assert.match(sc, /Path=\//);
  });
});

describe('credits and the audit chain', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('twenty parallel holds cannot take more than the balance, and each step happens once', async () => {
    const space = newSpace(h, 'enterprise', 0);
    addCredits(h.app.db, space, null, 10, 'start');
    assert.equal(addCredits(h.app.db, space, null, 10, 'start'), false, 'the same grant twice');
    const out = await Promise.all(Array.from({ length: 20 }, (_v, i) => Promise.resolve(hold(h.app.db, space, 'u', `job${i}`, 1, 0))));
    assert.equal(out.filter((x) => x === 'ok').length, 10);
    assert.equal(balanceOf(h.app.db, space).reserved, 10);
    assert.equal(settle(h.app.db, space, 'u', 'job0', 1), true);
    assert.equal(settle(h.app.db, space, 'u', 'job0', 1), false, 'not twice');
    assert.equal(release(h.app.db, space, 'u', 'job1'), true);
    assert.equal(release(h.app.db, space, 'u', 'job1'), false);
    assert.equal(release(h.app.db, space, 'u', 'job0'), false, 'a settled job cannot also be released');
    assert.equal(settle(h.app.db, space, 'u', 'job1', 1), false, 'a released job cannot also be settled');
    assert.deepEqual(balanceOf(h.app.db, space), { balance: 9, reserved: 8, available: 1 });
  });
  it('a changed or removed audit line is found', () => {
    const space = newSpace(h);
    for (let i = 0; i < 5; i++) audit(h.app.db, { space, actor: 'a', role: 'Admin', action: `step.${i}`, target: 't' });
    assert.equal(verifyChain(h.app.db, space), null);
    h.app.db.raw.exec('DROP TRIGGER audit_no_update');
    h.app.db.run("UPDATE audit SET target='tampered' WHERE space_id=? AND action='step.2'", space);
    assert.notEqual(verifyChain(h.app.db, space), null);
  });
});

describe('admins must use a second step when the setting is on', () => {
  it('an Admin and a Support person get only a half-open session until they set it up; a Viewer does not', async () => {
    const h = await start({ ACTIGEN_LOGIN_TRIES: '50', ACTIGEN_ADMIN_MFA: '1' });
    try {
      const space = createSpace(h.app, { name: 'S', accountType: 'enterprise' });
      for (const [email, role, sp] of [
        ['boss@example.test', 'Admin', space],
        ['staff@example.test', 'Support', null],
        ['looker@example.test', 'Viewer', space],
      ] as const)
        await createUser(h.app, { email, name: 'Test', spaceId: sp, role, password: STRONG });
      h.app.db.run('UPDATE users SET must_change=0');
      const admin = await login(h, 'boss@example.test', STRONG);
      assert.deepEqual(
        { stage: (admin.body as { stage: string }).stage, enrol: (admin.body as { mfaEnrol: boolean }).mfaEnrol },
        { stage: 'mfa', enrol: true },
      );
      assert.equal((await call(h, admin.p, 'GET', '/api/files')).status, 401, 'no data before the second step');
      assert.equal(((await login(h, 'staff@example.test', STRONG)).body as { stage: string }).stage, 'mfa');
      assert.equal(((await login(h, 'looker@example.test', STRONG)).body as { stage: string }).stage, 'full');
    } finally {
      await h.close();
    }
  });
  it('is off in a plain test run, so ordinary tests can sign in', async () => {
    const h = await start({ ACTIGEN_LOGIN_TRIES: '50' });
    try {
      assert.equal(h.app.cfg.adminMfa, false);
    } finally {
      await h.close();
    }
  });
});
