import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sha256 } from '../src/crypto.ts';
import { newId } from '../src/db.ts';
import { call, newSpace, start } from './harness.ts';

const join = (base: string, code: string): Promise<Response> =>
  fetch(`${base}/api/auth/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });

test('a guest pass lets one guest in as a limited, one-day Guest with their own space and credits', async () => {
  const h = await start();
  try {
    const space = newSpace(h);
    const add = (code: string, seats: number, expires: number): void => {
      h.app.db.run(
        'INSERT INTO passes(id,code_hash,space_id,label,max_guests,expires,active) VALUES(?,?,?,?,?,?,1)',
        newId(),
        sha256(code),
        space,
        'Open day',
        seats,
        expires,
      );
    };
    add('OPEN-DOOR-1', 1, Date.now() + 3600_000);
    add('OLD-PASS-1', 1, Date.now() - 1000);
    const ok = await join(h.base, 'open-door-1');
    assert.equal(ok.status, 200);
    const cookie = (ok.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
    const me = await call(h, { id: '', email: '', cookie, csrf: '' }, 'GET', '/api/session');
    assert.equal(me.status, 200);
    assert.match(JSON.stringify(me.body), /Guest/);
    assert.equal((await join(h.base, 'OPEN-DOOR-1')).status, 404, 'the only seat is taken');
    assert.equal((await join(h.base, 'OLD-PASS-1')).status, 404, 'an ended pass is refused');
    assert.equal((await join(h.base, 'NO-SUCH-PASS')).status, 404);
  } finally {
    await h.close();
  }
});

test('a step inside a step can fail alone, and a failed outer step undoes everything', async () => {
  const h = await start();
  try {
    const db = h.app.db;
    db.run('CREATE TABLE scratch(x INTEGER)');
    const count = (): number => db.one<{ n: number }>('SELECT count(*) AS n FROM scratch')?.n ?? -1;
    db.tx(() => {
      db.run('INSERT INTO scratch VALUES(1)');
      assert.throws(() =>
        db.tx(() => {
          db.run('INSERT INTO scratch VALUES(2)');
          throw new Error('inner fails');
        }),
      );
      db.tx(() => db.run('INSERT INTO scratch VALUES(3)'));
    });
    assert.equal(count(), 2, 'the inner failure removed only its own row');
    assert.throws(() =>
      db.tx(() => {
        db.tx(() => db.run('INSERT INTO scratch VALUES(4)'));
        throw new Error('outer fails');
      }),
    );
    assert.equal(count(), 2, 'the outer failure removed the inner step too');
    db.tx(() => db.run('INSERT INTO scratch VALUES(5)'));
    assert.equal(count(), 3, 'a new step works after failures');
  } finally {
    await h.close();
  }
});
