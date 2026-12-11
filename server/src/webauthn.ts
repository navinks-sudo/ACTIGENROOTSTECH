// Passkeys (WebAuthn level 2), checked with node:crypto only. ES256 (P-256) and RS256 keys. Attestation is not checked ("none"):
// a passkey is trusted because the signed-in person added it, not because of who made the device.
import { createHash, createPublicKey, timingSafeEqual, verify, type KeyObject } from 'node:crypto';
import { z } from 'zod';

// ---- CBOR: the small part WebAuthn uses (RFC 8949: integers, byte and text strings, arrays, maps, true/false/null). No indefinite lengths. ----
export type Cbor = number | string | Buffer | boolean | null | Cbor[] | Map<number | string, Cbor>;
export class CborError extends Error {}

/** Reads one value starting at `at`. Returns it and where it ended. */
export function decodeCbor(b: Buffer, at = 0, depth = 0): { value: Cbor; end: number } {
  if (depth > 16) throw new CborError('too deep');
  const first = b[at];
  if (first === undefined) throw new CborError('ran out of bytes');
  const major = first >> 5;
  const info = first & 31;
  let p = at + 1;
  const need = (n: number): void => {
    if (p + n > b.length) throw new CborError('ran out of bytes');
  };
  let len: number;
  if (info < 24) len = info;
  else if (info === 24) {
    need(1);
    len = b.readUInt8(p);
    p += 1;
  } else if (info === 25) {
    need(2);
    len = b.readUInt16BE(p);
    p += 2;
  } else if (info === 26) {
    need(4);
    len = b.readUInt32BE(p);
    p += 4;
  } else if (info === 27) {
    need(8);
    const big = b.readBigUInt64BE(p);
    if (big > BigInt(Number.MAX_SAFE_INTEGER)) throw new CborError('number too large');
    len = Number(big);
    p += 8;
  } else throw new CborError('indefinite or reserved length');
  switch (major) {
    case 0:
      return { value: len, end: p };
    case 1:
      return { value: -1 - len, end: p };
    case 2:
    case 3: {
      need(len);
      const bytes = b.subarray(p, p + len);
      return { value: major === 2 ? Buffer.from(bytes) : bytes.toString('utf8'), end: p + len };
    }
    case 4: {
      if (len > 10_000) throw new CborError('array too long');
      const out: Cbor[] = [];
      for (let i = 0; i < len; i++) {
        const r = decodeCbor(b, p, depth + 1);
        out.push(r.value);
        p = r.end;
      }
      return { value: out, end: p };
    }
    case 5: {
      if (len > 1000) throw new CborError('map too long');
      const out = new Map<number | string, Cbor>();
      for (let i = 0; i < len; i++) {
        const k = decodeCbor(b, p, depth + 1);
        if (typeof k.value !== 'number' && typeof k.value !== 'string') throw new CborError('map key must be a number or text');
        const v = decodeCbor(b, k.end, depth + 1);
        out.set(k.value, v.value);
        p = v.end;
      }
      return { value: out, end: p };
    }
    case 7:
      if (info === 20) return { value: false, end: p };
      if (info === 21) return { value: true, end: p };
      if (info === 22) return { value: null, end: p };
      throw new CborError('unsupported simple value');
    default:
      throw new CborError('unsupported type');
  }
}

// ---- WebAuthn ----
export class PasskeyError extends Error {}
const fail = (why: string): never => {
  throw new PasskeyError(why);
};
const b64u = (s: string): Buffer => Buffer.from(s, 'base64url');
const sha = (d: Buffer | string): Buffer => createHash('sha256').update(d).digest();
const same = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b);
export const ALG_ES256 = -7;
export const ALG_RS256 = -257;

const ClientData = z.object({ type: z.string(), challenge: z.string(), origin: z.string(), crossOrigin: z.boolean().optional() });
/** Checks what the browser says it did: the kind of ceremony, our challenge, our own address. */
function checkClientData(raw: Buffer, type: 'webauthn.create' | 'webauthn.get', challenge: string, origin: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString('utf8'));
  } catch {
    fail('client data is not JSON');
  }
  const c = ClientData.safeParse(parsed);
  if (!c.success) return fail('client data has the wrong shape');
  if (c.data.type !== type) fail('wrong ceremony');
  if (!same(b64u(c.data.challenge), b64u(challenge))) fail('wrong challenge');
  if (c.data.origin !== origin) fail('wrong origin');
  if (c.data.crossOrigin === true) fail('cross-origin');
}

/** The challenge the browser says it signed, to find the one we handed out. Checked properly afterwards. */
export function challengeOf(clientDataJSON: string): string | null {
  try {
    const c = ClientData.safeParse(JSON.parse(b64u(clientDataJSON).toString('utf8')));
    return c.success ? c.data.challenge : null;
  } catch {
    return null;
  }
}

export interface AuthData {
  rpIdHash: Buffer;
  up: boolean;
  uv: boolean;
  signCount: number;
  credentialId: Buffer | null;
  publicKey: Map<number | string, Cbor> | null;
}
export function parseAuthData(a: Buffer): AuthData {
  if (a.length < 37) fail('authenticator data too short');
  const flags = a.readUInt8(32);
  const out: AuthData = {
    rpIdHash: a.subarray(0, 32),
    up: (flags & 0x01) !== 0,
    uv: (flags & 0x04) !== 0,
    signCount: a.readUInt32BE(33),
    credentialId: null,
    publicKey: null,
  };
  if (flags & 0x40) {
    if (a.length < 55) fail('attested data too short');
    const n = a.readUInt16BE(53);
    if (n < 1 || n > 1023 || a.length < 55 + n) fail('bad credential id');
    out.credentialId = a.subarray(55, 55 + n);
    const key = decodeCbor(a, 55 + n).value;
    if (!(key instanceof Map)) return fail('public key is not a map');
    out.publicKey = key;
  }
  return out;
}

/** COSE key (RFC 9053) to a Node key. Only ES256 on P-256 and RS256. */
export function coseToKey(k: Map<number | string, Cbor>): { key: KeyObject; alg: number } {
  const bytes = (v: Cbor | undefined): Buffer => (Buffer.isBuffer(v) ? v : fail('key part missing'));
  const kty = k.get(1);
  const alg = k.get(3);
  if (kty === 2 && alg === ALG_ES256) {
    if (k.get(-1) !== 1) fail('only the P-256 curve is accepted');
    const x = bytes(k.get(-2));
    const y = bytes(k.get(-3));
    if (x.length !== 32 || y.length !== 32) fail('bad P-256 point');
    return {
      key: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: x.toString('base64url'), y: y.toString('base64url') }, format: 'jwk' }),
      alg,
    };
  }
  if (kty === 3 && alg === ALG_RS256) {
    const n = bytes(k.get(-1));
    const e = bytes(k.get(-2));
    if (n.length < 256) fail('RSA key too short');
    return { key: createPublicKey({ key: { kty: 'RSA', n: n.toString('base64url'), e: e.toString('base64url') }, format: 'jwk' }), alg };
  }
  return fail('this kind of key is not accepted');
}

export interface Expected {
  challenge: string;
  origin: string;
  rpId: string;
  /** The person must have unlocked the device (fingerprint, face, PIN). */
  requireUv: boolean;
}

/** A new passkey: returns its id, its public key (SPKI, base64url) and algorithm, and its counter. */
export function verifyRegistration(
  r: { clientDataJSON: string; attestationObject: string },
  x: Expected,
): { id: string; publicKey: string; alg: number; signCount: number } {
  checkClientData(b64u(r.clientDataJSON), 'webauthn.create', x.challenge, x.origin);
  let att: Cbor;
  try {
    att = decodeCbor(b64u(r.attestationObject)).value;
  } catch {
    return fail('attestation cannot be read');
  }
  if (!(att instanceof Map)) return fail('attestation is not a map');
  const authData = att.get('authData');
  if (!Buffer.isBuffer(authData)) return fail('no authenticator data');
  if (typeof att.get('fmt') !== 'string') fail('no attestation format');
  const a = parseAuthData(authData);
  if (!same(a.rpIdHash, sha(x.rpId))) fail('wrong site');
  if (!a.up) fail('no user presence');
  if (x.requireUv && !a.uv) fail('device was not unlocked');
  if (!a.credentialId || !a.publicKey) return fail('no new credential');
  const { key, alg } = coseToKey(a.publicKey);
  return {
    id: a.credentialId.toString('base64url'),
    publicKey: key.export({ format: 'der', type: 'spki' }).toString('base64url'),
    alg,
    signCount: a.signCount,
  };
}

/** A sign-in with a stored passkey. Returns the new counter. A counter that does not move up means a copied key: refused. */
export function verifyAssertion(
  r: { clientDataJSON: string; authenticatorData: string; signature: string },
  stored: { publicKey: string; alg: number; signCount: number },
  x: Expected,
): { signCount: number; uv: boolean } {
  const client = b64u(r.clientDataJSON);
  checkClientData(client, 'webauthn.get', x.challenge, x.origin);
  const authData = b64u(r.authenticatorData);
  const a = parseAuthData(authData);
  if (!same(a.rpIdHash, sha(x.rpId))) fail('wrong site');
  if (!a.up) fail('no user presence');
  if (x.requireUv && !a.uv) fail('device was not unlocked');
  const key = createPublicKey({ key: b64u(stored.publicKey), format: 'der', type: 'spki' });
  const data = Buffer.concat([authData, sha(client)]);
  const sig = b64u(r.signature);
  const ok =
    stored.alg === ALG_ES256
      ? verify('sha256', data, { key, dsaEncoding: 'der' }, sig)
      : stored.alg === ALG_RS256
        ? verify('sha256', data, key, sig)
        : false;
  if (!ok) fail('bad signature');
  if ((a.signCount !== 0 || stored.signCount !== 0) && a.signCount <= stored.signCount) fail('counter did not move: possible copy');
  return { signCount: a.signCount, uv: a.uv };
}
