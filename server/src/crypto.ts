import { argon2, createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon = promisify(argon2);
// argon2id, 64 MiB, 3 passes, 1 lane: the OWASP-listed minimum profile for interactive sign-in.
const MEMORY = 65536;
const PASSES = 3;
const LANES = 1;
const TAG = 32;

export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16);
  const key = await argon('argon2id', { message: password, nonce, parallelism: LANES, tagLength: TAG, memory: MEMORY, passes: PASSES });
  return `argon2id$${MEMORY}$${PASSES}$${LANES}$${nonce.toString('base64url')}$${key.toString('base64url')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, m, t, p, n, k] = stored.split('$');
  if (alg !== 'argon2id' || !m || !t || !p || !n || !k) return false;
  const want = Buffer.from(k, 'base64url');
  const got = await argon('argon2id', {
    message: password,
    nonce: Buffer.from(n, 'base64url'),
    parallelism: Number(p),
    tagLength: want.length,
    memory: Number(m),
    passes: Number(t),
  });
  return got.length === want.length && timingSafeEqual(got, want);
}
/** A fixed hash to compare against when the e-mail is unknown, so unknown and wrong cost the same time. */
export const dummyHash = hashPassword('not-a-real-password-' + randomBytes(8).toString('hex'));

export const sha256 = (v: string | Buffer): string => createHash('sha256').update(v).digest('hex');
export const hmac = (key: Buffer, v: string): string => createHmac('sha256', key).update(v).digest('hex');
export const token = (bytes = 32): string => randomBytes(bytes).toString('base64url');
export const equal = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** AES-256-GCM with a fresh 12-byte nonce. Output: v1.nonce.tag.cipher (base64url). */
export function seal(key: Buffer, plain: string): string {
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, nonce);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', nonce.toString('base64url'), c.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}
export function open(key: Buffer, sealed: string): string {
  const [v, n, t, b] = sealed.split('.');
  if (v !== 'v1' || !n || !t || !b) throw new Error('Unreadable sealed value');
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(n, 'base64url'));
  d.setAuthTag(Buffer.from(t, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(b, 'base64url')), d.final()]).toString('utf8');
}
