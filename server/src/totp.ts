import { createHmac, randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31] ?? '';
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31] ?? '';
  return out;
}
export function unbase32(s: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error('Not base32');
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
export const newSecret = (): string => base32(randomBytes(20));

/** RFC 6238, HMAC-SHA1, 30 s steps, 6 digits. */
export function code(secret: string, at: number, digits = 6, step = 30): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / step)));
  const h = createHmac('sha1', unbase32(secret)).update(counter).digest();
  const off = (h[h.length - 1] ?? 0) & 15;
  const bin = ((h[off] ?? 0) & 127) * 2 ** 24 + ((h[off + 1] ?? 0) << 16) + ((h[off + 2] ?? 0) << 8) + (h[off + 3] ?? 0);
  return String(bin % 10 ** digits).padStart(digits, '0');
}
/** Accepts the previous, current and next step. Returns the step number that matched, so a code is never used twice. */
export function verify(secret: string, given: string, at = Date.now(), lastStep = -1): number | null {
  if (!/^\d{6}$/.test(given)) return null;
  const now = Math.floor(at / 30_000);
  for (const d of [0, -1, 1]) {
    if (now + d <= lastStep) continue;
    if (code(secret, (now + d) * 30_000) === given) return now + d;
  }
  return null;
}
export const otpauth = (secret: string, account: string): string =>
  `otpauth://totp/ACTIGEN:${encodeURIComponent(account)}?secret=${secret}&issuer=ACTIGEN&algorithm=SHA1&digits=6&period=30`;
