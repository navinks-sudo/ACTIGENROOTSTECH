// Social sign-in: Google, Microsoft, Apple, Facebook.
// Rules this file keeps:
//  - A login from a provider is matched to a person only by the provider's own subject id, and an e-mail address counts only when the provider says it is confirmed.
//  - A confirmed e-mail that belongs to an existing account never signs in by itself: the owner proves it (password), then the login is linked.
//  - Platform staff and existing administrators (made with a password) cannot use social sign-in at all.
//  - A new person who comes this way creates their own workspace and is its first administrator.
import { Provider, social, type SocialFail } from '../../../shared/contract/social.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { dummyHash, hashPassword, sha256, token, verifyPassword } from '../crypto.ts';
import { createSpace } from '../accounts.ts';
import { newId, now } from '../db.ts';
import { cookieValue, HttpError, readForm, redirect, setCookie, SOCIAL_COOKIE, socialCookie } from '../http.ts';
import type { PubCtx, Routes } from '../router.ts';
import { needsSecondStep, readSession, sessionToken, startSession } from '../session.ts';
import { begin, finish, PENDING_MS, type Identity } from '../social/flow.ts';
import { SocialError } from '../social/jwt.ts';
import { resolve } from '../social/providers.ts';
import { keepAccount } from './auth.ts';

const OK = { ok: true as const };
const BIND_SECONDS = 900;
const COLS = 'id,email,name,role,status,ends_at,origin,pass_hash,password_usable,mfa_enabled,mfa_required,space_id,delete_after';
interface Row {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  ends_at: number | null;
  origin: string;
  pass_hash: string;
  password_usable: number;
  mfa_enabled: number;
  mfa_required: number;
  space_id: string | null;
  delete_after: number | null;
}
interface Pending {
  bind_hash: string;
  provider: string;
  subject: string;
  email: string;
  name: string;
  kind: 'new' | 'link';
  user_id: string | null;
  created: number;
}

const providerOf = (name: string | undefined): Provider => {
  const r = Provider.safeParse(name);
  if (!r.success) throw new HttpError(404, 'Not found.', 'not_found');
  return r.data;
};
const clear = (c: PubCtx, p: Provider): string => socialCookie(c.app.cfg, '', 0, p === 'apple');
const expired = (): HttpError => new HttpError(409, 'That sign-in has run out. Please start again.', 'expired');

/** Where a person who is already signed in lands after trying to link a login; everyone else goes to sign-in. */
const landing = (c: PubCtx): string => {
  const s = readSession(c.app, sessionToken(c.app, c.req), true);
  return s && s.session.stage === 'full' ? '/app/settings' : '/signin';
};
/** Sends the person back to a screen with a plain reason in the address. */
function stop(c: PubCtx, p: Provider, why: SocialFail): void {
  const q = new URLSearchParams({ social: why, p });
  redirect(c.res, c.app.cfg, `${landing(c)}?${q.toString()}`, [clear(c, p)]);
}
function failed(c: PubCtx, p: Provider, why: SocialFail, who: Row | null, detail: string): void {
  audit(c.app.db, {
    space: who?.space_id ?? null,
    actor: who?.id ?? null,
    role: who?.role ?? null,
    action: 'social.failed',
    target: p,
    detail: { reason: why, why: detail },
    rid: c.rid,
  });
  stop(c, p, why);
}

/** May this account use social sign-in? Not if it is switched off, ended, platform staff, a guest, or an administrator made with a password. */
function allowed(app: App, u: Row): boolean {
  if (u.status !== 'active' || (u.ends_at !== null && u.ends_at <= app.clock())) return false;
  const kind = app.db.one<{ kind: string }>('SELECT kind FROM roles WHERE key=?', u.role)?.kind;
  if (kind === 'support' || kind === 'guest' || u.role === 'Support') return false;
  return u.role !== 'Admin' || u.origin === 'social';
}
const byId = (app: App, id: string): Row | undefined => app.db.one<Row>(`SELECT ${COLS} FROM users WHERE id=?`, id);

/** Opens a session the same way the password sign-in does: the second step is asked for when this person has it or the rules require it. */
function open(c: PubCtx, u: Row): { stage: 'mfa' | 'full'; cookie: string } {
  const stage = needsSecondStep(c.app, u) ? 'mfa' : 'full';
  const s = startSession(c.app, u.id, stage, c.req);
  c.app.db.run('UPDATE users SET last_seen=? WHERE id=?', c.app.clock(), u.id);
  return { stage, cookie: setCookie(c.app.cfg, s.token, s.maxAge) };
}

function waiting(c: PubCtx): Pending {
  const b = cookieValue(c.req, SOCIAL_COOKIE);
  if (!b) throw expired();
  const row = c.app.db.one<Pending>('SELECT * FROM social_pending WHERE bind_hash=?', sha256(b));
  if (!row || c.app.clock() - row.created > PENDING_MS) throw expired();
  return row;
}
const slow = (c: PubCtx, key: string, max: number): void => {
  if (!c.app.limiter.hit(key, max, 60_000))
    throw new HttpError(429, 'Too many tries. Wait a minute and try again.', 'rate_limited', {
      retry_after: c.app.limiter.retryAfter(key, 60_000),
    });
};

async function availability(app: App): Promise<{ google: boolean; microsoft: boolean; apple: boolean; facebook: boolean }> {
  const on = async (p: Provider): Promise<boolean> => (await resolve(app, p)) !== null;
  return { google: await on('google'), microsoft: await on('microsoft'), apple: await on('apple'), facebook: await on('facebook') };
}

/** The person is back from the provider (by address, or by Apple's form post). */
async function comeBack(
  c: PubCtx,
  p: Provider,
  q: { code?: string | undefined; state?: string | undefined; error?: string | undefined },
): Promise<void> {
  const { app } = c;
  if (!app.limiter.hit(`social:back:${c.ip}`, 60, 60_000)) return stop(c, p, 'busy');
  let done;
  try {
    done = await finish(app, p, q, cookieValue(c.req, SOCIAL_COOKIE));
  } catch (e) {
    if (!(e instanceof SocialError)) throw e;
    return failed(c, p, e.code, null, e.detail);
  }
  settle(c, p, done.identity, done.linkUser, done.bindHash);
}

function settle(c: PubCtx, p: Provider, id: Identity, linkUser: string | null, bindHash: string): void {
  const { app } = c;
  const have = app.db.one<{ user_id: string }>('SELECT user_id FROM identities WHERE provider=? AND subject=?', p, id.subject);
  if (linkUser) {
    // Adding a login from Settings: being signed in is the proof.
    const s = readSession(app, sessionToken(app, c.req), true);
    if (!s || s.session.stage !== 'full' || s.user.id !== linkUser) return failed(c, p, 'expired', null, 'link by someone else');
    if (have && have.user_id !== linkUser) return failed(c, p, 'taken', byId(app, linkUser) ?? null, 'login belongs to another account');
    if (!have) {
      app.db.run(
        'INSERT INTO identities(provider,subject,user_id,email,created) VALUES(?,?,?,?,?)',
        p,
        id.subject,
        linkUser,
        id.email,
        now(),
      );
      audit(app.db, {
        space: s.user.space_id,
        actor: linkUser,
        role: s.user.role,
        action: 'social.link',
        target: p,
        detail: { proof: 'signed in' },
        rid: c.rid,
      });
    }
    return redirect(c.res, app.cfg, `/app/settings?${new URLSearchParams({ social: 'linked', p }).toString()}`, [clear(c, p)]);
  }
  if (have) {
    const u = byId(app, have.user_id);
    if (!u || !allowed(app, u)) return failed(c, p, 'blocked', u ?? null, 'account may not use social sign-in');
    app.db.run('UPDATE identities SET last_used=? WHERE provider=? AND subject=?', now(), p, id.subject);
    keepAccount(c, u);
    const s = open(c, u);
    audit(app.db, {
      space: u.space_id,
      actor: u.id,
      role: u.role,
      action: 'social.login',
      target: p,
      detail: { stage: s.stage },
      rid: c.rid,
    });
    return redirect(c.res, app.cfg, '/app/home', [s.cookie, clear(c, p)]);
  }
  if (!id.emailVerified) return failed(c, p, 'unverified', null, 'e-mail not confirmed by the provider');
  // A sign-up that was never confirmed proves nothing; the provider has confirmed this address, so the waiting sign-up gives way.
  app.db.run('DELETE FROM users WHERE email=? AND email_verified=0 AND space_id IS NULL', id.email);
  const u = app.db.one<Row>(`SELECT ${COLS} FROM users WHERE email=?`, id.email);
  if (u && !allowed(app, u)) return failed(c, p, 'blocked', u, 'account may not use social sign-in');
  app.db.run(
    'INSERT OR REPLACE INTO social_pending(bind_hash,provider,subject,email,name,kind,user_id,created) VALUES(?,?,?,?,?,?,?,?)',
    bindHash,
    p,
    id.subject,
    id.email,
    id.name,
    u ? 'link' : 'new',
    u?.id ?? null,
    app.clock(),
  );
  redirect(c.res, app.cfg, '/signin/social');
}

export function socialRoutes(r: Routes): void {
  r.pub(social.providers, async (c) => availability(c.app));

  r.pub(
    social.start,
    async (c, i) => {
      const p = providerOf(c.params.provider);
      if (!c.app.limiter.hit(`social:start:${c.ip}`, 30, 60_000)) {
        stop(c, p, 'busy');
        return OK;
      }
      let linkUser: string | null = null;
      if (i.link) {
        const s = readSession(c.app, sessionToken(c.app, c.req), true);
        if (!s || s.session.stage !== 'full') {
          redirect(c.res, c.app.cfg, '/signin');
          return OK;
        }
        linkUser = s.user.id;
      }
      try {
        const { url, binder } = await begin(c.app, p, linkUser);
        redirect(c.res, c.app.cfg, url, [socialCookie(c.app.cfg, binder, BIND_SECONDS, p === 'apple')]);
      } catch (e) {
        if (!(e instanceof SocialError)) throw e;
        failed(c, p, 'provider_error', null, e.detail);
      }
      return OK;
    },
    { raw: true },
  );

  r.pub(
    social.back,
    async (c, i) => {
      await comeBack(c, providerOf(c.params.provider), i);
      return OK;
    },
    { raw: true },
  );
  r.pub(
    social.backPost,
    async (c) => {
      const f = await readForm(c.req);
      await comeBack(c, 'apple', {
        code: f.get('code') ?? undefined,
        state: f.get('state') ?? undefined,
        error: f.get('error') ?? undefined,
      });
      return OK;
    },
    { raw: true, crossSite: true },
  );

  r.pub(social.pending, async (c) => {
    const w = waiting(c);
    return { kind: w.kind, provider: providerOf(w.provider), email: w.email, name: w.name };
  });

  r.pub(social.cancel, async (c) => {
    const b = cookieValue(c.req, SOCIAL_COOKIE);
    if (b) c.app.db.run('DELETE FROM social_pending WHERE bind_hash=?', sha256(b));
    c.headers['Set-Cookie'] = socialCookie(c.app.cfg, '', 0);
    return OK;
  });

  // A brand-new person: says what they will use ACTIGEN for, agrees to the terms, and becomes the first administrator of their own workspace.
  r.pub(social.create, async (c, i) => {
    const { app } = c;
    slow(c, `social:new:${c.ip}`, 10);
    const w = waiting(c);
    if (w.kind !== 'new') throw expired();
    const org = i.orgName?.trim() ?? '';
    if (i.accountType !== 'individual' && !org) throw new HttpError(400, 'Please give your organisation a name.', 'org_name');
    const hash = await hashPassword(token(24)); // nobody knows it: this account signs in with the provider
    const userId = newId();
    app.db.tx(() => {
      if (
        app.db.one('SELECT 1 AS x FROM users WHERE email=?', w.email) ||
        app.db.one('SELECT 1 AS x FROM identities WHERE provider=? AND subject=?', w.provider, w.subject)
      )
        throw new HttpError(409, 'There is already an account for this e-mail address.', 'exists');
      const space = createSpace(app, { name: i.accountType === 'individual' ? w.name : org, accountType: i.accountType });
      app.db.run(
        'INSERT INTO users(id,email,name,space_id,role,pass_hash,must_change,mfa_required,origin,password_usable,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        userId,
        w.email,
        w.name,
        space,
        'Admin',
        hash,
        0,
        0,
        'social',
        0,
        now(),
      );
      app.db.run(
        'INSERT INTO identities(provider,subject,user_id,email,created) VALUES(?,?,?,?,?)',
        w.provider,
        w.subject,
        userId,
        w.email,
        now(),
      );
      app.db.run('DELETE FROM social_pending WHERE bind_hash=?', w.bind_hash);
      audit(app.db, { space, actor: userId, role: 'Admin', action: 'user.created', target: userId, rid: c.rid });
      audit(app.db, {
        space,
        actor: userId,
        role: 'Admin',
        action: 'social.signup',
        target: w.provider,
        detail: { accountType: i.accountType, termsAccepted: true },
        rid: c.rid,
      });
    });
    const u = byId(app, userId);
    if (!u) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    const s = open(c, u);
    c.headers['Set-Cookie'] = [s.cookie, socialCookie(app.cfg, '', 0, w.provider === 'apple')];
    return { stage: s.stage, accountType: i.accountType };
  });

  // The owner of an existing account proves it with the password (the same tries and lock as sign-in), and the login is linked.
  r.pub(social.link, async (c, i) => {
    const { app } = c;
    const w = waiting(c);
    if (w.kind !== 'link' || !w.user_id) throw expired();
    const u = byId(app, w.user_id);
    if (!u || !allowed(app, u)) throw new HttpError(403, 'This account cannot sign in this way.', 'blocked');
    const tries = app.cfg.loginTries;
    const win = app.cfg.loginWindowMs;
    const keys = [`login:pair:${u.email}|${c.ip}`, `login:mail:${u.email}`, `login:ip:${c.ip}`];
    const ok = [
      app.limiter.hit(keys[0] ?? '', tries, win),
      app.limiter.hit(keys[1] ?? '', tries * 5, win),
      app.limiter.hit(keys[2] ?? '', tries * 4, win),
    ];
    if (ok.includes(false))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked', {
        retry_after: app.limiter.retryAfter(keys[0] ?? '', win),
      });
    const good = await verifyPassword(i.password, u.password_usable ? u.pass_hash : await dummyHash);
    if (!good || !u.password_usable) {
      audit(app.db, {
        space: u.space_id,
        actor: u.id,
        role: u.role,
        action: 'social.failed',
        target: w.provider,
        detail: { reason: 'bad_proof' },
        rid: c.rid,
      });
      throw new HttpError(
        401,
        u.password_usable
          ? 'That password is not right.'
          : 'This account has no password. Sign in the way you did before, then add this login from Settings.',
        'bad_login',
      );
    }
    for (const k of keys) app.limiter.undo(k);
    app.db.tx(() => {
      if (!app.db.one('SELECT 1 AS x FROM identities WHERE provider=? AND subject=?', w.provider, w.subject))
        app.db.run(
          'INSERT INTO identities(provider,subject,user_id,email,created) VALUES(?,?,?,?,?)',
          w.provider,
          w.subject,
          u.id,
          w.email,
          now(),
        );
      app.db.run('DELETE FROM social_pending WHERE bind_hash=?', w.bind_hash);
      audit(app.db, {
        space: u.space_id,
        actor: u.id,
        role: u.role,
        action: 'social.link',
        target: w.provider,
        detail: { proof: 'password' },
        rid: c.rid,
      });
    });
    const s = open(c, u);
    c.headers['Set-Cookie'] = [s.cookie, socialCookie(app.cfg, '', 0, w.provider === 'apple')];
    return { stage: s.stage };
  });

  r.add(social.methods, { guard: { self: true } }, async (c) => {
    const rows = c.app.db.all<{ provider: string; email: string; created: string }>(
      'SELECT provider,email,created FROM identities WHERE user_id=? ORDER BY created',
      c.user.id,
    );
    const u = byId(c.app, c.user.id);
    return {
      methods: rows.map((x) => ({ provider: providerOf(x.provider), email: x.email, since: x.created })),
      password: !!u?.password_usable,
      available: await availability(c.app),
    };
  });

  r.add(social.unlink, { guard: { self: true } }, async (c, i) => {
    const { app } = c;
    const rows = app.db.all<{ provider: string }>('SELECT provider FROM identities WHERE user_id=?', c.user.id);
    if (!rows.some((x) => x.provider === i.provider)) throw new HttpError(404, 'That login is not linked.', 'not_found');
    const hasPassword = !!byId(app, c.user.id)?.password_usable;
    if (!hasPassword && rows.length <= 1)
      throw new HttpError(400, 'This is your only way to sign in. Add another way first.', 'last_method');
    app.db.run('DELETE FROM identities WHERE user_id=? AND provider=?', c.user.id, i.provider);
    audit(app.db, { space: c.user.space_id, actor: c.user.id, role: c.user.role, action: 'social.unlink', target: i.provider, rid: c.rid });
    return OK;
  });
}
