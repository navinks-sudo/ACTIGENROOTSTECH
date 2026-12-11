// A person's own account (sessions, passkeys, e-mail address, deletion), signing in with a passkey, single sign-on for an organisation,
// and the local mailbox. Every change is written to the audit log; secrets and links never are.
import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { sameOrigin } from '../server.ts';
import { z } from 'zod';
import { account } from '../../../shared/contract/account.ts';
import { auth, type Assertion } from '../../../shared/contract/auth.ts';
import { Email } from '../../../shared/schema.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { dummyHash, equal, open, seal, sha256, token, verifyPassword } from '../crypto.ts';
import { now } from '../db.ts';
import { cookieValue, HttpError, redirect, setCookie } from '../http.ts';
import { letter, mailMode, MAIL_OFF, notify, send } from '../mail.ts';
import type { Ctx, PubCtx, Routes } from '../router.ts';
import { endUserSessions, needsSecondStep, startSession } from '../session.ts';
import { checkIdToken, SocialError } from '../social/jwt.ts';
import { challengeOf, PasskeyError, verifyAssertion, verifyRegistration } from '../webauthn.ts';
import { keepAccount } from './auth.ts';

const OK = { ok: true as const };
const DAY = 86_400_000;
const GRACE_MS = 7 * DAY;
const CHALLENGE_MS = 5 * 60_000;
const SSO_MS = 10 * 60_000;
const SSO_COOKIE = 'actigen-sso';
const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());

interface Who {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  space_id: string | null;
  ends_at: number | null;
  must_change: number;
  mfa_enabled: number;
  mfa_required: number;
  email_verified: number;
  delete_after: number | null;
  pass_hash: string;
  password_usable: number;
}
const WHO =
  'id,email,name,role,status,space_id,ends_at,must_change,mfa_enabled,mfa_required,email_verified,delete_after,pass_hash,password_usable';
const who = (app: App, id: string): Who | undefined => app.db.one<Who>(`SELECT ${WHO} FROM users WHERE id=?`, id);
/** May this person open a session at all? */
const usable = (app: App, u: Who): boolean =>
  u.status === 'active' && !!u.email_verified && (u.ends_at === null || u.ends_at > app.clock());

/** The site a passkey belongs to. In local mode the page may be open at localhost or 127.0.0.1 (both are the app); browsers allow passkeys only on the name. */
function rp(app: App, req: IncomingMessage): { origin: string; rpId: string } {
  const o = req.headers.origin;
  const origin = typeof o === 'string' && sameOrigin(app.cfg, o) ? o : app.cfg.origin;
  return { origin, rpId: new URL(origin).hostname };
}
const tooMany = (app: App, key: string, max: number, windowMs: number): void => {
  if (!app.limiter.hit(key, max, windowMs))
    throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked', {
      retry_after: app.limiter.retryAfter(key, windowMs),
    });
};
const loopbackHost = (u: URL): boolean => ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname);

// ---- passkeys ----
function newChallenge(app: App, kind: 'register' | 'login', userId: string | null): string {
  const t = app.clock();
  app.db.run('DELETE FROM passkey_challenges WHERE expires < ?', t);
  const ch = token(32);
  app.db.run(
    'INSERT INTO passkey_challenges(challenge_hash,user_id,kind,expires) VALUES(?,?,?,?)',
    sha256(ch),
    userId,
    kind,
    t + CHALLENGE_MS,
  );
  return ch;
}
/** Takes a challenge we handed out, once. Returns it, or stops. */
function takeChallenge(app: App, clientDataJSON: string, kind: 'register' | 'login', userId: string | null): string {
  const ch = challengeOf(clientDataJSON);
  const gone = new HttpError(401, 'That passkey request has run out. Please try again.', 'passkey_expired');
  if (!ch) throw gone;
  const h = sha256(ch);
  const row = app.db.one<{ user_id: string | null; kind: string; expires: number }>(
    'SELECT user_id,kind,expires FROM passkey_challenges WHERE challenge_hash=?',
    h,
  );
  app.db.run('DELETE FROM passkey_challenges WHERE challenge_hash=?', h);
  if (!row || row.kind !== kind || row.expires < app.clock() || (userId !== null && row.user_id !== userId)) throw gone;
  return ch;
}
/** Checks a passkey sign-in. With `userId`, the passkey must be that person's. Returns the person it belongs to. */
function checkPasskey(app: App, req: IncomingMessage, a: Assertion, userId: string | null): string {
  const challenge = takeChallenge(app, a.clientDataJSON, 'login', null);
  const pk = app.db.one<{ user_id: string; public_key: string; alg: number; sign_count: number }>(
    'SELECT user_id,public_key,alg,sign_count FROM passkeys WHERE id=?',
    a.id,
  );
  const bad = new HttpError(401, 'That passkey was not accepted.', 'bad_login');
  if (!pk || (userId !== null && pk.user_id !== userId)) throw bad;
  try {
    const r = verifyAssertion(
      a,
      { publicKey: pk.public_key, alg: pk.alg, signCount: pk.sign_count },
      { ...rp(app, req), challenge, requireUv: true },
    );
    app.db.run('UPDATE passkeys SET sign_count=?, last_used=? WHERE id=?', r.signCount, now(), a.id);
  } catch (e) {
    if (e instanceof PasskeyError) throw bad;
    throw e;
  }
  return pk.user_id;
}

// ---- deletion ----
/** Removes accounts whose 7 days have passed, sign-ups never confirmed within 7 days, and old one-use values. Run at start and every hour. */
export function purgeAccounts(app: App): number {
  const t = app.clock();
  let n = 0;
  for (const u of app.db.all<{ id: string; space_id: string | null; role: string }>(
    'SELECT id,space_id,role FROM users WHERE delete_after IS NOT NULL AND delete_after<=?',
    t,
  )) {
    app.db.tx(() => {
      // The person's sign-in details are wiped and the row is kept as a name-less stub, so the history of the space stays readable.
      app.db.run(
        "UPDATE users SET email=?, name='Deleted person', status='disabled', pass_hash='!', password_usable=0, mfa_secret=NULL, mfa_enabled=0, recovery='[]', delete_after=NULL, news_opt_in=0 WHERE id=?",
        `deleted-${u.id}@deleted.invalid`,
        u.id,
      );
      for (const table of ['sessions', 'identities', 'passkeys', 'email_tokens', 'sso_identities', 'resets'])
        app.db.run(`DELETE FROM ${table} WHERE user_id=?`, u.id);
      if (u.space_id && !app.db.one("SELECT 1 AS x FROM users WHERE space_id=? AND status='active'", u.space_id))
        app.db.run("UPDATE spaces SET status='deleted' WHERE id=?", u.space_id);
      audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'account.deleted', rid: '' });
    });
    n++;
  }
  app.db.run('DELETE FROM users WHERE email_verified=0 AND space_id IS NULL AND created < ?', new Date(t - GRACE_MS).toISOString());
  app.db.run('DELETE FROM email_tokens WHERE expires < ?', t - GRACE_MS);
  app.db.run('DELETE FROM passkey_challenges WHERE expires < ?', t);
  app.db.run('DELETE FROM sso_flows WHERE created < ?', t - SSO_MS);
  return n;
}

// ---- single sign-on ----
const Discovery = z.object({ issuer: z.string(), authorization_endpoint: z.url(), token_endpoint: z.url(), jwks_uri: z.url() });
const TokenReply = z.object({ id_token: z.string().min(10) });
const ssoCallback = (app: App): string => `${app.cfg.origin}/api/auth/sso/callback`;
/** An address the server may call for single sign-on: https, or plain http to this computer outside production. */
function ssoUrlOk(app: App, raw: string): boolean {
  const u = URL.parse(raw);
  if (!u || u.username || u.password) return false;
  return u.protocol === 'https:' || (u.protocol === 'http:' && app.cfg.env !== 'production' && loopbackHost(u));
}
const trim = (s: string): string => s.replace(/\/+$/, '');
async function discover(app: App, issuer: string): Promise<z.infer<typeof Discovery>> {
  const res = await fetch(`${trim(issuer)}/.well-known/openid-configuration`, {
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new SocialError('provider_error', `discovery answered ${res.status}`);
  const d = Discovery.parse(await res.json());
  if (trim(d.issuer) !== trim(issuer)) throw new SocialError('provider_error', 'discovery names another issuer');
  if (![d.authorization_endpoint, d.token_endpoint, d.jwks_uri].every((u) => ssoUrlOk(app, u)))
    throw new SocialError('provider_error', 'discovery gives an address that is not allowed');
  return d;
}
interface SsoRow {
  space_id: string;
  issuer: string;
  client_id: string;
  client_secret: string;
  domain: string;
}

async function ssoBack(c: PubCtx, q: { code?: string | undefined; state?: string | undefined; error?: string | undefined }): Promise<void> {
  const { app } = c;
  const clear = `${SSO_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/auth/sso; Max-Age=0${app.cfg.cookieSecure ? '; Secure' : ''}`;
  const stop = (why: string, space: string | null, detail: string): void => {
    audit(app.db, { space, actor: null, role: null, action: 'sso.failed', detail: { reason: why, why: detail }, rid: c.rid });
    redirect(c.res, app.cfg, `/signin?sso=${why}`, [clear]);
  };
  if (!app.limiter.hit(`sso:back:${c.ip}`, 60, 60_000)) return stop('busy', null, 'rate limited');
  if (!q.state) return stop('expired', null, 'no state');
  const flow = app.db.one<{ state_hash: string; space_id: string; verifier: string; nonce: string; bind_hash: string; created: number }>(
    'SELECT * FROM sso_flows WHERE state_hash=?',
    sha256(q.state),
  );
  if (flow) app.db.run('DELETE FROM sso_flows WHERE state_hash=?', flow.state_hash); // one use
  if (!flow || app.clock() - flow.created > SSO_MS) return stop('expired', null, 'state unknown or old');
  const binder = cookieValue(c.req, SSO_COOKIE);
  if (!binder || !equal(sha256(binder), flow.bind_hash)) return stop('expired', flow.space_id, 'not started in this browser');
  if (q.error)
    return stop(q.error === 'access_denied' ? 'cancelled' : 'failed', flow.space_id, `provider answered ${q.error.slice(0, 40)}`);
  const cfg = app.db.one<SsoRow>('SELECT * FROM sso_configs WHERE space_id=?', flow.space_id);
  if (!cfg || !q.code) return stop('failed', flow.space_id, 'no setup or no code');
  let claims: Record<string, unknown>;
  try {
    const d = await discover(app, cfg.issuer);
    const res = await fetch(d.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: q.code,
        redirect_uri: ssoCallback(app),
        client_id: cfg.client_id,
        client_secret: open(app.cfg.dataKey, cfg.client_secret),
        code_verifier: open(app.cfg.dataKey, flow.verifier),
      }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    if (!res.ok) throw new SocialError('provider_error', `token answered ${res.status}`);
    const tok = TokenReply.parse(await res.json());
    claims = await checkIdToken(tok.id_token, {
      jwks: d.jwks_uri,
      issuer: (iss) => trim(iss) === trim(cfg.issuer),
      audience: cfg.client_id,
      nonce: flow.nonce,
      now: app.clock(),
    });
  } catch (e) {
    return stop(
      'failed',
      flow.space_id,
      e instanceof SocialError ? e.detail : `request failed (${e instanceof Error ? e.name : 'unknown'})`,
    );
  }
  const subject = String(claims.sub);
  const mail = Email.safeParse(claims.email);
  const email = mail.success ? mail.data : '';
  const linked = app.db.one<{ user_id: string }>(
    'SELECT user_id FROM sso_identities WHERE space_id=? AND subject=?',
    cfg.space_id,
    subject,
  );
  let userId = linked?.user_id;
  if (!userId) {
    // The organisation's service speaks for its own domain only, and only for people the Admin has already let into the space.
    if (!email || email.split('@')[1] !== cfg.domain.toLowerCase()) return stop('wrong_domain', cfg.space_id, 'address outside the domain');
    const u = app.db.one<{ id: string }>('SELECT id FROM users WHERE email=? AND space_id=?', email, cfg.space_id);
    if (!u) return stop('no_account', cfg.space_id, 'no account in this space');
    userId = u.id;
    app.db.run('INSERT INTO sso_identities(space_id,subject,user_id,created) VALUES(?,?,?,?)', cfg.space_id, subject, userId, now());
  }
  const u = who(app, userId);
  if (!u || !usable(app, u) || u.space_id !== cfg.space_id) return stop('blocked', cfg.space_id, 'account cannot sign in');
  keepAccount(c, u);
  const stage = needsSecondStep(app, u) ? 'mfa' : 'full';
  const s = startSession(app, u.id, stage, c.req);
  app.db.run('UPDATE users SET last_seen=? WHERE id=?', app.clock(), u.id);
  audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'sso.login', detail: { stage }, rid: c.rid });
  redirect(c.res, app.cfg, '/app/home', [setCookie(app.cfg, s.token, s.maxAge), clear]);
}

/** Proof that it is really the owner, for deleting the account: the password, or a passkey sign-in made just now. */
async function recheck(c: Ctx, i: { password?: string | undefined; passkey?: Assertion | undefined }): Promise<void> {
  const { app, user } = c;
  tooMany(app, `recheck:${user.id}`, app.cfg.loginTries, app.cfg.loginWindowMs);
  if (i.passkey) {
    checkPasskey(app, c.req, i.passkey, user.id);
  } else {
    const u = who(app, user.id);
    const good = await verifyPassword(i.password ?? '', u?.password_usable ? u.pass_hash : await dummyHash);
    if (!i.password || !good || !u?.password_usable) throw new HttpError(401, 'That password is not right.', 'bad_login');
  }
  app.limiter.undo(`recheck:${user.id}`);
}

export function accountRoutes(r: Routes): void {
  // ---- where I am signed in ----
  r.add(account.sessions, { guard: { self: true } }, async (c) => ({
    sessions: c.app.db
      .all<{ id: string; device: string; ip: string; created: number; seen: number }>(
        'SELECT id,device,ip,created,seen FROM sessions WHERE user_id=? AND expires>? ORDER BY seen DESC LIMIT 100',
        c.user.id,
        c.app.clock(),
      )
      .map((s) => ({
        id: s.id,
        device: s.device,
        ip: s.ip,
        created: iso(s.created) ?? '',
        seen: iso(s.seen) ?? '',
        current: s.id === c.session.id,
      })),
  }));
  r.add(account.endSession, { guard: { self: true } }, async (c) => {
    const n = c.app.db.run('DELETE FROM sessions WHERE id=? AND user_id=?', c.params.id ?? '', c.user.id);
    if (n === 0) throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.user.space_id,
      actor: c.user.id,
      role: c.user.role,
      action: 'session.ended',
      target: c.user.id,
      rid: c.rid,
    });
    return OK;
  });
  r.add(account.endOthers, { guard: { self: true } }, async (c) => {
    const ended = c.app.db.run('DELETE FROM sessions WHERE user_id=? AND id<>?', c.user.id, c.session.id);
    audit(c.app.db, {
      space: c.user.space_id,
      actor: c.user.id,
      role: c.user.role,
      action: 'session.ended_others',
      detail: { ended },
      rid: c.rid,
    });
    return { ended };
  });

  // ---- passkeys ----
  r.add(account.passkeys, { guard: { self: true } }, async (c) => ({
    passkeys: c.app.db
      .all<{ id: string; name: string; created: string; last_used: string | null }>(
        'SELECT id,name,created,last_used FROM passkeys WHERE user_id=? ORDER BY created',
        c.user.id,
      )
      .map((p) => ({ id: p.id, name: p.name, created: p.created, lastUsed: p.last_used })),
  }));
  r.add(account.passkeyStart, { guard: { self: true } }, async (c) => {
    tooMany(c.app, `passkey:add:${c.user.id}`, 20, 3600_000);
    return {
      challenge: newChallenge(c.app, 'register', c.user.id),
      rpId: rp(c.app, c.req).rpId,
      rpName: 'ACTIGEN',
      userId: Buffer.from(c.user.id).toString('base64url'),
      userName: c.user.email,
      displayName: c.user.name,
      exclude: c.app.db.all<{ id: string }>('SELECT id FROM passkeys WHERE user_id=?', c.user.id).map((p) => p.id),
      timeout: CHALLENGE_MS,
    };
  });
  r.add(account.passkeyAdd, { guard: { self: true } }, async (c, i) => {
    const { app, user } = c;
    const challenge = takeChallenge(app, i.clientDataJSON, 'register', user.id);
    let pk;
    try {
      pk = verifyRegistration(i, { ...rp(app, c.req), challenge, requireUv: true });
    } catch (e) {
      if (e instanceof PasskeyError) throw new HttpError(400, 'That passkey could not be added. Please try again.', 'passkey_refused');
      throw e;
    }
    if ((app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM passkeys WHERE user_id=?', user.id)?.n ?? 0) >= 20)
      throw new HttpError(400, 'You have 20 passkeys already. Remove one first.', 'too_many');
    if (app.db.one('SELECT 1 AS x FROM passkeys WHERE id=?', pk.id)) throw new HttpError(409, 'This passkey is already added.', 'exists');
    app.db.run(
      'INSERT INTO passkeys(id,user_id,public_key,alg,sign_count,name,created) VALUES(?,?,?,?,?,?,?)',
      pk.id,
      user.id,
      pk.publicKey,
      pk.alg,
      pk.signCount,
      i.name,
      now(),
    );
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'passkey.added', target: i.name, rid: c.rid });
    await notify(
      app,
      letter(user.email, 'A passkey was added to your ACTIGEN account', [
        `A passkey named "${i.name}" can now sign in to your account.`,
        'If this was not you, sign in, remove it in Settings, and change your password.',
      ]),
    );
    return { id: pk.id };
  });
  r.add(account.passkeyRename, { guard: { self: true } }, async (c, i) => {
    if (c.app.db.run('UPDATE passkeys SET name=? WHERE id=? AND user_id=?', i.name, c.params.id ?? '', c.user.id) === 0)
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, { space: c.user.space_id, actor: c.user.id, role: c.user.role, action: 'passkey.renamed', target: i.name, rid: c.rid });
    return OK;
  });
  r.add(account.passkeyRemove, { guard: { self: true } }, async (c) => {
    const { app, user } = c;
    const pk = app.db.one<{ name: string }>('SELECT name FROM passkeys WHERE id=? AND user_id=?', c.params.id ?? '', user.id);
    if (!pk) throw new HttpError(404, 'Not found.', 'not_found');
    const others =
      (app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM passkeys WHERE user_id=?', user.id)?.n ?? 0) -
      1 +
      (app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM identities WHERE user_id=?', user.id)?.n ?? 0) +
      (who(app, user.id)?.password_usable ?? 0);
    if (others < 1) throw new HttpError(400, 'This is your only way to sign in. Add another way first.', 'last_method');
    app.db.run('DELETE FROM passkeys WHERE id=? AND user_id=?', c.params.id ?? '', user.id);
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'passkey.removed', target: pk.name, rid: c.rid });
    return OK;
  });

  // ---- signing in with a passkey ----
  r.pub(auth.passkeyOptions, async (c) => {
    tooMany(c.app, `passkey:opt:${c.ip}`, 60, 60_000);
    return { challenge: newChallenge(c.app, 'login', null), rpId: rp(c.app, c.req).rpId, timeout: CHALLENGE_MS };
  });
  r.pub(auth.passkeyLogin, async (c, i) => {
    const { app } = c;
    tooMany(app, `passkey:ip:${c.ip}`, app.cfg.loginTries * 4, app.cfg.loginWindowMs);
    const userId = checkPasskey(app, c.req, i, null);
    const u = who(app, userId);
    if (!u || !usable(app, u)) throw new HttpError(401, 'That passkey was not accepted.', 'bad_login');
    keepAccount(c, u);
    // The device was unlocked (fingerprint, face or PIN) and holds the key: that is two steps in one, so no code is asked for.
    const s = startSession(app, u.id, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    app.db.run('UPDATE users SET last_seen=? WHERE id=?', app.clock(), u.id);
    audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'login', detail: { how: 'passkey' }, rid: c.rid });
    return { stage: 'full' as const, mustChange: !!u.must_change };
  });

  // ---- e-mail address ----
  r.add(account.emailStart, { guard: { self: true } }, async (c, i) => {
    const { app, user } = c;
    if (mailMode(app) === 'off') throw new HttpError(503, MAIL_OFF, 'mail_off');
    tooMany(app, `email:${user.id}`, app.cfg.loginTries, app.cfg.loginWindowMs);
    const u = who(app, user.id);
    const good = await verifyPassword(i.password, u?.password_usable ? u.pass_hash : await dummyHash);
    if (!u?.password_usable)
      throw new HttpError(400, 'Your account has no password. Set one with "Forgot your password?" first.', 'no_password');
    if (!good) throw new HttpError(401, 'That password is not right.', 'bad_login');
    if (i.email === u.email) throw new HttpError(400, 'That is your address now.', 'same_email');
    // Taken by someone else: the same answer, and nothing is sent, so this does not tell who has an account.
    if (!app.db.one('SELECT 1 AS x FROM users WHERE email=?', i.email)) {
      const t = token(32);
      app.db.run("DELETE FROM email_tokens WHERE user_id=? AND kind='change'", u.id);
      app.db.run(
        "INSERT INTO email_tokens(token_hash,user_id,kind,email,expires,created) VALUES(?,?,'change',?,?,?)",
        sha256(t),
        u.id,
        i.email,
        app.clock() + DAY,
        app.clock(),
      );
      await send(
        app,
        letter(
          i.email,
          'Confirm your new e-mail for ACTIGEN',
          [
            'Please confirm this address to move your ACTIGEN account to it. The link works once, for 24 hours.',
            'If you did not ask for this, do nothing.',
          ],
          { label: 'Use this address', url: `${app.cfg.origin}/email/${t}` },
        ),
      );
      await notify(
        app,
        letter(u.email, 'A change of e-mail address was asked for your ACTIGEN account', [
          `Someone signed in to your account asked to move it to ${i.email}. Nothing changes until that address confirms.`,
          'If this was not you, change your password now.',
        ]),
      );
    }
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'email.change_asked', rid: c.rid });
    return OK;
  });
  r.pub(account.emailConfirm, async (c, i) => {
    const { app } = c;
    tooMany(app, `email:confirm:${c.ip}`, 20, 3600_000);
    const h = sha256(i.token);
    const row = app.db.one<{ user_id: string; email: string; expires: number }>(
      "SELECT user_id,email,expires FROM email_tokens WHERE token_hash=? AND kind='change'",
      h,
    );
    const ended = new HttpError(400, 'This link has ended. Ask for a new one in Settings.', 'link_ended');
    if (!row || row.expires < app.clock()) throw ended;
    const u = who(app, row.user_id);
    if (!u || u.status !== 'active') throw ended;
    app.db.tx(() => {
      if (app.db.run("DELETE FROM email_tokens WHERE user_id=? AND kind='change'", u.id) === 0) throw ended;
      if (app.db.one('SELECT 1 AS x FROM users WHERE email=?', row.email))
        throw new HttpError(409, 'That address now belongs to another account.', 'exists');
      app.db.run('UPDATE users SET email=?, email_verified=1 WHERE id=?', row.email, u.id);
      endUserSessions(app, u.id);
      audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'email.changed', rid: c.rid });
    });
    await notify(
      app,
      letter(u.email, 'Your ACTIGEN e-mail address was changed', [
        `Your ACTIGEN account now uses ${row.email}. This address no longer signs in.`,
        'If this was not you, contact your administrator at once.',
      ]),
    );
    return OK;
  });

  // ---- deleting the account ----
  r.add(account.remove, { guard: { self: true } }, async (c, i) => {
    const { app, user } = c;
    if (!i.password && !i.passkey) throw new HttpError(400, 'Confirm with your password or a passkey.', 'recheck');
    await recheck(c, i);
    if (user.role === 'Admin' && user.space_id) {
      const others = app.db.one<{ n: number; admins: number }>(
        "SELECT COUNT(*) AS n, SUM(role='Admin') AS admins FROM users WHERE space_id=? AND id<>? AND status='active' AND role<>'Guest'",
        user.space_id,
        user.id,
      );
      if ((others?.n ?? 0) > 0 && !others?.admins)
        throw new HttpError(
          409,
          'Other people use this workspace and you are its only Admin. Make someone else an Admin first, then delete your account.',
          'hand_over',
        );
    }
    const after = app.clock() + GRACE_MS;
    app.db.run('UPDATE users SET delete_after=? WHERE id=?', after, user.id);
    endUserSessions(app, user.id);
    c.headers['Set-Cookie'] = setCookie(app.cfg, '', 0);
    audit(app.db, {
      space: user.space_id,
      actor: user.id,
      role: user.role,
      action: 'account.delete_asked',
      detail: { after: iso(after) },
      rid: c.rid,
    });
    await notify(
      app,
      letter(
        user.email,
        'Your ACTIGEN account will be deleted',
        [
          `Your account will be deleted on ${new Date(after).toUTCString()}.`,
          'To keep it, just sign in before then. After that day, your sign-in and your personal details are removed for good.',
        ],
        { label: 'Keep my account', url: `${app.cfg.origin}/signin` },
      ),
    );
    return { after: iso(after) ?? '' };
  });

  // ---- single sign-on: the Admin's setup ----
  const ssoGuard = { guard: { platform: 'roles.manage', action: 'admin' } } as const;
  r.add(account.sso, ssoGuard, async (c) => {
    const row = c.app.db.one<SsoRow & { updated: string }>('SELECT * FROM sso_configs WHERE space_id=?', c.spaceId);
    return {
      config: row ? { issuer: row.issuer, clientId: row.client_id, domain: row.domain, secretSaved: true, updated: row.updated } : null,
      callback: ssoCallback(c.app),
    };
  });
  r.add(account.ssoSave, ssoGuard, async (c, i) => {
    const { app } = c;
    if (!ssoUrlOk(app, i.issuer)) throw new HttpError(400, 'The issuer address must start with https://.', 'bad_issuer');
    const domain = i.domain.toLowerCase();
    const taken = app.db.one<{ space_id: string }>('SELECT space_id FROM sso_configs WHERE domain=?', domain);
    if (taken && taken.space_id !== c.spaceId) throw new HttpError(409, 'Another organisation already uses this domain.', 'domain_taken');
    const old = app.db.one<{ client_secret: string }>('SELECT client_secret FROM sso_configs WHERE space_id=?', c.spaceId);
    const secret = i.clientSecret ? seal(app.cfg.dataKey, i.clientSecret) : old?.client_secret;
    if (!secret) throw new HttpError(400, 'Give the client secret.', 'secret');
    try {
      await discover(app, i.issuer);
    } catch {
      throw new HttpError(400, 'That issuer could not be reached or did not describe itself. Check the address.', 'discovery');
    }
    app.db.run(
      'INSERT OR REPLACE INTO sso_configs(space_id,issuer,client_id,client_secret,domain,updated_by,updated) VALUES(?,?,?,?,?,?,?)',
      c.spaceId,
      trim(i.issuer),
      i.clientId,
      secret,
      domain,
      c.user.id,
      now(),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'sso.saved',
      detail: { issuer: trim(i.issuer), domain, secretChanged: !!i.clientSecret },
      rid: c.rid,
    });
    return OK;
  });
  r.add(account.ssoRemove, ssoGuard, async (c) => {
    if (c.app.db.run('DELETE FROM sso_configs WHERE space_id=?', c.spaceId) === 0) throw new HttpError(404, 'Not found.', 'not_found');
    c.app.db.run('DELETE FROM sso_identities WHERE space_id=?', c.spaceId);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'sso.removed', rid: c.rid });
    return OK;
  });

  // ---- single sign-on: signing in ----
  r.pub(account.ssoStart, async (c, i) => {
    const { app } = c;
    tooMany(app, `sso:start:${c.ip}`, 30, 60_000);
    const cfg = app.db.one<SsoRow>('SELECT * FROM sso_configs WHERE domain=?', i.email.split('@')[1] ?? '');
    if (!cfg) throw new HttpError(404, 'Single sign-on is not set up for this address. Sign in with your password instead.', 'sso_none');
    let d;
    try {
      d = await discover(app, cfg.issuer);
    } catch {
      throw new HttpError(502, 'Your organisation’s sign-in service did not answer. Try again in a minute.', 'sso_down');
    }
    const t = app.clock();
    app.db.run('DELETE FROM sso_flows WHERE created < ?', t - SSO_MS);
    const state = token(24);
    const verifier = token(32);
    const nonce = token(16);
    const binder = token(24);
    app.db.run(
      'INSERT INTO sso_flows(state_hash,space_id,verifier,nonce,bind_hash,created) VALUES(?,?,?,?,?,?)',
      sha256(state),
      cfg.space_id,
      seal(app.cfg.dataKey, verifier),
      nonce,
      sha256(binder),
      t,
    );
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: cfg.client_id,
      redirect_uri: ssoCallback(app),
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      login_hint: i.email,
    });
    c.headers['Set-Cookie'] =
      `${SSO_COOKIE}=${binder}; HttpOnly; SameSite=Lax; Path=/api/auth/sso; Max-Age=${SSO_MS / 1000}${app.cfg.cookieSecure ? '; Secure' : ''}`;
    return { url: `${d.authorization_endpoint}${d.authorization_endpoint.includes('?') ? '&' : '?'}${q.toString()}` };
  });
  r.pub(
    account.ssoBack,
    async (c, i) => {
      await ssoBack(c, i);
      return OK;
    },
    { raw: true },
  );

  // ---- the local mailbox ----
  r.pub(account.devMail, async (c) => {
    if (c.app.cfg.env === 'production' || mailMode(c.app) !== 'outbox') throw new HttpError(404, 'Not found.', 'not_found');
    return {
      messages: c.app.db
        .all<{ id: number; recipient: string; subject: string; text: string; at: string }>(
          'SELECT id,recipient,subject,text,at FROM mail_outbox ORDER BY id DESC LIMIT 100',
        )
        .map((m) => ({ id: m.id, to: m.recipient, subject: m.subject, text: m.text, at: m.at })),
    };
  });
}
