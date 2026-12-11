// Single sign-on for an organisation, against the tiny OpenID Connect provider in testIdp.ts.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createUser } from '../src/accounts.ts';
import { call, newSpace, person, start, STRONG, type Harness, type Person } from './harness.ts';
import { startTestIdp, type TestIdp } from './testIdp.ts';

/** Runs the whole trip: start, the provider's page, back to us. Returns where the browser ends and the session cookie, if any. */
async function trip(h: Harness, email: string): Promise<{ status: number; to: string; cookie: string }> {
  const s = await call(h, null, 'POST', '/api/auth/sso/start', { email });
  if (s.status !== 200) return { status: s.status, to: '', cookie: '' };
  const binder = (s.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const out = await fetch((s.body as { url: string }).url, { redirect: 'manual' });
  const back = await fetch(out.headers.get('location') ?? '', { redirect: 'manual', headers: { cookie: binder } });
  const cookie = (back.headers.getSetCookie().find((c) => c.startsWith('actigen=')) ?? '').split(';')[0] ?? '';
  return { status: back.status, to: back.headers.get('location') ?? '', cookie };
}

describe('single sign-on (OpenID Connect)', () => {
  let h: Harness;
  let idp: TestIdp;
  let admin: Person;
  let space: string;
  before(async () => {
    h = await start();
    idp = await startTestIdp();
    space = newSpace(h, 'enterprise');
    admin = await person(h, space, 'Admin');
    await createUser(h.app, { email: 'kim@acme.test', name: 'Kim Lee', spaceId: space, role: 'Viewer', password: STRONG });
  });
  after(async () => {
    await h.close();
    await idp.close();
  });

  it('an Admin saves the setup; the secret is sealed and never sent back', async () => {
    const r = await call(h, admin, 'PUT', '/api/admin/sso', {
      issuer: idp.base,
      clientId: idp.clientId,
      clientSecret: idp.clientSecret,
      domain: 'acme.test',
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const g = await call(h, admin, 'GET', '/api/admin/sso');
    assert.ok(!JSON.stringify(g.body).includes(idp.clientSecret));
    assert.equal((g.body as { config: { secretSaved: boolean } }).config.secretSaved, true);
    assert.notEqual(h.app.db.one<{ s: string }>('SELECT client_secret AS s FROM sso_configs')?.s, idp.clientSecret);
    const viewer = await person(h, space, 'Viewer');
    assert.equal((await call(h, viewer, 'GET', '/api/admin/sso')).status, 403);
    const otherAdmin = await person(h, newSpace(h, 'enterprise'), 'Admin');
    const taken = await call(h, otherAdmin, 'PUT', '/api/admin/sso', {
      issuer: idp.base,
      clientId: 'x',
      clientSecret: 'y',
      domain: 'acme.test',
    });
    assert.equal(taken.status, 409);
    assert.equal(
      (await call(h, admin, 'PUT', '/api/admin/sso', { issuer: 'http://idp.example.org', clientId: 'x', domain: 'acme.test' })).status,
      400,
    );
  });

  it('a person of the space signs in: code + PKCE, ID token checked, session opened', async () => {
    idp.next = { sub: 'kim-1', email: 'kim@acme.test' };
    const t = await trip(h, 'kim@acme.test');
    assert.equal(t.status, 302);
    assert.equal(t.to, '/app/home');
    const me = await call(h, { id: '', email: '', cookie: t.cookie, csrf: '' }, 'GET', '/api/session');
    assert.equal((me.body as { email: string }).email, 'kim@acme.test');
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='sso.login'"));
  });

  it('refuses a wrong audience, nonce, issuer, signature or an expired token', async () => {
    for (const fault of ['aud', 'nonce', 'iss', 'sig', 'exp'] as const) {
      idp.next = { sub: 'kim-1', email: 'kim@acme.test', fault };
      const t = await trip(h, 'kim@acme.test');
      assert.equal(t.to, '/signin?sso=failed', fault);
      assert.equal(t.cookie, '', fault);
    }
  });

  it('refuses people the Admin has not let in, addresses outside the domain, and an address with no setup', async () => {
    idp.next = { sub: 'stranger', email: 'stranger@acme.test' };
    assert.equal((await trip(h, 'stranger@acme.test')).to, '/signin?sso=no_account');
    idp.next = { sub: 'outside', email: 'kim@elsewhere.test' };
    assert.equal((await trip(h, 'kim@acme.test')).to, '/signin?sso=wrong_domain');
    assert.equal((await trip(h, 'kim@nowhere.test')).status, 404);
  });

  it('a trip back without the cookie of the browser that started it, or used twice, is refused', async () => {
    idp.next = { sub: 'kim-1', email: 'kim@acme.test' };
    const s = await call(h, null, 'POST', '/api/auth/sso/start', { email: 'kim@acme.test' });
    const out = await fetch((s.body as { url: string }).url, { redirect: 'manual' });
    const back = out.headers.get('location') ?? '';
    const stolen = await fetch(back, { redirect: 'manual' });
    assert.equal(stolen.headers.get('location'), '/signin?sso=expired');
    const binder = (s.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const again = await fetch(back, { redirect: 'manual', headers: { cookie: binder } });
    assert.equal(again.headers.get('location'), '/signin?sso=expired');
  });

  it('removing the setup ends single sign-on for the space', async () => {
    assert.equal((await call(h, admin, 'DELETE', '/api/admin/sso')).status, 200);
    assert.equal((await trip(h, 'kim@acme.test')).status, 404);
  });
});
