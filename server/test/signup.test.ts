// Sign-up with e-mail confirmation, forgot/reset password, sessions, change of e-mail and deleting an account, through the local mailbox.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { purgeAccounts } from '../src/routes/account.ts';
import { call, login, newSpace, person, start, STRONG, type Harness, type Person } from './harness.ts';

let clock = Date.now();
const signup = (email: string, extra: Record<string, unknown> = {}) => ({
  name: 'Ada Byrne',
  email,
  password: STRONG,
  accountType: 'individual',
  terms: true,
  termsVersion: '2026-12',
  news: true,
  ...extra,
});
const mails = (h: Harness, to: string) =>
  h.app.db.all<{ subject: string; text: string }>('SELECT subject,text FROM mail_outbox WHERE recipient=? ORDER BY id', to);
const linkIn = (h: Harness, to: string, kind: string): string => {
  const m = mails(h, to)
    .map((x) => new RegExp(`/${kind}/([A-Za-z0-9_-]{40,})`).exec(x.text)?.[1])
    .filter((x) => x !== undefined);
  const t = m.at(-1);
  assert.ok(t, `no ${kind} link for ${to}`);
  return t;
};
const cookieOf = (r: { headers: Headers }): string => (r.headers.get('set-cookie') ?? '').split(';')[0] ?? '';

describe('sign-up with e-mail confirmation', () => {
  let h: Harness;
  before(async () => {
    h = await start({}, { clock: () => clock });
  });
  after(() => h.close());

  it('makes an unconfirmed account and mails a link; sign-in waits for the link', async () => {
    const r = await call(h, null, 'POST', '/api/auth/signup', signup('ada@example.test'));
    assert.deepEqual(r.body, { ok: true });
    const u = h.app.db.one<{ email_verified: number; space_id: string | null }>(
      'SELECT email_verified,space_id FROM users WHERE email=?',
      'ada@example.test',
    );
    assert.deepEqual({ ...u }, { email_verified: 0, space_id: null });
    assert.match(mails(h, 'ada@example.test')[0]?.subject ?? '', /Confirm your e-mail/);
    const l = await login(h, 'ada@example.test', STRONG);
    assert.equal(l.status, 403);
    assert.equal((l.body as { code: string }).code, 'unverified');
    // a wrong password says nothing about the account
    assert.equal((await login(h, 'ada@example.test', 'Wrong-password-12345')).status, 401);
  });

  it('the link confirms, opens the workspace, records the terms and signs in; it works once', async () => {
    const t = linkIn(h, 'ada@example.test', 'verify');
    const r = await call(h, null, 'POST', '/api/auth/verify', { token: t });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { stage: 'full' });
    const me = await call(h, { id: '', email: '', cookie: cookieOf(r), csrf: '' }, 'GET', '/api/session');
    assert.equal((me.body as { accountType: string }).accountType, 'individual');
    const u = h.app.db.one<{ email_verified: number; terms_version: string; news_opt_in: number }>(
      'SELECT email_verified,terms_version,news_opt_in FROM users WHERE email=?',
      'ada@example.test',
    );
    assert.deepEqual({ ...u }, { email_verified: 1, terms_version: '2026-12', news_opt_in: 1 });
    assert.equal((await call(h, null, 'POST', '/api/auth/verify', { token: t })).status, 400);
    assert.equal((await login(h, 'ada@example.test', STRONG)).status, 200);
  });

  it('gives the same answer for a taken address, and mails its owner instead', async () => {
    const before = h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM users')?.n;
    const r = await call(h, null, 'POST', '/api/auth/signup', signup('ada@example.test', { name: 'Someone Else' }));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { ok: true });
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM users')?.n, before);
    assert.match(mails(h, 'ada@example.test').at(-1)?.subject ?? '', /Someone tried/);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup/resend', { email: 'nobody@example.test' })).status, 200);
  });

  it('a link ends after 24 hours; resend sends a fresh one and is rate-limited', async () => {
    await call(h, null, 'POST', '/api/auth/signup', signup('bo@example.test'));
    const old = linkIn(h, 'bo@example.test', 'verify');
    clock += 25 * 3600_000;
    assert.equal((await call(h, null, 'POST', '/api/auth/verify', { token: old })).status, 400);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup/resend', { email: 'bo@example.test' })).status, 200);
    const fresh = linkIn(h, 'bo@example.test', 'verify');
    assert.notEqual(fresh, old);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup/resend', { email: 'bo@example.test' })).status, 200);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup/resend', { email: 'bo@example.test' })).status, 200);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup/resend', { email: 'bo@example.test' })).status, 429);
    assert.equal((await call(h, null, 'POST', '/api/auth/verify', { token: fresh })).status, 200);
  });

  it('past three sign-ups a day for one address, nothing more is sent but the answer stays the same', async () => {
    for (let n = 0; n < 4; n++) assert.equal((await call(h, null, 'POST', '/api/auth/signup', signup('cy@example.test'))).status, 200);
    assert.equal(mails(h, 'cy@example.test').length, 3);
  });

  it('refuses a weak password, missing terms and an organisation without a name', async () => {
    assert.equal((await call(h, null, 'POST', '/api/auth/signup', signup('d@example.test', { password: 'short' }))).status, 400);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup', signup('d@example.test', { terms: false }))).status, 400);
    assert.equal((await call(h, null, 'POST', '/api/auth/signup', signup('d@example.test', { accountType: 'enterprise' }))).status, 400);
  });

  it('a sign-up never confirmed is removed after 7 days', async () => {
    await call(h, null, 'POST', '/api/auth/signup', signup('gone@example.test'));
    // the row's created time is real time; move the clock past it
    clock = Date.now() + 8 * 86_400_000;
    purgeAccounts(h.app);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM users WHERE email=?', 'gone@example.test'), undefined);
    clock = Date.now();
  });
});

describe('forgot password, sessions, e-mail change, deleting an account', () => {
  let h: Harness;
  let space: string;
  let p: Person;
  before(async () => {
    clock = Date.now();
    h = await start({}, { clock: () => clock });
    space = newSpace(h, 'individual');
    p = await person(h, space, 'Admin', 'Rhea Fenwick');
  });
  after(() => h.close());

  it('forgot sends a one-hour, one-use link to /reset/; reset ends every session and mails a notice', async () => {
    const other = await login(h, p.email, STRONG);
    assert.ok(other.p);
    assert.equal((await call(h, null, 'POST', '/api/auth/forgot', { email: p.email })).status, 200);
    assert.equal((await call(h, null, 'POST', '/api/auth/forgot', { email: 'unknown@example.test' })).status, 200);
    const t = linkIn(h, p.email, 'reset');
    const next = 'Copper-Meadow-9921-harvest';
    assert.equal((await call(h, null, 'POST', '/api/auth/reset', { token: t, next })).status, 200);
    assert.equal((await call(h, null, 'POST', '/api/auth/reset', { token: t, next: 'Another-Field-5521-river' })).status, 400);
    assert.equal((await call(h, other.p, 'GET', '/api/session')).status, 401);
    assert.match(mails(h, p.email).at(-1)?.subject ?? '', /password was changed/);
    await call(h, null, 'POST', '/api/auth/forgot', { email: p.email });
    const late = linkIn(h, p.email, 'reset');
    clock += 2 * 3600_000;
    assert.equal((await call(h, null, 'POST', '/api/auth/reset', { token: late, next: 'Another-Field-5521-river' })).status, 400);
    clock = Date.now();
    const l = await login(h, p.email, next);
    assert.ok(l.p);
    p = l.p;
  });

  it('lists my sessions, ends one, and ends all the others', async () => {
    const a = await login(h, p.email, 'Copper-Meadow-9921-harvest');
    const b = await login(h, p.email, 'Copper-Meadow-9921-harvest');
    assert.ok(a.p && b.p);
    const list = (await call(h, p, 'GET', '/api/account/sessions')).body as { sessions: { id: string; current: boolean }[] };
    assert.equal(list.sessions.length, 3);
    assert.equal(list.sessions.filter((s) => s.current).length, 1);
    const notMe = list.sessions.find((s) => !s.current);
    assert.ok(notMe);
    assert.equal((await call(h, p, 'DELETE', `/api/account/sessions/${notMe.id}`)).status, 200);
    assert.deepEqual((await call(h, p, 'POST', '/api/account/sessions/end-others')).body, { ended: 1 });
    assert.equal((await call(h, a.p, 'GET', '/api/session')).status, 401);
    assert.equal((await call(h, b.p, 'GET', '/api/session')).status, 401);
    assert.equal((await call(h, p, 'GET', '/api/session')).status, 200);
  });

  it('changes the e-mail only after the new address confirms, and tells the old one', async () => {
    const pw = 'Copper-Meadow-9921-harvest';
    assert.equal(
      (await call(h, p, 'POST', '/api/account/email', { email: 'new@example.test', password: 'wrong-wrong-wrong' })).status,
      401,
    );
    assert.equal((await call(h, p, 'POST', '/api/account/email', { email: 'new@example.test', password: pw })).status, 200);
    assert.equal(h.app.db.one<{ email: string }>('SELECT email FROM users WHERE id=?', p.id)?.email, p.email);
    const t = linkIn(h, 'new@example.test', 'email');
    assert.equal((await call(h, null, 'POST', '/api/account/email/confirm', { token: t })).status, 200);
    assert.equal((await call(h, null, 'POST', '/api/account/email/confirm', { token: t })).status, 400);
    assert.equal(h.app.db.one<{ email: string }>('SELECT email FROM users WHERE id=?', p.id)?.email, 'new@example.test');
    assert.match(mails(h, p.email).at(-1)?.subject ?? '', /e-mail address was changed/);
    const l = await login(h, 'new@example.test', pw);
    assert.ok(l.p);
    p = l.p;
  });

  it('delete: re-checks the password, waits 7 days, and signing in before then keeps the account', async () => {
    const pw = 'Copper-Meadow-9921-harvest';
    assert.equal((await call(h, p, 'POST', '/api/account/delete', {})).status, 400);
    assert.equal((await call(h, p, 'POST', '/api/account/delete', { password: 'wrong-wrong-wrong' })).status, 401);
    const r = await call(h, p, 'POST', '/api/account/delete', { password: pw });
    assert.equal(r.status, 200);
    assert.equal((await call(h, p, 'GET', '/api/session')).status, 401);
    clock += 3 * 86_400_000;
    const back = await login(h, 'new@example.test', pw);
    assert.ok(back.p);
    assert.equal(h.app.db.one<{ d: number | null }>('SELECT delete_after AS d FROM users WHERE id=?', p.id)?.d, null);
    p = back.p;
    // asked again and left alone: after 7 days the sign-in details are gone
    assert.equal((await call(h, p, 'POST', '/api/account/delete', { password: pw })).status, 200);
    clock += 6 * 86_400_000;
    assert.equal(purgeAccounts(h.app), 0);
    clock += 2 * 86_400_000;
    assert.equal(purgeAccounts(h.app), 1);
    const u = h.app.db.one<{ email: string; status: string }>('SELECT email,status FROM users WHERE id=?', p.id);
    assert.deepEqual({ ...u }, { email: `deleted-${p.id}@deleted.invalid`, status: 'disabled' });
    assert.equal((await login(h, 'new@example.test', pw)).status, 401);
    assert.equal(h.app.db.one<{ status: string }>('SELECT status FROM spaces WHERE id=?', space)?.status, 'deleted');
    clock = Date.now();
  });

  it('the only Admin of a workspace with other people must hand over first', async () => {
    const team = newSpace(h, 'enterprise');
    const boss = await person(h, team, 'Admin');
    await person(h, team, 'Viewer');
    const r = await call(h, boss, 'POST', '/api/account/delete', { password: STRONG });
    assert.equal(r.status, 409);
    assert.equal((r.body as { code: string }).code, 'hand_over');
  });
});
