import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { call, start, STRONG, type Harness } from './harness.ts';

const body = { name: 'Ada Byrne', email: 'ada@example.test', password: STRONG, accountType: 'individual' };

describe('sign-up without e-mail', () => {
  let local: Harness;
  let test: Harness;
  before(async () => {
    local = await start({ ACTIGEN_ENV: 'local' });
    test = await start();
  });
  after(() => {
    local.close();
    test.close();
  });

  it('makes the account, its workspace and a session on this computer', async () => {
    const r = await call(local, null, 'POST', '/api/auth/signup-local', body);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('set-cookie') ?? '', /HttpOnly/);
    const u = local.app.db.one<{ role: string; account_type: string }>(
      'SELECT u.role, s.account_type FROM users u JOIN spaces s ON s.id=u.space_id WHERE u.email=?',
      'ada@example.test',
    );
    assert.deepEqual({ ...u }, { role: 'Admin', account_type: 'individual' });
  });
  it('refuses a taken address, a weak password and an organisation without a name', async () => {
    assert.equal((await call(local, null, 'POST', '/api/auth/signup-local', body)).status, 409);
    assert.equal(
      (await call(local, null, 'POST', '/api/auth/signup-local', { ...body, email: 'b@example.test', password: 'short' })).status,
      400,
    );
    assert.equal(
      (await call(local, null, 'POST', '/api/auth/signup-local', { ...body, email: 'c@example.test', accountType: 'enterprise' })).status,
      400,
    );
  });
  it('is refused outside local mode', async () => {
    assert.equal((await call(test, null, 'POST', '/api/auth/signup-local', body)).status, 404);
    assert.equal(test.app.db.one('SELECT 1 AS x FROM users WHERE email=?', 'ada@example.test'), undefined);
  });
});

describe('own address', () => {
  it('treats localhost and 127.0.0.1 on the same port as the same place only on this computer', async () => {
    const { sameOrigin } = await import('../src/server.ts');
    const local = { origin: 'http://127.0.0.1:8096', env: 'local' };
    assert.equal(sameOrigin(local, 'http://localhost:8096'), true);
    assert.equal(sameOrigin(local, 'http://localhost:8097'), false);
    assert.equal(sameOrigin(local, 'http://evil.example'), false);
    assert.equal(sameOrigin({ ...local, env: 'production' }, 'http://localhost:8096'), false);
  });
});
