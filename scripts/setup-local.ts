// Makes the local settings file (.local/env) once: a random data key and a random sample sign-in password.
// Nothing is printed. The file is readable only by you (mode 600 where the system supports it).
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dir = join(root, '.local');
const file = join(dir, 'env');
if (existsSync(file)) {
  console.log('Local settings already exist (.local/env). Nothing changed.');
  process.exit(0);
}
mkdirSync(dir, { recursive: true });
const lines = [
  'ACTIGEN_ENV=local',
  `ACTIGEN_DATA_KEY=${randomBytes(32).toString('base64')}`,
  'ACTIGEN_HOST=127.0.0.1',
  'ACTIGEN_PORT=8090',
  'ACTIGEN_COOKIE_SECURE=0',
  'ACTIGEN_DATA_DIR=.local/data',
  // the pretend Google/Microsoft/Apple/Facebook provider, so the social buttons can be tried on this computer (see docs/auth.md)
  'ACTIGEN_DEV_IDP=1',
  `SEED_PASSWORD=${randomBytes(18).toString('base64url')}`,
  `SEED_GUEST_CODE=${randomBytes(6).toString('hex')}`,
];
writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600 });
try {
  chmodSync(file, 0o600);
} catch {
  // Windows does not support modes: the folder is inside your own profile.
}
console.log('Local settings made in .local/env. Next: npm run seed:sample, then npm run build, then npm start.');
