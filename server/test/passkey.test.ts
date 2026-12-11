// Passkeys: the CBOR reader, the WebAuthn checks with generated key pairs (ES256 and RS256), and the routes end to end.
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { CborError, decodeCbor, verifyAssertion, verifyRegistration } from '../src/webauthn.ts';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

// ---- a small CBOR writer, for building what an authenticator would send ----
type V = number | string | Buffer | boolean | null | V[] | Map<number | string, V>;
function head(major: number, n: number): Buffer {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 256) return Buffer.from([(major << 5) | 24, n]);
  if (n < 65536) {
    const b = Buffer.alloc(3);
    b[0] = (major << 5) | 25;
    b.writeUInt16BE(n, 1);
    return b;
  }
  const b = Buffer.alloc(5);
  b[0] = (major << 5) | 26;
  b.writeUInt32BE(n, 1);
  return b;
}
function enc(v: V): Buffer {
  if (v === false) return Buffer.from([0xf4]);
  if (v === true) return Buffer.from([0xf5]);
  if (v === null) return Buffer.from([0xf6]);
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (Array.isArray(v)) return Buffer.concat([head(4, v.length), ...v.map(enc)]);
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [enc(k), enc(x)])]);
}

const sha = (d: Buffer | string): Buffer => createHash('sha256').update(d).digest();
const b64 = (b: Buffer | string): string => Buffer.from(b).toString('base64url');

/** A pretend authenticator holding one key. */
class Device {
  readonly id: Buffer;
  readonly key: { publicKey: KeyObject; privateKey: KeyObject };
  readonly alg: 'ES256' | 'RS256';
  count = 0;
  constructor(alg: 'ES256' | 'RS256') {
    this.alg = alg;
    this.id = Buffer.from(`cred-${alg}-${Math.random()}`);
    this.key = alg === 'ES256' ? generateKeyPairSync('ec', { namedCurve: 'P-256' }) : generateKeyPairSync('rsa', { modulusLength: 2048 });
  }
  cose(): V {
    const j = this.key.publicKey.export({ format: 'jwk' });
    const part = (s: string | undefined): Buffer => Buffer.from(s ?? '', 'base64url');
    return this.alg === 'ES256'
      ? new Map<number, V>([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, part(j.x)],
          [-3, part(j.y)],
        ])
      : new Map<number, V>([
          [1, 3],
          [3, -257],
          [-1, part(j.n)],
          [-2, part(j.e)],
        ]);
  }
  authData(rpId: string, flags: number, attested: boolean): Buffer {
    const c = Buffer.alloc(4);
    c.writeUInt32BE(this.count);
    const parts = [sha(rpId), Buffer.from([flags | (attested ? 0x40 : 0)]), c];
    if (attested) {
      const len = Buffer.alloc(2);
      len.writeUInt16BE(this.id.length);
      parts.push(Buffer.alloc(16), len, this.id, enc(this.cose()));
    }
    return Buffer.concat(parts);
  }
  register(o: { challenge: string; origin: string; rpId: string; flags?: number }) {
    const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: o.challenge, origin: o.origin }));
    const attestationObject = enc(
      new Map<string, V>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', this.authData(o.rpId, o.flags ?? 0x05, true)],
      ]),
    );
    return { clientDataJSON: b64(clientDataJSON), attestationObject: b64(attestationObject) };
  }
  assert(o: { challenge: string; origin: string; rpId: string; flags?: number; type?: string }) {
    this.count++;
    const clientDataJSON = Buffer.from(JSON.stringify({ type: o.type ?? 'webauthn.get', challenge: o.challenge, origin: o.origin }));
    const authenticatorData = this.authData(o.rpId, o.flags ?? 0x05, false);
    const data = Buffer.concat([authenticatorData, sha(clientDataJSON)]);
    const signature = sign('sha256', data, this.key.privateKey);
    return { id: b64(this.id), clientDataJSON: b64(clientDataJSON), authenticatorData: b64(authenticatorData), signature: b64(signature) };
  }
}

describe('CBOR reader', () => {
  it('reads numbers, negative numbers, bytes, text, arrays, maps, true, false and null', () => {
    const v = new Map<number | string, V>([
      [1, 500],
      [-1, -300],
      ['b', Buffer.from([1, 2, 3])],
      ['t', 'héllo'],
      ['a', [true, false, null, 70000]],
    ]);
    const r = decodeCbor(enc(v));
    assert.deepEqual(r.value, v);
    assert.equal(r.end, enc(v).length);
  });
  it('refuses indefinite lengths, cut-off input and bad map keys', () => {
    assert.throws(() => decodeCbor(Buffer.from([0x5f])), CborError);
    assert.throws(() => decodeCbor(Buffer.from([0x45, 1, 2])), CborError);
    assert.throws(() => decodeCbor(Buffer.from([0xa1, 0x40, 0x01])), CborError);
    assert.throws(() => decodeCbor(Buffer.alloc(0)), CborError);
  });
});

describe('WebAuthn checks', () => {
  const x = {
    challenge: b64('challenge-123456789012345678901234'),
    origin: 'https://app.example.org',
    rpId: 'app.example.org',
    requireUv: true,
  };
  for (const alg of ['ES256', 'RS256'] as const)
    it(`${alg}: registers, signs in, and refuses a wrong origin, site, challenge, missing presence or a counter that did not move`, () => {
      const d = new Device(alg);
      const reg = verifyRegistration(d.register(x), x);
      assert.equal(reg.id, b64(d.id));
      assert.equal(reg.alg, alg === 'ES256' ? -7 : -257);
      const stored = { publicKey: reg.publicKey, alg: reg.alg, signCount: reg.signCount };
      assert.equal(verifyAssertion(d.assert(x), stored, x).signCount, 1);
      assert.throws(() => verifyAssertion(d.assert({ ...x, origin: 'https://evil.example' }), stored, x), /wrong origin/);
      assert.throws(() => verifyAssertion(d.assert({ ...x, rpId: 'evil.example' }), stored, x), /wrong site/);
      assert.throws(() => verifyAssertion(d.assert({ ...x, challenge: b64('other') }), stored, x), /wrong challenge/);
      assert.throws(() => verifyAssertion(d.assert({ ...x, type: 'webauthn.create' }), stored, x), /wrong ceremony/);
      assert.throws(() => verifyAssertion(d.assert({ ...x, flags: 0x04 }), stored, x), /presence/);
      assert.throws(() => verifyAssertion(d.assert({ ...x, flags: 0x01 }), stored, x), /unlocked/);
      const a = d.assert(x);
      assert.throws(() => verifyAssertion(a, { ...stored, signCount: d.count }, x), /counter/);
      assert.throws(() => verifyAssertion({ ...a, signature: b64(Buffer.alloc(64, 1)) }, stored, x), /signature/);
      assert.throws(() => verifyRegistration(d.register({ ...x, origin: 'https://evil.example' }), x), /wrong origin/);
    });
});

describe('passkey routes', () => {
  let h: Harness;
  let p: Person;
  const dev = new Device('ES256');
  const where = (): { origin: string; rpId: string } => ({ origin: h.app.cfg.origin, rpId: '127.0.0.1' });
  before(async () => {
    h = await start();
    p = await person(h, newSpace(h, 'individual'), 'Admin', 'Noor Haddad');
  });
  after(() => h.close());

  it('adds a passkey from a signed-in session; the challenge works once', async () => {
    const o = (await call(h, p, 'POST', '/api/account/passkeys/start')).body as { challenge: string; rpId: string };
    assert.equal(o.rpId, '127.0.0.1');
    const body = { ...dev.register({ ...where(), challenge: o.challenge }), name: 'My laptop' };
    const r = await call(h, p, 'POST', '/api/account/passkeys', body);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((await call(h, p, 'POST', '/api/account/passkeys', body)).status, 401);
    const list = (await call(h, p, 'GET', '/api/account/passkeys')).body as { passkeys: { id: string; name: string }[] };
    assert.deepEqual(
      list.passkeys.map((k) => k.name),
      ['My laptop'],
    );
    const id = list.passkeys[0]?.id ?? '';
    assert.equal((await call(h, p, 'POST', `/api/account/passkeys/${id}/name`, { name: 'Work laptop' })).status, 200);
    const audit = h.app.db.all<{ action: string }>("SELECT action FROM audit WHERE actor=? AND action LIKE 'passkey.%'", p.id);
    assert.deepEqual(
      audit.map((a) => a.action),
      ['passkey.added', 'passkey.renamed'],
    );
  });

  it('signs in with the passkey; a replayed answer and an unknown passkey are refused', async () => {
    const o = (await call(h, null, 'POST', '/api/auth/passkey/options')).body as { challenge: string };
    const a = dev.assert({ ...where(), challenge: o.challenge });
    const r = await call(h, null, 'POST', '/api/auth/passkey', a);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body, { stage: 'full', mustChange: false });
    assert.match(r.headers.get('set-cookie') ?? '', /HttpOnly/);
    assert.equal((await call(h, null, 'POST', '/api/auth/passkey', a)).status, 401);
    const o2 = (await call(h, null, 'POST', '/api/auth/passkey/options')).body as { challenge: string };
    const stranger = new Device('RS256').assert({ ...where(), challenge: o2.challenge });
    assert.equal((await call(h, null, 'POST', '/api/auth/passkey', { ...stranger, id: b64('nope') })).status, 401);
  });

  it('removes a passkey, but not the last way to sign in', async () => {
    const list = (await call(h, p, 'GET', '/api/account/passkeys')).body as { passkeys: { id: string }[] };
    const id = list.passkeys[0]?.id ?? '';
    h.app.db.run('UPDATE users SET password_usable=0 WHERE id=?', p.id);
    assert.equal((await call(h, p, 'DELETE', `/api/account/passkeys/${id}`)).status, 400);
    h.app.db.run('UPDATE users SET password_usable=1 WHERE id=?', p.id);
    assert.equal((await call(h, p, 'DELETE', `/api/account/passkeys/${id}`)).status, 200);
    assert.equal(((await call(h, p, 'GET', '/api/account/passkeys')).body as { passkeys: unknown[] }).passkeys.length, 0);
  });

  it('in local mode a page opened at localhost gets localhost as the passkey site; elsewhere the set address wins', async () => {
    const local = await start({ ACTIGEN_ENV: 'local' });
    try {
      const port = new URL(local.app.cfg.origin).port;
      const at = { origin: `http://localhost:${port}` };
      assert.equal(((await call(local, null, 'POST', '/api/auth/passkey/options', {}, at)).body as { rpId: string }).rpId, 'localhost');
      const bad = await call(h, null, 'POST', '/api/auth/passkey/options', {}, { origin: `http://localhost:${new URL(h.base).port}` });
      assert.equal(bad.status, 403);
    } finally {
      await local.close();
    }
  });
});
