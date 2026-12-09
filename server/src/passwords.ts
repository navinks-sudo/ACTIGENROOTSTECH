import { randomBytes } from 'node:crypto';

// Words and patterns that are tried first by anyone guessing. There is no outside "leaked password" lookup here
// (nothing leaves this machine); this local list is the stand-in and is named as such in the evidence pack.
const COMMON = new Set(
  (
    'password passw0rd p@ssw0rd welcome qwerty qwertyuiop asdfghjkl zxcvbnm admin administrator letmein iloveyou changeme secret monkey dragon football baseball ' +
    'sunshine princess master login starwars trustno1 abc123 hunter michael shadow superman batman freedom whatever access flower hello charlie ' +
    'actigen roots family archive library welcome1 summer winter spring autumn india kerala cricket mumbai delhi trivandrum'
  ).split(' '),
);
const SEQUENCES = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm', '9876543210'];

export interface PasswordContext {
  email: string;
  name: string;
}
/** Returns a plain-words reason if the password is not good enough, or null. */
export function passwordProblem(pw: string, who: PasswordContext): string | null {
  if (pw.length < 12) return 'Use at least 12 characters.';
  if (pw.length > 200) return 'Use at most 200 characters.';
  const letters = pw.toLowerCase().replace(/[^a-z]/g, '');
  const stripped = pw.toLowerCase().replace(/[^a-z0-9@]/g, '');
  if (
    !letters ||
    COMMON.has(letters) ||
    COMMON.has(stripped) ||
    [...COMMON].some((w) => w.length >= 6 && stripped.replace(/[0-9@]/g, '') === w)
  )
    return 'That password is too easy to guess.';
  if (new Set(pw).size < 6) return 'That password repeats too much.';
  const lower = pw.toLowerCase();
  if (SEQUENCES.some((s) => s.includes(lower.slice(0, 8)) || lower.includes(s.slice(0, 8))))
    return 'That password is a simple run of keys.';
  const local = who.email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 4 && lower.includes(local)) return 'Do not use your e-mail address in your password.';
  for (const part of who.name.toLowerCase().split(/\s+/))
    if (part.length >= 4 && lower.includes(part)) return 'Do not use your name in your password.';
  return null;
}
export const temporaryPassword = (): string => randomBytes(15).toString('base64url');
