// Reading and writing the signed tokens (JWT) that sign-in providers hand back. Node's own crypto and fetch only.
import { createPublicKey, createSign, verify, type KeyObject } from 'node:crypto';
import { z } from 'zod';
import type { SocialFail } from '../../../shared/contract/social.ts';
import { equal } from '../crypto.ts';

/** A sign-in that stopped. `code` is what the person is told; `detail` is for the audit log only (never shown, never a secret). */
export class SocialError extends Error {
  readonly code: SocialFail;
  readonly detail: string;
  constructor(code: SocialFail, detail: string) {
    super(detail);
    this.code = code;
    this.detail = detail;
  }
}

const Part = /^[A-Za-z0-9_-]+$/;
const Obj = z.record(z.string(), z.unknown());
const Jwk = z.object({ kid: z.string().optional(), kty: z.literal('RSA'), n: z.string(), e: z.string() });
const Jwks = z.object({ keys: z.array(z.unknown()) });
const json = (part: string): Record<string, unknown> => {
  const r = Obj.safeParse(JSON.parse(Buffer.from(part, 'base64url').toString('utf8')));
  if (!r.success) throw new SocialError('provider_error', 'token part is not an object');
  return r.data;
};

const cache = new Map<string, { at: number; keys: { kid: string | undefined; key: KeyObject }[] }>();
const KEEP_MS = 60 * 60_000;
async function keysOf(uri: string, fresh: boolean): Promise<{ kid: string | undefined; key: KeyObject }[]> {
  const hit = cache.get(uri);
  if (hit && !fresh && Date.now() - hit.at < KEEP_MS) return hit.keys;
  // The address comes from our own table of providers, never from the request.
  const r = await fetch(uri, { signal: AbortSignal.timeout(8000), redirect: 'error', headers: { accept: 'application/json' } });
  if (!r.ok) throw new SocialError('provider_error', `keys answered ${r.status}`);
  const list = Jwks.parse(await r.json());
  const keys = list.keys.flatMap((k) => {
    const j = Jwk.safeParse(k);
    return j.success ? [{ kid: j.data.kid, key: createPublicKey({ key: j.data, format: 'jwk' }) }] : [];
  });
  cache.set(uri, { at: Date.now(), keys });
  return keys;
}

export interface Expect {
  jwks: string;
  issuer: (iss: string, claims: Record<string, unknown>) => boolean;
  audience: string;
  nonce: string;
  now: number;
}
/** Checks signature (RS256 only, key found by its id), issuer, audience, expiry and nonce. Returns the claims or stops with a reason. */
export async function checkIdToken(raw: string, x: Expect): Promise<Record<string, unknown>> {
  const parts = raw.split('.');
  const [h, p, s] = parts;
  if (parts.length !== 3 || !h || !p || !s || ![h, p, s].every((v) => Part.test(v)))
    throw new SocialError('provider_error', 'token is not a JWT');
  let header: Record<string, unknown>;
  let claims: Record<string, unknown>;
  try {
    header = json(h);
    claims = json(p);
  } catch (e) {
    if (e instanceof SocialError) throw e;
    throw new SocialError('provider_error', 'token cannot be read');
  }
  if (header.alg !== 'RS256') throw new SocialError('provider_error', 'token algorithm is not accepted');
  const kid = typeof header.kid === 'string' ? header.kid : undefined;
  let keys = await keysOf(x.jwks, false);
  let key = keys.find((k) => k.kid === kid);
  if (!key) {
    keys = await keysOf(x.jwks, true); // the provider may have rotated its keys
    key = keys.find((k) => k.kid === kid);
  }
  if (!key) throw new SocialError('provider_error', 'no key for this token');
  if (!verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key.key, Buffer.from(s, 'base64url')))
    throw new SocialError('provider_error', 'bad signature');
  const { iss, aud, exp, iat, nonce, sub } = claims;
  if (typeof iss !== 'string' || !x.issuer(iss, claims)) throw new SocialError('provider_error', 'wrong issuer');
  const audOk =
    typeof aud === 'string'
      ? aud === x.audience
      : Array.isArray(aud) && aud.includes(x.audience) && (aud.length === 1 || claims.azp === x.audience);
  if (!audOk) throw new SocialError('provider_error', 'wrong audience');
  if (typeof exp !== 'number' || exp * 1000 + 60_000 <= x.now) throw new SocialError('expired', 'token expired');
  if (typeof iat === 'number' && iat * 1000 > x.now + 300_000) throw new SocialError('provider_error', 'token from the future');
  if (typeof nonce !== 'string' || !equal(nonce, x.nonce)) throw new SocialError('provider_error', 'wrong nonce');
  if (typeof sub !== 'string' || sub === '' || sub.length > 255) throw new SocialError('provider_error', 'no subject');
  return claims;
}

/** Builds a signed token. Used for Apple's client secret (ES256) and by the test provider (RS256). */
export function signJwt(header: Record<string, string>, claims: Record<string, unknown>, sign: (data: Buffer) => Buffer): string {
  const enc = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const data = `${enc(header)}.${enc(claims)}`;
  return `${data}.${sign(Buffer.from(data)).toString('base64url')}`;
}
export const es256 =
  (privateKey: string) =>
  (data: Buffer): Buffer =>
    createSign('SHA256').update(data).sign({ key: privateKey, dsaEncoding: 'ieee-p1363' });
