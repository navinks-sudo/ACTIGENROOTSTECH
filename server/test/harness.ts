import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSpace, createUser } from '../src/accounts.ts';
import { loadConfig, type Config } from '../src/config.ts';
import type { App } from '../src/context.ts';
import { createApp, buildRoutes } from '../src/create.ts';
import { token, sha256 } from '../src/crypto.ts';
import type { Engine } from '../src/engine.ts';
import { seedReference } from '../src/seed/reference.ts';
import { makeServer } from '../src/server.ts';
import type { Scanner } from '../src/scanner.ts';

export const SEED_DIR = join(import.meta.dirname, '..', '..', 'seed');
export const STRONG = 'Violet-Harbour-4417-lantern';

export interface Harness {
  app: App;
  base: string;
  dir: string;
  close(): Promise<void>;
}
export async function start(
  env: Record<string, string> = {},
  o: { engine?: Engine; scanner?: Scanner; clock?: () => number } = {},
): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), 'actigen-test-'));
  const cfg: Config = loadConfig({
    ACTIGEN_ENV: 'test',
    ACTIGEN_DATA_KEY: randomBytes(32).toString('base64'),
    ACTIGEN_DATA_DIR: dir,
    ACTIGEN_PORT: '0',
    ACTIGEN_COOKIE_SECURE: '0',
    ACTIGEN_API_PER_MINUTE: '100000',
    ...env,
  });
  const app = createApp(cfg, o);
  seedReference(app.db, SEED_DIR);
  const server: Server = makeServer(app, buildRoutes());
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', res));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  app.cfg.origin = `http://127.0.0.1:${port}`;
  return {
    app,
    dir,
    base: `http://127.0.0.1:${port}`,
    close: async () => {
      await new Promise<void>((res) => server.close(() => res()));
      app.db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export interface Person {
  id: string;
  email: string;
  cookie: string;
  csrf: string;
}
/** Creates a person and a signed-in session directly in the database (no slow password check), for tests that are not about sign-in. */
export async function person(
  h: Harness,
  spaceId: string | null,
  role: string,
  name = 'Test Person',
  extra: { mfaRequired?: boolean } = {},
): Promise<Person> {
  const email = `${role.toLowerCase().replace(/[^a-z]/g, '')}-${randomBytes(3).toString('hex')}@example.test`;
  const id = await createUser(h.app, { email, name, spaceId, role, password: STRONG, mfaRequired: extra.mfaRequired });
  h.app.db.run('UPDATE users SET must_change=0 WHERE id=?', id);
  const raw = token(32);
  const csrf = token(24);
  const t = h.app.clock();
  h.app.db.run(
    'INSERT INTO sessions(id,user_id,csrf,stage,created,expires,seen,device,ip) VALUES(?,?,?,?,?,?,?,?,?)',
    sha256(raw),
    id,
    csrf,
    'full',
    t,
    t + 3600_000,
    t,
    'Test',
    '127.0.0.1',
  );
  return { id, email, cookie: `actigen=${raw}`, csrf };
}
export interface Reply<T = unknown> {
  status: number;
  body: T;
  headers: Headers;
}
export async function call(
  h: Harness,
  p: Person | null,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Reply> {
  const res = await fetch(h.base + path, {
    method,
    headers: {
      ...(p ? { cookie: p.cookie, 'x-csrf-token': p.csrf } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, body: parsed, headers: res.headers };
}
export const newSpace = (h: Harness, type: 'individual' | 'enterprise' | 'archives' = 'enterprise', credits = 100): string =>
  createSpace(h.app, { name: 'Test space', accountType: type, credits });

/** Uploads bytes the way the browser does: raw body, name in a header. */
export async function upload(
  h: Harness,
  p: Person,
  feature: number,
  name: string,
  bytes: Buffer,
  extra: Record<string, string> = {},
): Promise<Reply> {
  const res = await fetch(`${h.base}/api/features/${feature}/upload`, {
    method: 'POST',
    headers: {
      cookie: p.cookie,
      'x-csrf-token': p.csrf,
      'x-file-name': encodeURIComponent(name),
      'content-type': 'application/octet-stream',
      ...extra,
    },
    body: new Uint8Array(bytes),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* plain text */
  }
  return { status: res.status, body, headers: res.headers };
}
// A tiny valid PNG (1x1) and JPEG-ish header bytes used in tests.
export const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082',
  'hex',
);
export const pngOf = (n: number): Buffer => Buffer.concat([PNG, Buffer.alloc(n)]);

/** Signs in over HTTP the way the browser does and returns the cookie and the CSRF token. */
export async function login(
  h: Harness,
  email: string,
  password: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: unknown; p: Person | null }> {
  const r = await call(h, null, 'POST', '/api/auth/login', { email, password }, headers);
  const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  if (r.status !== 200 || !cookie) return { status: r.status, body: r.body, p: null };
  const tmp: Person = { id: '', email, cookie, csrf: '' };
  const me = await call(h, tmp, 'GET', '/api/session', undefined, headers);
  const m = me.body as { id?: string; csrf?: string };
  return { status: r.status, body: r.body, p: { id: m.id ?? '', email, cookie, csrf: m.csrf ?? '' } };
}
/** Takes the new cookie a reply handed out (sessions are replaced after a password or second-step change). */
export function rotate(p: Person, r: Reply): Person {
  const c = (r.headers.get('set-cookie') ?? '').split(';')[0];
  return c ? { ...p, cookie: c } : p;
}
