// The four sign-in providers: where to send the person, where to trade the code, how to read who they are.
// A provider is "real" when its keys are filled in the settings, "test" when only the development provider is on, otherwise off.
// Nothing here is called unless a provider is real; the addresses below are fixed in this table and never come from a request.
import { createHmac } from 'node:crypto';
import { Provider } from '../../../shared/contract/social.ts';
import type { App } from '../context.ts';
import { es256, signJwt } from './jwt.ts';

export interface Resolved {
  provider: Provider;
  mode: 'real' | 'test';
  clientId: string;
  /** The secret is read only when the code is traded, and never leaves this module's callers. */
  secret: () => string;
  authorize: string;
  tokenUrl: string;
  /** Token keys (OpenID providers). */
  jwks: string | null;
  /** Facebook: the Graph API address that says who the person is. */
  graph: string | null;
  issuer: (iss: string, claims: Record<string, unknown>) => boolean;
  scope: string;
  /** Extra things the provider wants on the way out. */
  extra: Record<string, string>;
  /** Apple answers with a form post instead of an address. */
  formPost: boolean;
  /** Facebook does not say whether an e-mail is confirmed: true only when the owner has chosen to trust it. */
  emailTrusted: boolean;
}

/** The only address a provider may send the person back to. It is built from our own public address, so it can be registered at the provider and nothing else is accepted. */
export const redirectUri = (app: App, p: Provider): string => `${app.cfg.origin}/api/auth/social/${p}/callback`;
export const allowedRedirects = (app: App): string[] => Provider.options.map((p) => redirectUri(app, p));

const SHARED = ['common', 'organizations', 'consumers'];
const FACEBOOK = 'https://graph.facebook.com/v21.0'; // the version is checked again at setup (see docs/SOCIAL_SIGNIN_SETUP.md)

export async function resolve(app: App, p: Provider): Promise<Resolved | null> {
  const s = app.cfg.social;
  const none = { jwks: null, graph: null, extra: {}, formPost: false, emailTrusted: false, mode: 'real' as const, provider: p };
  if (p === 'google' && s.google) {
    const g = s.google;
    return {
      ...none,
      clientId: g.id,
      secret: () => g.secret,
      authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      jwks: 'https://www.googleapis.com/oauth2/v3/certs',
      issuer: (iss) => iss === 'https://accounts.google.com' || iss === 'accounts.google.com',
      scope: 'openid email profile',
      extra: { prompt: 'select_account' },
    };
  }
  if (p === 'microsoft' && s.microsoft) {
    const m = s.microsoft;
    const base = `https://login.microsoftonline.com/${encodeURIComponent(m.tenant)}`;
    return {
      ...none,
      clientId: m.id,
      secret: () => m.secret,
      authorize: `${base}/oauth2/v2.0/authorize`,
      tokenUrl: `${base}/oauth2/v2.0/token`,
      jwks: `${base}/discovery/v2.0/keys`,
      // With the shared ("common") address the issuer carries the person's own tenant id, so it is checked against the token's tid.
      issuer: (iss, c) =>
        typeof c.tid === 'string' &&
        iss === `https://login.microsoftonline.com/${c.tid}/v2.0` &&
        (SHARED.includes(m.tenant) || m.tenant === c.tid),
      scope: 'openid email profile',
      extra: { response_mode: 'query' },
    };
  }
  if (p === 'apple' && s.apple) {
    const a = s.apple;
    return {
      ...none,
      clientId: a.id,
      // Apple wants a short-lived signed token as the secret, made from the private key.
      secret: () => {
        const iat = Math.floor(app.clock() / 1000);
        return signJwt(
          { alg: 'ES256', kid: a.key },
          { iss: a.team, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: a.id },
          es256(a.privateKey),
        );
      },
      authorize: 'https://appleid.apple.com/auth/authorize',
      tokenUrl: 'https://appleid.apple.com/auth/token',
      jwks: 'https://appleid.apple.com/auth/keys',
      issuer: (iss) => iss === 'https://appleid.apple.com',
      scope: 'name email',
      extra: { response_mode: 'form_post' },
      formPost: true,
    };
  }
  if (p === 'facebook' && s.facebook) {
    const f = s.facebook;
    return {
      ...none,
      clientId: f.id,
      secret: () => f.secret,
      authorize: 'https://www.facebook.com/v21.0/dialog/oauth',
      tokenUrl: `${FACEBOOK}/oauth/access_token`,
      graph: `${FACEBOOK}/me`,
      issuer: () => false,
      scope: 'email public_profile',
      emailTrusted: f.emailTrusted,
    };
  }
  if (s.devIdp) {
    // The module for the pretend provider is loaded only when it is switched on (never in production: the settings refuse it).
    const { testProvider } = await import('./devIdp.ts');
    return testProvider(app, p);
  }
  return null;
}

/** Facebook asks for a proof made from the app secret together with the access token. */
export const appSecretProof = (accessToken: string, secret: string): string =>
  createHmac('sha256', secret).update(accessToken).digest('hex');
