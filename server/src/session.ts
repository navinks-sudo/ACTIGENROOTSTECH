import type { IncomingMessage } from 'node:http';
import { sha256, token } from './crypto.ts';
import { maskIp, cookieName, cookieValue, clientIp } from './http.ts';
import type { App } from './context.ts';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  space_id: string | null;
  role: string;
  must_change: number;
  temp_until: number | null;
  status: 'active' | 'disabled' | 'invited';
  mfa_enabled: number;
  mfa_required: number;
  ends_at: number | null;
  reach: string;
}
export interface SessionRow {
  id: string;
  user_id: string;
  csrf: string;
  stage: 'mfa' | 'full';
  created: number;
  expires: number;
  seen: number;
  device: string;
  ip: string;
}
const USER_COLS = 'id,email,name,space_id,role,must_change,temp_until,status,mfa_enabled,mfa_required,ends_at,reach';

export const getUser = (app: App, id: string): UserRow | undefined => app.db.one<UserRow>(`SELECT ${USER_COLS} FROM users WHERE id=?`, id);

const deviceName = (ua: string): string => {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'A browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown system';
  return `${browser} on ${os}`;
};

/** True when this person must pass the second step before the session is fully open: they have it on, it is required of them, or they are an Admin or Support and the server requires it of those roles. */
export const needsSecondStep = (app: App, u: { mfa_enabled: number; mfa_required: number; role: string }): boolean =>
  !!u.mfa_enabled || !!u.mfa_required || (app.cfg.adminMfa && (u.role === 'Admin' || u.role === 'Support'));

/** A new session always gets a new token (rotation): the old cookie is never reused after sign-in or a change of role. */
export function startSession(
  app: App,
  userId: string,
  stage: 'mfa' | 'full',
  req: IncomingMessage,
): { token: string; csrf: string; maxAge: number } {
  const t = app.clock();
  const raw = token(32);
  const csrf = token(24);
  const maxAge = app.cfg.sessionHours * 3600;
  app.db.run('DELETE FROM sessions WHERE expires < ?', t);
  app.db.run(
    'INSERT INTO sessions(id,user_id,csrf,stage,created,expires,seen,device,ip) VALUES(?,?,?,?,?,?,?,?,?)',
    sha256(raw),
    userId,
    csrf,
    stage,
    t,
    t + maxAge * 1000,
    t,
    deviceName(req.headers['user-agent'] ?? ''),
    maskIp(clientIp(req, app.cfg)),
  );
  return { token: raw, csrf, maxAge };
}
export const sessionToken = (app: App, req: IncomingMessage): string | undefined => cookieValue(req, cookieName(app.cfg));

/**
 * Finds the session for a request. Both the absolute limit and the idle limit are checked here, on every request.
 * "passive" requests (a page asking if anything changed) do not move the idle clock, so an unattended page signs out (finding 6).
 */
export function readSession(app: App, raw: string | undefined, passive: boolean): { session: SessionRow; user: UserRow } | null {
  if (!raw) return null;
  const id = sha256(raw);
  const s = app.db.one<SessionRow>('SELECT * FROM sessions WHERE id=?', id);
  const t = app.clock();
  if (!s) return null;
  if (s.expires <= t || s.seen + app.cfg.idleMinutes * 60_000 <= t) {
    app.db.run('DELETE FROM sessions WHERE id=?', id);
    return null;
  }
  const user = getUser(app, s.user_id);
  if (!user || user.status !== 'active') return null;
  if (user.ends_at !== null && user.ends_at <= t) return null;
  if (!passive && t - s.seen > 5000) app.db.run('UPDATE sessions SET seen=? WHERE id=?', t, id);
  return { session: s, user };
}
export const endSession = (app: App, raw: string): void => {
  app.db.run('DELETE FROM sessions WHERE id=?', sha256(raw));
};
/** Ends every session of one person (password change, role change, switch off). Optionally keeps one. */
export const endUserSessions = (app: App, userId: string, keepId?: string): void => {
  app.db.run('DELETE FROM sessions WHERE user_id=? AND id<>?', userId, keepId ?? '');
};
