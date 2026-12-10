import type { App } from './context.ts';
import { now } from './db.ts';
import { HttpError } from './http.ts';
import type { Ctx } from './router.ts';

/** The Idempotency-Key header of a request, or null when there is none. */
export function idemKey(c: Ctx): string | null {
  const v = c.req.headers['idempotency-key'];
  const k = Array.isArray(v) ? v[0] : v;
  if (k === undefined || k === '') return null;
  if (!/^[A-Za-z0-9._:-]{8,200}$/.test(k))
    throw new HttpError(400, 'The Idempotency-Key must be 8 to 200 letters, digits, dots, dashes or colons.', 'bad_key');
  return k;
}

/** What the first request with this key made, or null for a new key. The same key with a different request is refused. */
export function recall(app: App, space: string, user: string, scope: string, key: string, fingerprint: string): string | null {
  const r = app.db.one<{ fingerprint: string; ref: string }>(
    'SELECT fingerprint,ref FROM idempotency WHERE space_id=? AND user_id=? AND scope=? AND key=?',
    space,
    user,
    scope,
    key,
  );
  if (!r) return null;
  if (r.fingerprint !== fingerprint)
    throw new HttpError(409, 'That Idempotency-Key was already used for a different request.', 'key_reused');
  return r.ref;
}

// shortcut: two requests with one key arriving at the very same moment can both run; the first to finish is the one remembered.
export function remember(app: App, space: string, user: string, scope: string, key: string, fingerprint: string, ref: string): void {
  app.db.run(
    'INSERT OR IGNORE INTO idempotency(space_id,user_id,scope,key,fingerprint,ref,at) VALUES(?,?,?,?,?,?,?)',
    space,
    user,
    scope,
    key,
    fingerprint,
    ref,
    now(),
  );
}
