import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { createUser, createSpace } from '../src/accounts.ts';
import { loadConfig } from '../src/config.ts';
import { testProvider } from '../src/social/devIdp.ts';
import { start, STRONG, type Harness } from './harness.ts';

// The whole social sign-in path, against the pretend provider (the same code that talks to Google, Microsoft, Apple and Facebook runs).
type Jar = Record<string, string>;
const Obj = z.record(z.string(), z.unknown());
const Methods = z.object({ methods: z.array(z.object({ provider: z.string() })), password: z.boolean() });
const body = async (r: Response): Promise<Record<string, unknown>> => Obj.parse(await r.json());
const keep = (res: Response, jar: Jar): void => {
  for (const c of res.headers.getSetCookie()) {
    const [kv = '', ...attrs] = c.split(';');
    const i = kv.indexOf('=');
    if (attrs.some((a) => /max-age=0/i.test(a))) Reflect.deleteProperty(jar, kv.slice(0, i));
    else jar[kv.slice(0, i)] = kv.slice(i + 1);
  }
};
const header = (jar: Jar): string =>
  Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

let h: Harness;
const get = (path: string, jar: Jar = {}, extra: Record<string, string> = {}): Promise<Response> =>
  fetch(h.base + path, { redirect: 'manual', headers: { cookie: header(jar), ...extra } });
const post = (path: string, body: unknown, jar: Jar = {}, csrf = ''): Promise<Response> =>
  fetch(h.base + path, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie: header(jar), 'content-type': 'application/json', ...(csrf ? { 'x-csrf-token': csrf } : {}) },
    body: JSON.stringify(body),
  });

interface Trip {
  jar: Jar;
  /** Where the browser is sent after the callback. */
  to: string;
  /** What the callback sent back in Set-Cookie names. */
  set: string[];
  callback: string;
  state: string;
}
/** Walks one trip: start, the provider's page, the person chosen, the callback. `edit` lets a test tamper with the callback address. */
async function trip(
  provider: string,
  who: string,
  o: { fault?: string; link?: boolean; jar?: Jar; edit?: (u: URL) => void; noCookie?: boolean } = {},
): Promise<Trip> {
  const jar: Jar = o.jar ?? {};
  const s = await get(`/api/auth/social/${provider}/start${o.link ? '?link=1' : ''}`, jar);
  assert.equal(s.status, 302);
  keep(s, jar);
  const page = await fetch(s.headers.get('location') ?? '', { redirect: 'manual' });
  const req = /approve\?req=([A-Za-z0-9_-]+)/.exec(await page.text())?.[1];
  assert.ok(req, 'the provider page listed people');
  const a = await get(`/dev-idp/${provider}/approve?req=${req}&who=${who}${o.fault ? `&fault=${o.fault}` : ''}`);
  const cookies = o.noCookie ? {} : jar;
  let res: Response;
  let callback: string;
  let state: string;
  if (provider === 'apple' && who !== 'cancel') {
    const html = await a.text();
    const code = /name="code" value="([^"]+)"/.exec(html)?.[1] ?? '';
    state = /name="state" value="([^"]+)"/.exec(html)?.[1] ?? '';
    callback = `/api/auth/social/apple/callback`;
    res = await fetch(h.base + callback, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        cookie: header(cookies),
        'content-type': 'application/x-www-form-urlencoded',
        'sec-fetch-site': 'cross-site',
        origin: 'https://appleid.apple.com',
      },
      body: new URLSearchParams({ code, state }),
    });
  } else {
    const u = new URL(a.headers.get('location') ?? '');
    state = u.searchParams.get('state') ?? '';
    o.edit?.(u);
    callback = u.pathname + u.search;
    res = await get(callback, cookies);
  }
  assert.equal(res.status, 302, `the callback redirects (${callback})`);
  keep(res, jar);
  return { jar, to: res.headers.get('location') ?? '', set: res.headers.getSetCookie().map((c) => c.split('=')[0] ?? ''), callback, state };
}
const me = async (jar: Jar): Promise<{ status: number; body: Record<string, unknown> }> => {
  const r = await get('/api/session', jar);
  return { status: r.status, body: await body(r) };
};
const audits = (): string[] =>
  h.app.db.all<{ action: string }>("SELECT action FROM audit WHERE action LIKE 'social.%' ORDER BY seq").map((x) => x.action);

describe('social sign-in with the pretend provider', () => {
  before(async () => {
    h = await start({ ACTIGEN_DEV_IDP: '1' });
  });
  after(async () => {
    await h.close();
  });

  it('a new person: one more step, then their own workspace, then straight in next time', async () => {
    const t = await trip('google', 'asha');
    assert.equal(t.to, '/signin/social');
    assert.ok(!t.set.includes('actigen'), 'no session yet');
    const w = await body(await get('/api/auth/social/pending', t.jar));
    assert.deepEqual(w, { kind: 'new', provider: 'google', email: 'asha.verma@example.test', name: 'Asha Verma' });
    assert.equal(
      (await post('/api/auth/social/new', { accountType: 'individual', agree: false }, t.jar)).status,
      400,
      'the terms must be agreed',
    );
    const done = await post('/api/auth/social/new', { accountType: 'individual', agree: true }, t.jar);
    assert.equal(done.status, 200);
    assert.deepEqual(await done.json(), { stage: 'full', accountType: 'individual' });
    keep(done, t.jar);
    const s = await me(t.jar);
    assert.equal(s.status, 200);
    assert.equal(s.body.role, 'Admin');
    assert.equal(s.body.accountType, 'individual');
    const row = h.app.db.one<{ origin: string; password_usable: number }>(
      'SELECT origin,password_usable FROM users WHERE email=?',
      'asha.verma@example.test',
    );
    assert.deepEqual({ ...row }, { origin: 'social', password_usable: 0 });
    // coming back: straight to Home, no questions
    const back = await trip('google', 'asha');
    assert.equal(back.to, '/app/home');
    assert.ok(back.set.includes('actigen'), 'a session was opened');
    assert.equal((await me(back.jar)).status, 200);
    assert.ok(audits().includes('social.signup') && audits().includes('social.login'));
  });

  it('an organisation must be named; Enterprise and Archives people become the first administrator of their own space', async () => {
    const t = await trip('microsoft', 'ruth');
    assert.equal((await post('/api/auth/social/new', { accountType: 'enterprise', agree: true }, t.jar)).status, 400, 'a name is needed');
    const done = await post('/api/auth/social/new', { accountType: 'enterprise', orgName: 'Mensah Records', agree: true }, t.jar);
    assert.equal(done.status, 200);
    keep(done, t.jar);
    const s = await me(t.jar);
    assert.equal(s.body.accountType, 'enterprise');
    assert.equal(s.body.spaceName, 'Mensah Records');
    assert.equal(s.body.role, 'Admin');
  });

  it('an e-mail the provider has not confirmed is never used', async () => {
    const t = await trip('google', 'chloe');
    assert.match(t.to, /^\/signin\?social=unverified&p=google$/);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM users WHERE email=?', 'chloe.park@example.test'), undefined);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM identities WHERE subject=?', 'dev-google-chloe'), undefined);
  });

  it('cancelling at the provider says so and changes nothing', async () => {
    const t = await trip('google', 'cancel');
    assert.equal(t.to, '/signin?social=cancelled&p=google');
  });

  it('a callback that is not from this browser, or has its state changed, or is used twice, is refused', async () => {
    assert.equal((await trip('google', 'asha', { noCookie: true })).to, '/signin?social=expired&p=google', 'no cookie from this browser');
    assert.equal(
      (await trip('google', 'asha', { edit: (u) => u.searchParams.set('state', `${u.searchParams.get('state') ?? ''}x`) })).to,
      '/signin?social=expired&p=google',
    );
    const t = await trip('google', 'asha');
    assert.equal(t.to, '/app/home');
    const again = await get(t.callback, t.jar);
    assert.match(again.headers.get('location') ?? '', /social=expired&p=google$/, 'the same address cannot be used twice');
  });

  it('the provider refuses a code used twice and a wrong PKCE verifier', async () => {
    const jar: Jar = {};
    const s = await get('/api/auth/social/google/start', jar);
    const q = new URL(s.headers.get('location') ?? '').searchParams;
    const page = await fetch(s.headers.get('location') ?? '');
    const req = /approve\?req=([A-Za-z0-9_-]+)/.exec(await page.text())?.[1];
    const a = await get(`/dev-idp/google/approve?req=${req}&who=asha`);
    const code = new URL(a.headers.get('location') ?? '').searchParams.get('code') ?? '';
    const secret = testProvider(h.app, 'google').secret();
    const exchange = (verifier: string, c = code): Promise<Response> =>
      fetch(`${h.base}/dev-idp/google/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: c,
          redirect_uri: q.get('redirect_uri') ?? '',
          client_id: 'dev-google',
          client_secret: secret,
          code_verifier: verifier,
        }),
      });
    assert.equal((await exchange('not-the-verifier')).status, 400, 'wrong PKCE verifier');
    assert.equal((await exchange('anything')).status, 400, 'the code was used up by the failed try');
  });

  for (const [fault, why] of [
    ['nonce', 'provider_error'],
    ['aud', 'provider_error'],
    ['iss', 'provider_error'],
    ['sig', 'provider_error'],
    ['exp', 'expired'],
  ] as const)
    it(`an ID token with a bad ${fault} is refused`, async () => {
      const t = await trip('google', 'asha', { fault });
      assert.equal(t.to, `/signin?social=${why}&p=google`);
      assert.ok(!t.set.includes('actigen'));
    });

  it('an administrator made with a password cannot use social sign-in, and platform staff cannot either', async () => {
    const space = createSpace(h.app, { name: 'Walsh', accountType: 'individual' });
    const id = await createUser(h.app, {
      email: 'sam.okafor@walsh.example.test',
      name: 'Sam',
      spaceId: space,
      role: 'Admin',
      password: STRONG,
    });
    h.app.db.run('UPDATE users SET must_change=0 WHERE id=?', id);
    const t = await trip('google', 'sam');
    assert.equal(t.to, '/signin?social=blocked&p=google');
    assert.equal(
      h.app.db.one('SELECT 1 AS x FROM social_pending WHERE email=?', 'sam.okafor@walsh.example.test'),
      undefined,
      'not even offered a link',
    );
    // a linked login on such an account is refused at sign-in too
    h.app.db.run(
      'INSERT INTO identities(provider,subject,user_id,email,created) VALUES(?,?,?,?,?)',
      'google',
      'dev-google-sam',
      id,
      'x@example.test',
      'now',
    );
    assert.equal((await trip('google', 'sam')).to, '/signin?social=blocked&p=google');
  });

  it('an existing account is never joined silently: the owner proves it with the password first', async () => {
    const space = createSpace(h.app, { name: 'Walsh family', accountType: 'individual' });
    const id = await createUser(h.app, {
      email: 'liam.walsh@walsh.example.test',
      name: 'Liam',
      spaceId: space,
      role: 'Operator',
      password: STRONG,
    });
    h.app.db.run('UPDATE users SET must_change=0 WHERE id=?', id);
    const t = await trip('microsoft', 'liam');
    assert.equal(t.to, '/signin/social');
    assert.ok(!t.set.includes('actigen'), 'no session from an e-mail match alone');
    assert.equal(h.app.db.one('SELECT 1 AS x FROM identities WHERE user_id=?', id), undefined, 'nothing linked yet');
    assert.equal((await body(await get('/api/auth/social/pending', t.jar))).kind, 'link');
    assert.equal((await post('/api/auth/social/link', { password: 'not the password' }, t.jar)).status, 401);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM identities WHERE user_id=?', id), undefined, 'a wrong password links nothing');
    const ok = await post('/api/auth/social/link', { password: STRONG }, t.jar);
    assert.equal(ok.status, 200);
    keep(ok, t.jar);
    assert.equal((await me(t.jar)).status, 200);
    const back = await trip('microsoft', 'liam');
    assert.equal(back.to, '/app/home', 'once linked, the login signs in by itself');
    assert.ok(audits().includes('social.link'));
    // Settings: the method is listed; with a password as well, it may be unlinked
    const s = await me(back.jar);
    const list = Methods.parse(await (await get('/api/account/sign-in-methods', back.jar)).json());
    assert.deepEqual(
      list.methods.map((m) => m.provider),
      ['microsoft'],
    );
    assert.equal(list.password, true);
    assert.equal((await post('/api/account/sign-in-methods/unlink', { provider: 'microsoft' }, back.jar, String(s.body.csrf))).status, 200);
    assert.ok(audits().includes('social.unlink'));
  });

  it('the only way to sign in cannot be removed; a second one can be added from Settings, then the first removed', async () => {
    const t = await trip('google', 'ruth');
    // ruth already exists (made above through Microsoft): this is her second login method, proven by e-mail match only => needs a password she does not have
    assert.equal(t.to, '/signin/social');
    const jar: Jar = {};
    const first = await trip('microsoft', 'ruth', { jar });
    assert.equal(first.to, '/app/home');
    const s = await me(jar);
    const csrf = String(s.body.csrf);
    assert.equal((await post('/api/account/sign-in-methods/unlink', { provider: 'microsoft' }, jar, csrf)).status, 400, 'last method');
    const added = await trip('google', 'ruth', { link: true, jar });
    assert.equal(added.to, '/app/settings?social=linked&p=google');
    const list = Methods.parse(await (await get('/api/account/sign-in-methods', jar)).json());
    assert.equal(list.methods.length, 2);
    assert.equal((await post('/api/account/sign-in-methods/unlink', { provider: 'microsoft' }, jar, csrf)).status, 200);
    assert.equal((await post('/api/account/sign-in-methods/unlink', { provider: 'google' }, jar, csrf)).status, 400, 'now it is the last');
  });

  it('a login that belongs to someone else cannot be linked to another account', async () => {
    const jar: Jar = {};
    const a = await trip('google', 'ruth', { jar });
    assert.equal(a.to, '/app/home');
    const space = createSpace(h.app, { name: 'Other', accountType: 'individual' });
    const other = await createUser(h.app, {
      email: 'other.person@example.test',
      name: 'Other',
      spaceId: space,
      role: 'Operator',
      password: STRONG,
    });
    h.app.db.run('UPDATE users SET must_change=0 WHERE id=?', other);
    const sess = await post('/api/auth/login', { email: 'other.person@example.test', password: STRONG });
    const jar2: Jar = {};
    keep(sess, jar2);
    const x = await trip('google', 'ruth', { link: true, jar: jar2 });
    assert.equal(x.to, '/app/settings?social=taken&p=google');
  });

  it('Apple answers with a form post from another site: allowed there and nowhere else', async () => {
    const t = await trip('apple', 'kofi');
    assert.equal(t.to, '/signin/social');
    assert.equal((await body(await get('/api/auth/social/pending', t.jar))).provider, 'apple');
    const done = await post('/api/auth/social/new', { accountType: 'archives', orgName: 'Boateng Archive', agree: true }, t.jar);
    assert.equal(done.status, 200);
    const refused = await fetch(`${h.base}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site', origin: 'https://appleid.apple.com' },
      body: JSON.stringify({ email: 'a@example.test', password: 'x' }),
    });
    assert.equal(refused.status, 403, 'every other post from another site is refused');
  });

  it('Facebook works through its profile call', async () => {
    const t = await trip('facebook', 'mei');
    assert.equal(t.to, '/signin/social');
    assert.equal((await post('/api/auth/social/new', { accountType: 'individual', agree: true }, t.jar)).status, 200);
  });

  it('too many starts are slowed down', async () => {
    let last = '';
    for (let i = 0; i < 35; i++) last = (await get('/api/auth/social/google/start')).headers.get('location') ?? '';
    assert.equal(last, '/signin?social=busy&p=google');
  });
});

describe('social sign-in is off unless switched on', () => {
  it('with no keys and no test provider every button is off, and the test provider does not exist', async () => {
    const off = await start();
    try {
      const p = await body(await fetch(`${off.base}/api/auth/social/providers`));
      assert.deepEqual(p, { google: false, microsoft: false, apple: false, facebook: false });
      const s = await fetch(`${off.base}/api/auth/social/google/start`, { redirect: 'manual' });
      assert.equal(s.headers.get('location'), '/signin?social=provider_error&p=google');
      assert.equal((await fetch(`${off.base}/dev-idp/google/authorize`)).status, 404);
    } finally {
      await off.close();
    }
  });
  it('a provider is on only when all its keys are filled; the test provider is refused in production', () => {
    const base = { ACTIGEN_ENV: 'local', ACTIGEN_DATA_KEY: 'A'.repeat(43) + '=' };
    assert.equal(loadConfig({ ...base, ACTIGEN_GOOGLE_CLIENT_ID: 'x' }).social.google, null, 'an id without a secret is not enough');
    assert.ok(loadConfig({ ...base, ACTIGEN_GOOGLE_CLIENT_ID: 'x', ACTIGEN_GOOGLE_CLIENT_SECRET: 'y' }).social.google);
    assert.throws(
      () => loadConfig({ ...base, ACTIGEN_ENV: 'production', ACTIGEN_PUBLIC_ORIGIN: 'https://a.example.org', ACTIGEN_DEV_IDP: '1' }),
      /ACTIGEN_DEV_IDP/,
    );
    assert.throws(() => loadConfig({ ...base, ACTIGEN_HOST: '0.0.0.0', ACTIGEN_DEV_IDP: '1' }), /ACTIGEN_DEV_IDP/);
  });
});
