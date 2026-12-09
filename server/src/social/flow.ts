// The trip out to a provider and back: authorisation code with PKCE, a one-time state tied to this browser, a nonce in the ID token.
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Provider } from '../../../shared/contract/social.ts';
import { Email } from '../../../shared/schema.ts';
import type { App } from '../context.ts';
import { equal, open, seal, sha256, token } from '../crypto.ts';
import { checkIdToken, SocialError } from './jwt.ts';
import { appSecretProof, redirectUri, resolve } from './providers.ts';

export interface Identity {
  provider: Provider;
  subject: string;
  email: string;
  /** True only when the provider says the address is confirmed. An address that is not confirmed is never used to match or create an account. */
  emailVerified: boolean;
  name: string;
}
interface Flow {
  state_hash: string;
  provider: string;
  verifier: string;
  nonce: string;
  bind_hash: string;
  link_user: string | null;
  created: number;
}
export const FLOW_MS = 10 * 60_000;
export const PENDING_MS = 15 * 60_000;
const CANCELLED = new Set(['access_denied', 'user_cancelled_login', 'user_cancelled_authorize', 'user_denied']);
const Token = z.object({ id_token: z.string().optional(), access_token: z.string().optional() });
const Me = z.object({ id: z.string().min(1).max(100), name: z.string().optional(), email: z.string().optional() });

/** Starts a trip. Returns where to send the browser and the value for the cookie that ties the trip to this browser. */
export async function begin(app: App, p: Provider, linkUser: string | null): Promise<{ url: string; binder: string }> {
  const r = await resolve(app, p);
  if (!r) throw new SocialError('provider_error', 'provider is not switched on');
  const t = app.clock();
  app.db.run('DELETE FROM social_flows WHERE created < ?', t - FLOW_MS);
  app.db.run('DELETE FROM social_pending WHERE created < ?', t - PENDING_MS);
  const state = token(24);
  const verifier = token(32);
  const nonce = token(16);
  const binder = token(24);
  app.db.run(
    'INSERT INTO social_flows(state_hash,provider,verifier,nonce,bind_hash,link_user,created) VALUES(?,?,?,?,?,?,?)',
    sha256(state),
    p,
    seal(app.cfg.dataKey, verifier),
    nonce,
    sha256(binder),
    linkUser,
    t,
  );
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: r.clientId,
    redirect_uri: redirectUri(app, p),
    scope: r.scope,
    state,
    ...r.extra,
  });
  if (r.jwks) {
    q.set('nonce', nonce);
    q.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
    q.set('code_challenge_method', 'S256');
  }
  return { url: `${r.authorize}?${q.toString()}`, binder };
}

const safeName = (raw: string | undefined, email: string): string => {
  const clean = (raw ?? '')
    .replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '')
    .trim()
    .slice(0, 120);
  return clean || email.split('@')[0] || 'New person';
};
const addressOf = (raw: unknown): string => {
  const e = Email.safeParse(raw);
  return e.success ? e.data : '';
};

/** Finishes a trip: checks the state and the browser, trades the code, checks the token, says who the person is. */
export async function finish(
  app: App,
  p: Provider,
  q: { code?: string | undefined; state?: string | undefined; error?: string | undefined },
  binder: string | undefined,
): Promise<{ identity: Identity; linkUser: string | null; bindHash: string }> {
  if (!q.state) throw new SocialError('expired', 'no state');
  const flow = app.db.one<Flow>('SELECT * FROM social_flows WHERE state_hash=?', sha256(q.state));
  // One use only: the trip is gone from here on, whatever happens next, so a replayed address finds nothing.
  if (flow) app.db.run('DELETE FROM social_flows WHERE state_hash=?', flow.state_hash);
  if (!flow || flow.provider !== p || app.clock() - flow.created > FLOW_MS) throw new SocialError('expired', 'state unknown or old');
  const bindHash = flow.bind_hash;
  if (!binder || !equal(sha256(binder), bindHash)) throw new SocialError('expired', 'state was not started in this browser');
  if (q.error) throw new SocialError(CANCELLED.has(q.error) ? 'cancelled' : 'provider_error', `provider answered ${q.error.slice(0, 40)}`);
  if (!q.code) throw new SocialError('provider_error', 'no code');
  const r = await resolve(app, p);
  if (!r) throw new SocialError('provider_error', 'provider is not switched on');
  try {
    const form: Record<string, string> = {
      grant_type: 'authorization_code',
      code: q.code,
      redirect_uri: redirectUri(app, p),
      client_id: r.clientId,
      client_secret: r.secret(),
    };
    if (r.jwks) form.code_verifier = open(app.cfg.dataKey, flow.verifier);
    const res = await fetch(r.tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    if (!res.ok) throw new SocialError('provider_error', `token answered ${res.status}`);
    const tok = Token.parse(await res.json());
    if (r.jwks) {
      if (!tok.id_token) throw new SocialError('provider_error', 'no ID token');
      const c = await checkIdToken(tok.id_token, {
        jwks: r.jwks,
        issuer: r.issuer,
        audience: r.clientId,
        nonce: flow.nonce,
        now: app.clock(),
      });
      const email = addressOf(c.email);
      // Microsoft's e-mail claim is not confirmed unless the owner turned on its "e-mail domain owner verified" claim.
      const said =
        c.email_verified === true || c.email_verified === 'true' || c.xms_edov === true || c.xms_edov === '1' || c.xms_edov === 'true';
      const identity: Identity = {
        provider: p,
        subject: String(c.sub),
        email,
        emailVerified: email !== '' && said,
        name: safeName(typeof c.name === 'string' ? c.name : undefined, email),
      };
      return { identity, linkUser: flow.link_user, bindHash };
    }
    if (!r.graph || !tok.access_token) throw new SocialError('provider_error', 'no access token');
    const me = new URL(r.graph);
    me.search = new URLSearchParams({
      fields: 'id,name,email',
      access_token: tok.access_token,
      appsecret_proof: appSecretProof(tok.access_token, r.secret()),
    }).toString();
    const who = await fetch(me, { signal: AbortSignal.timeout(8000), redirect: 'error', headers: { accept: 'application/json' } });
    if (!who.ok) throw new SocialError('provider_error', `profile answered ${who.status}`);
    const m = Me.parse(await who.json());
    const email = addressOf(m.email);
    return {
      identity: { provider: p, subject: m.id, email, emailVerified: email !== '' && r.emailTrusted, name: safeName(m.name, email) },
      linkUser: flow.link_user,
      bindHash,
    };
  } catch (e) {
    if (e instanceof SocialError) throw e;
    // Names only: a message from the network layer could carry an address with a key in it.
    throw new SocialError('provider_error', `request failed (${e instanceof Error ? e.name : 'unknown'})`);
  }
}
