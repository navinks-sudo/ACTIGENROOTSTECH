import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { auth } from '../../../shared/contract/auth.ts';
import { audit } from '../audit.ts';
import { addCredits } from '../credits.ts';
import { dummyHash, hashPassword, open, seal, sha256, token, verifyPassword } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { HttpError, setCookie } from '../http.ts';
import { limitFor } from '../limits.ts';
import { createSpace, createUser } from '../accounts.ts';
import { buildMe } from '../nav.ts';
import { passwordProblem } from '../passwords.ts';
import type { PubCtx, Routes } from '../router.ts';
import type { App } from '../context.ts';
import { letter, mailMode, MAIL_OFF, notify, send, type Mail } from '../mail.ts';
import { AccountType } from '../../../shared/schema.ts';
import { endSession, endUserSessions, getUser, needsSecondStep, readSession, sessionToken, startSession } from '../session.ts';
import { newSecret, otpauth, verify } from '../totp.ts';

interface AuthRow {
  id: string;
  name: string;
  email: string;
  pass_hash: string;
  status: string;
  must_change: number;
  temp_until: number | null;
  mfa_enabled: number;
  mfa_required: number;
  mfa_secret: string | null;
  mfa_last_step: number;
  space_id: string | null;
  role: string;
  recovery: string;
  ends_at: number | null;
  email_verified: number;
  delete_after: number | null;
}
const COLS =
  'id,name,email,pass_hash,status,must_change,temp_until,mfa_enabled,mfa_required,mfa_secret,mfa_last_step,space_id,role,recovery,ends_at,email_verified,delete_after';
const OK = { ok: true as const };
const ENDED = 'This link has ended. Ask for a new one.';
const VERIFY_MS = 24 * 3600_000;
/** What a person chose at sign-up, kept with the confirmation link and applied when it is opened. */
const Signup = z.object({
  name: z.string(),
  passHash: z.string(),
  accountType: AccountType,
  orgName: z.string(),
  termsVersion: z.string(),
  termsAt: z.string(),
  news: z.boolean(),
});
type Signup = z.infer<typeof Signup>;

const passwordChanged = (app: App, to: string): Mail =>
  letter(
    to,
    'Your ACTIGEN password was changed',
    [
      'The password of your ACTIGEN account was just changed, and every other sign-in was ended.',
      'If this was not you, choose a new password at once with "Forgot your password?" and tell your administrator.',
    ],
    { label: 'Sign in', url: `${app.cfg.origin}/signin` },
  );

/** Sends a one-use confirmation link (24 hours). The link carries the sign-up choices made with it. */
async function sendVerify(app: App, userId: string, email: string, s: Signup): Promise<void> {
  const t = token(32);
  app.db.run(
    "INSERT INTO email_tokens(token_hash,user_id,kind,email,payload,expires,created) VALUES(?,?,'verify',?,?,?,?)",
    sha256(t),
    userId,
    email,
    JSON.stringify(s),
    app.clock() + VERIFY_MS,
    app.clock(),
  );
  await send(
    app,
    letter(
      email,
      'Confirm your e-mail for ACTIGEN',
      [
        'Welcome to ACTIGEN. Please confirm this is your e-mail address to finish making your account.',
        'The link works once, for 24 hours. If you did not sign up, do nothing.',
      ],
      { label: 'Confirm my e-mail', url: `${app.cfg.origin}/verify/${t}` },
    ),
  );
}

/** A person who asked to delete their account and signs in again within the 7 days keeps it. */
export function keepAccount(
  c: PubCtx,
  u: { id: string; email: string; space_id: string | null; role: string; delete_after: number | null },
): void {
  if (u.delete_after === null) return;
  c.app.db.run('UPDATE users SET delete_after=NULL WHERE id=?', u.id);
  audit(c.app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'account.delete_cancelled', rid: c.rid });
  void notify(
    c.app,
    letter(u.email, 'Your ACTIGEN account will be kept', ['You signed in, so your account is no longer going to be deleted.']),
  );
}
const WRONG = 'The e-mail or password is not right.';

export function authRoutes(r: Routes): void {
  r.pub(auth.login, async (c, i) => {
    const { app } = c;
    const tries = app.cfg.loginTries;
    const w = app.cfg.loginWindowMs;
    const pair = `login:pair:${i.email}|${c.ip}`;
    const byMail = `login:mail:${i.email}`;
    const byIp = `login:ip:${c.ip}`;
    // Every attempt is counted here, before the slow password check, so a burst of parallel tries cannot all get through (finding 1).
    // The lock is per e-mail AND address; a wider cap per e-mail stops a spread-out attack without letting one stranger lock a person out (finding 11).
    const ok = [app.limiter.hit(pair, tries, w), app.limiter.hit(byMail, tries * 5, w), app.limiter.hit(byIp, tries * 4, w)];
    if (ok.includes(false))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked', { retry_after: app.limiter.retryAfter(pair, w) });
    const u = app.db.one<AuthRow>(`SELECT ${COLS} FROM users WHERE email=?`, i.email);
    const good = await verifyPassword(i.password, u?.pass_hash ?? (await dummyHash));
    if (!u || !good || u.status !== 'active') {
      if (u) audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'login.failed', rid: c.rid });
      throw new HttpError(401, WRONG, 'bad_login');
    }
    const t = app.clock();
    if (u.ends_at !== null && u.ends_at <= t) throw new HttpError(401, 'This pass has ended.', 'pass_ended');
    if (u.must_change && u.temp_until !== null && u.temp_until < t)
      throw new HttpError(401, 'Your temporary password has ended. Ask your administrator for a new one.', 'temp_expired');
    for (const k of [pair, byMail, byIp]) app.limiter.undo(k);
    // Only after the right password, so this says nothing about an address to a stranger.
    if (!u.email_verified)
      throw new HttpError(403, 'Please confirm your e-mail address first. Open the link we sent you, or ask for a new one.', 'unverified');
    keepAccount(c, u);
    const stage: 'mfa' | 'full' = needsSecondStep(app, u) ? 'mfa' : 'full';
    const s = startSession(app, u.id, stage, c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    app.db.run('UPDATE users SET last_seen=? WHERE id=?', t, u.id);
    audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: stage === 'full' ? 'login' : 'login.password', rid: c.rid });
    return { stage, mustChange: !!u.must_change, mfaEnrol: !u.mfa_enabled && stage === 'mfa' };
  });

  r.add(auth.mfa, { guard: { stage: true } }, async (c, i) => {
    const { app, user } = c;
    if (c.session.stage !== 'mfa') throw new HttpError(400, 'Nothing to confirm.', 'nothing');
    const key = `mfa:${user.id}`;
    if (!app.limiter.hit(key, app.cfg.loginTries, app.cfg.loginWindowMs))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked');
    const row = app.db.one<AuthRow>(`SELECT ${COLS} FROM users WHERE id=?`, user.id);
    if (!row?.mfa_enabled || !row.mfa_secret) throw new HttpError(400, 'Set up the second step first.', 'mfa_not_set');
    const secret = open(app.cfg.dataKey, row.mfa_secret);
    const step = verify(secret, i.code, app.clock(), row.mfa_last_step);
    let used = step !== null;
    if (step !== null) app.db.run('UPDATE users SET mfa_last_step=? WHERE id=?', step, user.id);
    else {
      // A recovery code works once.
      const list = z.array(z.string()).parse(JSON.parse(row.recovery));
      const h = sha256(i.code.trim().toLowerCase());
      if (list.includes(h)) {
        app.db.run('UPDATE users SET recovery=? WHERE id=?', JSON.stringify(list.filter((x) => x !== h)), user.id);
        used = true;
        audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'mfa.recovery_used', rid: c.rid });
      }
    }
    if (!used) throw new HttpError(401, 'That code is not right.', 'bad_code');
    app.limiter.undo(key);
    endSession(app, c.token);
    const s = startSession(app, user.id, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'login', rid: c.rid });
    return { stage: 'full' as const };
  });

  r.add(auth.mfaStart, { guard: { stage: true } }, async (c) => {
    const { app, user } = c;
    // Once switched on, the secret is never replaced from a signed-in session: that would lock the person out or let a stolen session take the second step over.
    if (user.mfa_enabled) throw new HttpError(400, 'Two-step sign-in is already on.', 'already');
    const secret = newSecret();
    app.db.run('UPDATE users SET mfa_secret=? WHERE id=?', seal(app.cfg.dataKey, secret), user.id);
    return { secret, uri: otpauth(secret, user.email) };
  });

  r.add(auth.mfaConfirm, { guard: { stage: true } }, async (c, i) => {
    const { app, user } = c;
    const row = app.db.one<AuthRow>(`SELECT ${COLS} FROM users WHERE id=?`, user.id);
    if (!row?.mfa_secret) throw new HttpError(400, 'Start the set-up first.', 'mfa_not_started');
    if (!app.limiter.hit(`mfa:${user.id}`, app.cfg.loginTries, app.cfg.loginWindowMs))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked');
    const step = verify(open(app.cfg.dataKey, row.mfa_secret), i.code, app.clock(), -1);
    if (step === null) throw new HttpError(401, 'That code is not right.', 'bad_code');
    const codes = Array.from({ length: 8 }, () => randomBytes(5).toString('hex'));
    app.db.run(
      'UPDATE users SET mfa_enabled=1, mfa_last_step=?, recovery=? WHERE id=?',
      step,
      JSON.stringify(codes.map((x) => sha256(x))),
      user.id,
    );
    // The sign-in that was waiting for the set-up is now complete: new token, full stage.
    endSession(app, c.token);
    const s = startSession(app, user.id, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'mfa.enabled', rid: c.rid });
    return { recovery: codes };
  });

  r.add(auth.logout, { guard: { stage: true } }, async (c) => {
    endSession(c.app, c.token);
    c.headers['Set-Cookie'] = setCookie(c.app.cfg, '', 0);
    return { ok: true as const };
  });

  // A page asking "anything new?" on its own. It must not keep an unattended person signed in (finding 6).
  r.pub(auth.state, async (c) => ({ signedIn: readSession(c.app, sessionToken(c.app, c.req), true) !== null }));
  r.add(auth.ping, { guard: { stage: true }, passive: true }, async () => ({ ok: true as const }));
  r.add(auth.session, { guard: { stage: true }, passive: false }, async (c) =>
    buildMe(c.app, c.user, c.actor, c.session.csrf, c.session.stage),
  );

  r.add(auth.changePassword, { guard: { stage: true } }, async (c, i) => {
    const { app, user } = c;
    if (c.session.stage !== 'full') throw new HttpError(401, 'Finish signing in first.', 'mfa_required');
    if (!app.limiter.hit(`pw:${user.id}`, app.cfg.loginTries, app.cfg.loginWindowMs))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked');
    const row = app.db.one<AuthRow>(`SELECT ${COLS} FROM users WHERE id=?`, user.id);
    if (!row || !(await verifyPassword(i.current, row.pass_hash)))
      throw new HttpError(401, 'Your current password is not right.', 'bad_login');
    app.limiter.undo(`pw:${user.id}`); // a right current password is not a guess
    const bad = passwordProblem(i.next, { email: user.email, name: user.name });
    if (bad) throw new HttpError(400, bad, 'weak_password');
    if (i.next === i.current) throw new HttpError(400, 'Choose a password you have not used just now.', 'same_password');
    app.db.run('UPDATE users SET pass_hash=?, must_change=0, temp_until=NULL WHERE id=?', await hashPassword(i.next), user.id);
    endUserSessions(app, user.id);
    const s = startSession(app, user.id, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    audit(app.db, { space: user.space_id, actor: user.id, role: user.role, action: 'password.changed', rid: c.rid });
    await notify(app, passwordChanged(app, user.email));
    return { ok: true as const };
  });

  r.pub(auth.forgot, async (c, i) => {
    const { app } = c;
    if (mailMode(app) === 'off') throw new HttpError(503, MAIL_OFF, 'mail_off');
    if (!app.limiter.hit(`forgot:${c.ip}`, 5, 3600_000) || !app.limiter.hit(`forgot:${i.email}`, 3, 3600_000)) return { ok: true as const };
    const u = app.db.one<{ id: string; space_id: string | null; status: string }>(
      'SELECT id,space_id,status FROM users WHERE email=?',
      i.email,
    );
    if (u?.status === 'active') {
      const t = token(32);
      app.db.run('INSERT INTO resets(token_hash,user_id,expires) VALUES(?,?,?)', sha256(t), u.id, app.clock() + 3600_000);
      await send(
        app,
        letter(
          i.email,
          'Reset your ACTIGEN password',
          [
            'Someone asked to reset the password of your ACTIGEN account. The link works once, for one hour.',
            'If it was not you, do nothing: your password stays as it is.',
          ],
          { label: 'Choose a new password', url: `${app.cfg.origin}/reset/${t}` },
        ),
      );
      audit(app.db, { space: u.space_id, actor: u.id, role: null, action: 'password.reset_asked', rid: c.rid });
    }
    return { ok: true as const }; // the same answer whether or not the address is known
  });

  r.pub(auth.reset, async (c, i) => {
    const { app } = c;
    if (!app.limiter.hit(`reset:${c.ip}`, 10, 3600_000)) throw new HttpError(429, 'Too many tries.', 'locked');
    const h = sha256(i.token);
    const row = app.db.one<{ user_id: string; expires: number }>('SELECT user_id,expires FROM resets WHERE token_hash=?', h);
    if (!row || row.expires < app.clock()) throw new HttpError(400, 'This link has ended. Ask for a new one.', 'link_ended');
    const u = getUser(app, row.user_id);
    if (!u) throw new HttpError(400, 'This link has ended. Ask for a new one.', 'link_ended');
    const bad = passwordProblem(i.next, { email: u.email, name: u.name });
    if (bad) throw new HttpError(400, bad, 'weak_password');
    const hash = await hashPassword(i.next);
    // One use: every reset link of this person ends here. The link came to the mailbox, so the address counts as confirmed too.
    if (app.db.run('DELETE FROM resets WHERE user_id=?', u.id) === 0) throw new HttpError(400, ENDED, 'link_ended');
    app.db.run('UPDATE users SET pass_hash=?, must_change=0, temp_until=NULL, email_verified=1 WHERE id=?', hash, u.id);
    endUserSessions(app, u.id);
    audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'password.reset', rid: c.rid });
    await notify(app, passwordChanged(app, u.email));
    return { ok: true as const };
  });

  r.pub(auth.inviteInfo, async (c, i) => {
    const inv = c.app.db.one<{ email: string; space_id: string; role: string; expires: number; status: string }>(
      'SELECT email,space_id,role,expires,status FROM invites WHERE token_hash=?',
      sha256(i.token),
    );
    if (!inv || inv.status !== 'open' || inv.expires < c.app.clock())
      throw new HttpError(404, 'This invitation has ended.', 'invite_ended');
    const sp = c.app.db.one<{ name: string; account_type: string }>('SELECT name,account_type FROM spaces WHERE id=?', inv.space_id);
    const base = inv.role.startsWith('custom:')
      ? c.app.db.one<{ name: string }>('SELECT name FROM custom_roles WHERE id=?', inv.role.slice(7))?.name
      : undefined;
    const lab = c.app.db.one<{ label_individual: string; label_studio: string }>(
      'SELECT label_individual,label_studio FROM roles WHERE key=?',
      inv.role,
    );
    return {
      email: inv.email,
      spaceName: sp?.name ?? '',
      roleLabel: base ?? (sp?.account_type === 'individual' ? lab?.label_individual : lab?.label_studio) ?? inv.role,
    };
  });

  r.pub(auth.acceptInvite, async (c, i) => {
    const { app } = c;
    if (!app.limiter.hit(`invite:${c.ip}`, 10, 3600_000)) throw new HttpError(429, 'Too many tries.', 'locked');
    const h = sha256(i.token);
    const inv = app.db.one<{
      email: string;
      space_id: string;
      role: string;
      reach: string;
      mfa_required: number;
      ends_at: number | null;
      expires: number;
      status: string;
    }>('SELECT * FROM invites WHERE token_hash=?', h);
    if (!inv || inv.status !== 'open' || inv.expires < app.clock()) throw new HttpError(404, 'This invitation has ended.', 'invite_ended');
    const bad = passwordProblem(i.password, { email: inv.email, name: i.name });
    if (bad) throw new HttpError(400, bad, 'weak_password');
    const pass = await hashPassword(i.password);
    const id = newId();
    app.db.tx(() => {
      if (app.db.run("UPDATE invites SET status='accepted' WHERE token_hash=? AND status='open'", h) === 0)
        throw new HttpError(404, 'This invitation has ended.', 'invite_ended');
      app.db.run(
        'INSERT INTO users(id,email,name,space_id,role,pass_hash,must_change,mfa_required,reach,ends_at,created) VALUES(?,?,?,?,?,?,0,?,?,?,?)',
        id,
        inv.email,
        i.name,
        inv.space_id,
        inv.role,
        pass,
        inv.mfa_required,
        inv.reach,
        inv.ends_at,
        now(),
      );
      audit(app.db, { space: inv.space_id, actor: id, role: inv.role, action: 'invite.accepted', rid: c.rid });
    });
    return { ok: true as const };
  });

  r.pub(auth.options, async (c) => {
    const mode = mailMode(c.app);
    return { mail: mode, localMailbox: mode === 'outbox' };
  });

  // Sign-up: the account waits, unconfirmed and without a workspace, until the link in the e-mail is opened. The answer is the same for an
  // address that already has an account (its owner gets a "someone tried" message instead), so this cannot be used to find out who is here.
  r.pub(auth.signup, async (c, i) => {
    const { app } = c;
    if (mailMode(app) === 'off') throw new HttpError(503, MAIL_OFF, 'mail_off');
    if (!app.limiter.hit(`signup:${c.ip}`, 10, app.cfg.loginWindowMs))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked', {
        retry_after: app.limiter.retryAfter(`signup:${c.ip}`, app.cfg.loginWindowMs),
      });
    const org = i.orgName?.trim() ?? '';
    if (i.accountType !== 'individual' && !org) throw new HttpError(400, 'Please give your organisation a name.', 'org_name');
    const bad = passwordProblem(i.password, { email: i.email, name: i.name });
    if (bad) throw new HttpError(400, bad, 'weak_password');
    const passHash = await hashPassword(i.password); // paid on both paths, so the time taken says nothing either
    // Past three a day for one address, nothing more is sent, with the same answer.
    if (!app.limiter.hit(`signup:mail:${i.email}`, 3, 86_400_000)) return OK;
    const u = app.db.one<{ id: string; email_verified: number; space_id: string | null; role: string }>(
      'SELECT id,email_verified,space_id,role FROM users WHERE email=?',
      i.email,
    );
    if (u?.email_verified) {
      await send(
        app,
        letter(
          i.email,
          'Someone tried to make an ACTIGEN account with your address',
          [
            'Someone just tried to make a new ACTIGEN account with this e-mail address. You already have one, so nothing was made.',
            'If it was you, sign in instead. If you forgot your password, use "Forgot your password?" on the sign-in page. If it was not you, you can ignore this.',
          ],
          { label: 'Sign in', url: `${app.cfg.origin}/signin` },
        ),
      );
      audit(app.db, { space: u.space_id, actor: u.id, role: u.role, action: 'signup.existing', rid: c.rid });
      return OK;
    }
    const s: Signup = {
      name: i.name,
      passHash,
      accountType: i.accountType,
      orgName: org,
      termsVersion: i.termsVersion,
      termsAt: now(),
      news: i.news,
    };
    let id = u?.id;
    if (!id) {
      id = newId();
      app.db.run(
        "INSERT INTO users(id,email,name,space_id,role,pass_hash,must_change,email_verified,origin,created) VALUES(?,?,?,NULL,'Admin',?,0,0,'password',?)",
        id,
        i.email,
        i.name,
        passHash,
        now(),
      );
    }
    await sendVerify(app, id, i.email, s);
    audit(app.db, { space: null, actor: id, role: 'Admin', action: 'signup.asked', detail: { accountType: i.accountType }, rid: c.rid });
    return OK;
  });

  r.pub(auth.signupResend, async (c, i) => {
    const { app } = c;
    if (mailMode(app) === 'off') throw new HttpError(503, MAIL_OFF, 'mail_off');
    for (const [k, max] of [
      [`resend:${c.ip}`, 10],
      [`resend:${i.email}`, 3],
    ] as const)
      if (!app.limiter.hit(k, max, 3600_000))
        throw new HttpError(429, 'Please wait a little before asking again.', 'locked', {
          retry_after: app.limiter.retryAfter(k, 3600_000),
        });
    const last = app.db.one<{ user_id: string; email: string; payload: string }>(
      "SELECT t.user_id,t.email,t.payload FROM email_tokens t JOIN users u ON u.id=t.user_id WHERE t.kind='verify' AND u.email=? AND u.email_verified=0 ORDER BY t.created DESC LIMIT 1",
      i.email,
    );
    if (last) await sendVerify(app, last.user_id, last.email, Signup.parse(JSON.parse(last.payload)));
    return OK;
  });

  r.pub(auth.verify, async (c, i) => {
    const { app } = c;
    if (!app.limiter.hit(`verify:${c.ip}`, 20, 3600_000)) throw new HttpError(429, 'Too many tries.', 'locked');
    const h = sha256(i.token);
    const row = app.db.one<{ user_id: string; email: string; payload: string; expires: number }>(
      "SELECT user_id,email,payload,expires FROM email_tokens WHERE token_hash=? AND kind='verify'",
      h,
    );
    if (!row || row.expires < app.clock()) throw new HttpError(400, ENDED, 'link_ended');
    const s = Signup.parse(JSON.parse(row.payload));
    const u = app.db.one<AuthRow>(`SELECT ${COLS} FROM users WHERE id=?`, row.user_id);
    if (!u || u.email !== row.email || u.email_verified) throw new HttpError(400, ENDED, 'link_ended');
    app.db.tx(() => {
      // One use: this link and every other confirmation link of the account end here.
      if (app.db.run("DELETE FROM email_tokens WHERE user_id=? AND kind='verify'", u.id) === 0)
        throw new HttpError(400, ENDED, 'link_ended');
      const space = createSpace(app, { name: s.accountType === 'individual' ? s.name.trim() : s.orgName, accountType: s.accountType });
      app.db.run(
        'UPDATE users SET email_verified=1, name=?, pass_hash=?, space_id=?, terms_version=?, terms_at=?, news_opt_in=? WHERE id=?',
        s.name.trim(),
        s.passHash,
        space,
        s.termsVersion,
        s.termsAt,
        s.news ? 1 : 0,
        u.id,
      );
      audit(app.db, { space, actor: u.id, role: 'Admin', action: 'user.created', target: u.id, rid: c.rid });
      audit(app.db, {
        space,
        actor: u.id,
        role: 'Admin',
        action: 'signup.verified',
        detail: { accountType: s.accountType, termsVersion: s.termsVersion, termsAt: s.termsAt, news: s.news },
        rid: c.rid,
      });
    });
    const stage: 'mfa' | 'full' = needsSecondStep(app, { ...u, role: 'Admin' }) ? 'mfa' : 'full';
    const ses = startSession(app, u.id, stage, c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, ses.token, ses.maxAge);
    return { stage };
  });

  // Local mode only: there is no e-mail here to confirm an address, so a new person gets their account and workspace at once. Refused elsewhere.
  r.pub(auth.signupLocal, async (c, i) => {
    const { app } = c;
    if (app.cfg.env !== 'local') throw new HttpError(404, 'Creating an account needs e-mail, which is not connected.', 'not_connected');
    if (!app.limiter.hit(`signup:${c.ip}`, 10, app.cfg.loginWindowMs))
      throw new HttpError(429, 'Too many tries. Wait a while and try again.', 'locked');
    const org = i.orgName?.trim() ?? '';
    if (i.accountType !== 'individual' && !org) throw new HttpError(400, 'Please give your organisation a name.', 'org_name');
    const bad = passwordProblem(i.password, { email: i.email, name: i.name });
    if (bad) throw new HttpError(400, bad, 'weak_password');
    const email = i.email.trim().toLowerCase();
    if (app.db.one('SELECT 1 AS x FROM users WHERE email=?', email))
      throw new HttpError(409, 'There is already an account for this e-mail address. Sign in instead.', 'exists');
    const space = createSpace(app, { name: i.accountType === 'individual' ? i.name.trim() : org, accountType: i.accountType });
    const id = await createUser(app, { email, name: i.name, spaceId: space, role: 'Admin', password: i.password });
    audit(app.db, { space, actor: id, role: 'Admin', action: 'signup.local', detail: { accountType: i.accountType }, rid: c.rid });
    const s = startSession(app, id, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, s.maxAge);
    return { stage: 'full' as const };
  });

  r.pub(auth.guestJoin, async (c, i) => {
    const { app } = c;
    if (!app.limiter.hit(`guest:${c.ip}`, 10, 3600_000)) throw new HttpError(429, 'Too many tries.', 'locked');
    const pass = app.db.one<{ id: string; max_guests: number; used: number; expires: number; active: number; label: string }>(
      'SELECT id,max_guests,used,expires,active,label FROM passes WHERE code_hash=?',
      sha256(i.code.trim().toUpperCase()),
    );
    if (!pass?.active || pass.expires < app.clock() || pass.used >= pass.max_guests)
      throw new HttpError(404, 'This pass is not valid.', 'pass_invalid');
    const t = app.clock();
    const spaceId = newId();
    const userId = newId();
    const credits = limitFor(app, null, 'guest.credits', 0);
    const hours = limitFor(app, null, 'guest.hours', 24);
    const lock = await hashPassword(randomBytes(24).toString('base64url')); // a guest never signs in by password
    app.db.tx(() => {
      if (app.db.run('UPDATE passes SET used=used+1 WHERE id=? AND used<max_guests', pass.id) === 0)
        throw new HttpError(404, 'This pass is not valid.', 'pass_invalid');
      app.db.run(
        "INSERT INTO spaces(id,name,account_type,sample,created) VALUES(?,?, 'individual',0,?)",
        spaceId,
        `Guest: ${pass.label}`.slice(0, 120),
        now(),
      );
      app.db.run(
        "INSERT INTO users(id,email,name,space_id,role,pass_hash,must_change,status,ends_at,created) VALUES(?,?,?,?,'Guest',?,0,'active',?,?)",
        userId,
        `guest-${userId}@guest.invalid`,
        'Venue guest',
        spaceId,
        lock,
        t + hours * 3600_000,
        now(),
      );
      if (credits > 0) addCredits(app.db, spaceId, userId, credits, `guest:${userId}`);
      audit(app.db, { space: spaceId, actor: userId, role: 'Guest', action: 'guest.joined', target: pass.label, rid: c.rid });
    });
    const s = startSession(app, userId, 'full', c.req);
    c.headers['Set-Cookie'] = setCookie(app.cfg, s.token, Math.min(s.maxAge, hours * 3600));
    return { ok: true as const };
  });
}
