// A tiny OpenID Connect provider for tests: discovery, an authorise step that approves at once, a code trade with PKCE, signed ID tokens, keys.
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { signJwt } from '../src/social/jwt.ts';

export interface TestIdp {
  base: string;
  clientId: string;
  clientSecret: string;
  /** Who signs in next, and what to get wrong on purpose. */
  next: { sub: string; email: string; fault?: 'aud' | 'nonce' | 'sig' | 'iss' | 'exp' };
  close(): Promise<void>;
}
export async function startTestIdp(): Promise<TestIdp> {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...keys.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const codes = new Map<string, { nonce: string; challenge: string; redirect: string; who: TestIdp['next'] }>();
  let base = '';
  const idp: TestIdp = {
    base: '',
    clientId: 'actigen-test-client',
    clientSecret: 'test-secret-not-real',
    next: { sub: 'u-1', email: 'kim@acme.test' },
    close: () => new Promise((r) => server.close(() => r())),
  };
  const json = (res: import('node:http').ServerResponse, status: number, body: unknown): void => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', base);
    if (url.pathname === '/.well-known/openid-configuration')
      return json(res, 200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        jwks_uri: `${base}/jwks`,
      });
    if (url.pathname === '/jwks') return json(res, 200, { keys: [jwk] });
    if (url.pathname === '/authorize') {
      const q = url.searchParams;
      if (q.get('client_id') !== idp.clientId || q.get('code_challenge_method') !== 'S256' || !q.get('nonce'))
        return json(res, 400, { error: 'invalid_request' });
      const code = `code-${Math.random().toString(36).slice(2)}`;
      codes.set(code, {
        nonce: q.get('nonce') ?? '',
        challenge: q.get('code_challenge') ?? '',
        redirect: q.get('redirect_uri') ?? '',
        who: { ...idp.next },
      });
      const back = new URL(q.get('redirect_uri') ?? '');
      back.searchParams.set('code', code);
      back.searchParams.set('state', q.get('state') ?? '');
      res.writeHead(302, { location: back.toString() });
      return res.end();
    }
    if (url.pathname === '/token' && req.method === 'POST') {
      let body = '';
      req.on('data', (d: Buffer) => (body += d.toString()));
      req.on('end', () => {
        const f = new URLSearchParams(body);
        const c = codes.get(f.get('code') ?? '');
        codes.delete(f.get('code') ?? '');
        const ok =
          c &&
          f.get('client_id') === idp.clientId &&
          f.get('client_secret') === idp.clientSecret &&
          f.get('redirect_uri') === c.redirect &&
          createHash('sha256')
            .update(f.get('code_verifier') ?? '')
            .digest('base64url') === c.challenge;
        if (!ok) return json(res, 400, { error: 'invalid_grant' });
        const t = Math.floor(Date.now() / 1000);
        const fault = c.who.fault;
        const claims = {
          iss: fault === 'iss' ? `${base}/other` : base,
          aud: fault === 'aud' ? 'someone-else' : idp.clientId,
          sub: c.who.sub,
          email: c.who.email,
          iat: t,
          exp: fault === 'exp' ? t - 3600 : t + 300,
          nonce: fault === 'nonce' ? 'wrong' : c.nonce,
        };
        const signer = (d: Buffer): Buffer =>
          createSign('RSA-SHA256')
            .update(d)
            .sign(fault === 'sig' ? other.privateKey : keys.privateKey);
        json(res, 200, { token_type: 'Bearer', id_token: signJwt({ alg: 'RS256', kid: 'k1', typ: 'JWT' }, claims, signer) });
      });
      return;
    }
    json(res, 404, { error: 'not_found' });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const a = server.address();
  base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`;
  idp.base = base;
  return idp;
}
