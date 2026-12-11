import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createSpace, createUser } from '../src/accounts.ts';
import { call, start, STRONG, type Harness } from './harness.ts';

describe('sign-in', () => {
  let h: Harness;
  let email: string;
  before(async () => {
    h = await start({ ACTIGEN_LOGIN_TRIES: '5' });
    const space = createSpace(h.app, { name: 'S', accountType: 'enterprise' });
    email = 'maeve@example.test';
    await createUser(h.app, { email, name: 'Maeve Walsh', spaceId: space, role: 'Admin', password: STRONG });
    h.app.db.run('UPDATE users SET must_change=0 WHERE email=?', email);
  });
  after(() => h.close());

  it('signs in with the right password and sets a safe cookie', async () => {
    const r = await call(h, null, 'POST', '/api/auth/login', { email, password: STRONG });
    assert.equal(r.status, 200);
    const cookie = r.headers.get('set-cookie') ?? '';
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
  });
  it('says the same thing for a wrong password and an unknown e-mail', async () => {
    const a = await call(h, null, 'POST', '/api/auth/login', { email, password: 'wrong-wrong-wrong' });
    const b = await call(h, null, 'POST', '/api/auth/login', { email: 'nobody@example.test', password: 'wrong-wrong-wrong' });
    assert.equal(a.status, 401);
    assert.deepEqual(a.body, b.body);
  });
  it('names the field that was not accepted, so the form marks that box', async () => {
    const r = await call(h, null, 'POST', '/api/auth/login', { email: '', password: 'something-long' });
    assert.equal(r.status, 400);
    assert.deepEqual([JSON.stringify(r.body).includes('"field":"email"'), JSON.stringify(r.body).includes('(email)')], [true, true]);
  });
  it('finding 1: 100 parallel tries check at most the limit, and a late right password is not let in', async () => {
    const who = 'burst@example.test';
    const sp = createSpace(h.app, { name: 'B', accountType: 'enterprise' });
    await createUser(h.app, { email: who, name: 'Burst Person', spaceId: sp, role: 'Operator', password: STRONG });
    h.app.db.run('UPDATE users SET must_change=0 WHERE email=?', who);
    const tries = Array.from({ length: 100 }, (_v, i) =>
      call(h, null, 'POST', '/api/auth/login', { email: who, password: i === 80 ? STRONG : `wrong-password-${i}-xx` }),
    );
    const out = await Promise.all(tries);
    assert.equal(out.filter((r) => r.status === 401).length, 5, 'only five were checked');
    assert.equal(out.filter((r) => r.status === 429).length, 95);
    assert.equal(out[80]?.status, 429, 'the right password at position 80 was never checked');
  });
});
