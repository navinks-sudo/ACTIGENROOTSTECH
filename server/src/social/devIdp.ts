// A PRETEND sign-in provider, for trying the whole social sign-in path on this computer without real keys.
// It speaks the same language as the real ones (authorise page, code, token trade with PKCE, signed ID token, key list, Facebook-style profile call),
// so the real checking code runs against it. It is loaded only when ACTIGEN_DEV_IDP=1, and the settings refuse that in production or off a loopback address.
// Everything it keeps is in memory and lasts minutes. The people on its page are made up.
import { createHash, createHmac, createSign, generateKeyPairSync, type KeyPairKeyObjectResult } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Provider } from '../../../shared/contract/social.ts';
import type { App } from '../context.ts';
import { equal, token } from '../crypto.ts';
import { HttpError, nonce, readForm, redirect, securityHeaders } from '../http.ts';
import { signJwt } from './jwt.ts';
import { redirectUri, type Resolved } from './providers.ts';

interface Person {
  key: string;
  name: string;
  email: string;
  verified: boolean;
  hint: string;
}
export const DEV_PEOPLE: Person[] = [
  {
    key: 'asha',
    name: 'Asha Verma',
    email: 'asha.verma@example.test',
    verified: true,
    hint: 'A new person: asks what you will use ACTIGEN for.',
  },
  { key: 'ruth', name: 'Ruth Mensah', email: 'ruth.mensah@example.test', verified: true, hint: 'Another new person.' },
  { key: 'kofi', name: 'Kofi Boateng', email: 'kofi.boateng@example.test', verified: true, hint: 'Another new person.' },
  { key: 'mei', name: 'Mei Tanaka', email: 'mei.tanaka@example.test', verified: true, hint: 'Another new person.' },
  {
    key: 'liam',
    name: 'Liam Walsh',
    email: 'liam.walsh@walsh.example.test',
    verified: true,
    hint: 'Already has a sample account with a password: asks for it first, then links.',
  },
  {
    key: 'chloe',
    name: 'Chloe Park',
    email: 'chloe.park@example.test',
    verified: false,
    hint: 'E-mail not verified at the provider: sign-in stops.',
  },
  {
    key: 'sam',
    name: 'Sam Okafor',
    email: 'sam.okafor@walsh.example.test',
    verified: true,
    hint: 'An administrator: not allowed through social sign-in.',
  },
];

const KID = 'dev-key-1';
const SECRET = token(24);
const MS = 10 * 60_000;
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicJwk = keys.publicKey.export({ format: 'jwk' });
let wrongKeys: KeyPairKeyObjectResult | undefined; // made only when a test asks for a bad signature
const sign = (k: KeyPairKeyObjectResult) => (d: Buffer) => createSign('RSA-SHA256').update(d).sign(k.privateKey);

interface Ask {
  p: Provider;
  redirect: string;
  state: string;
  nonce: string;
  challenge: string;
  formPost: boolean;
  at: number;
}
interface Code extends Ask {
  who: Person;
  fault: string;
}
const asks = new Map<string, Ask>();
const codes = new Map<string, Code>();
const access = new Map<string, { who: Person; at: number }>();
const sweep = (): void => {
  const old = Date.now() - MS;
  for (const m of [asks, codes, access]) for (const [k, v] of m) if (v.at < old) m.delete(k);
};

/** What the sign-in code is told when this provider is the one in use. */
export function testProvider(app: App, p: Provider): Resolved {
  const base = `${app.cfg.origin}/dev-idp/${p}`;
  const graph = p === 'facebook';
  return {
    provider: p,
    mode: 'test',
    clientId: `dev-${p}`,
    secret: () => SECRET,
    authorize: `${base}/authorize`,
    tokenUrl: `${base}/token`,
    jwks: graph ? null : `${base}/jwks`,
    graph: graph ? `${base}/me` : null,
    issuer: (iss) => iss === base,
    scope: graph ? 'email public_profile' : 'openid email profile',
    extra: p === 'apple' ? { response_mode: 'form_post' } : {},
    formPost: p === 'apple',
    emailTrusted: true,
  };
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LABEL: Record<Provider, string> = { google: 'Google', microsoft: 'Microsoft', apple: 'Apple', facebook: 'Facebook' };

function page(app: App, res: ServerResponse, status: number, title: string, body: string): void {
  const n = nonce();
  res.writeHead(status, { ...securityHeaders(n, app.cfg), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style nonce="${n}">
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#f4f0e9;color:#1d2b2a;display:grid;place-items:center;min-height:100vh}
main{width:min(460px,92vw);background:#fffdf8;border:1px solid #d9d0c0;border-radius:16px;padding:28px}
.tag{display:inline-block;font-size:12px;font-weight:600;background:#fff0c2;border:1px solid #e3c868;border-radius:99px;padding:2px 10px}
h1{font-size:22px;margin:12px 0 4px}p{margin:0 0 14px;color:#4b5a58}
a.who{display:block;border:1px solid #d9d0c0;border-radius:12px;padding:10px 14px;margin:8px 0;text-decoration:none;color:inherit;background:#fff}
a.who:hover,a.who:focus-visible{border-color:#0f6b66;outline:2px solid #0f6b66}
a.who b{display:block}a.who span{display:block;font-size:13px;color:#4b5a58}a.who i{display:block;font-size:12px;color:#0b5551;margin-top:2px;font-style:normal}
a.no{display:inline-block;margin-top:10px;color:#0b5551}
</style></head><body><main>${body}<script nonce="${n}"></script></main></body></html>`);
}

const param = (u: URL, k: string): string => u.searchParams.get(k) ?? '';
const json = (res: ServerResponse, app: App, status: number, body: unknown): void => {
  res.writeHead(status, {
    ...securityHeaders(null, app.cfg),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

export async function devIdp(app: App, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  sweep();
  const m = /^\/dev-idp\/([a-z]+)\/([a-z]+)$/.exec(url.pathname);
  const pr = Provider.safeParse(m?.[1]);
  if (!m || !pr.success) throw new HttpError(404, 'Not found.', 'not_found');
  const p = pr.data;
  const what = m[2];
  const method = req.method ?? 'GET';
  const base = `${app.cfg.origin}/dev-idp/${p}`;

  if (what === 'jwks' && method === 'GET') return json(res, app, 200, { keys: [{ ...publicJwk, kid: KID, use: 'sig', alg: 'RS256' }] });

  if (what === 'authorize' && method === 'GET') {
    const ask: Ask = {
      p,
      redirect: param(url, 'redirect_uri'),
      state: param(url, 'state'),
      nonce: param(url, 'nonce'),
      challenge: param(url, 'code_challenge'),
      formPost: param(url, 'response_mode') === 'form_post',
      at: Date.now(),
    };
    const graph = p === 'facebook';
    const bad =
      param(url, 'client_id') !== `dev-${p}` ||
      param(url, 'response_type') !== 'code' ||
      ask.redirect !== redirectUri(app, p) ||
      !ask.state ||
      (!graph && (!ask.nonce || !ask.challenge || param(url, 'code_challenge_method') !== 'S256'));
    if (bad)
      return page(
        app,
        res,
        400,
        'Test sign-in',
        '<h1>That request is not valid</h1><p>The pretend provider refused it: the client, the return address, the state or the PKCE values are wrong.</p>',
      );
    const id = token(12);
    asks.set(id, ask);
    const list = DEV_PEOPLE.map(
      (x) =>
        `<a class="who" href="/dev-idp/${p}/approve?req=${id}&amp;who=${x.key}"><b>${esc(x.name)}</b><span>${esc(x.email)}</span><i>${esc(x.hint)}</i></a>`,
    ).join('');
    return page(
      app,
      res,
      200,
      `Test ${LABEL[p]} sign-in`,
      `<span class="tag">Test provider: this computer only</span><h1>Pretend ${LABEL[p]} sign-in</h1><p>This is not ${LABEL[p]}. Pick a made-up person to see what ACTIGEN does next.</p>${list}<a class="no" href="/dev-idp/${p}/approve?req=${id}&amp;who=cancel">Cancel</a>`,
    );
  }

  if (what === 'approve' && method === 'GET') {
    const id = param(url, 'req');
    const ask = asks.get(id);
    asks.delete(id); // one use
    if (!ask || ask.p !== p)
      return page(app, res, 400, 'Test sign-in', '<h1>That sign-in has run out</h1><p>Start again from ACTIGEN.</p>');
    const back = new URL(ask.redirect);
    const who = DEV_PEOPLE.find((x) => x.key === param(url, 'who'));
    if (!who) {
      back.searchParams.set('error', 'access_denied');
      back.searchParams.set('state', ask.state);
      return redirect(res, app.cfg, back.toString());
    }
    const code = token(24);
    codes.set(code, { ...ask, who, fault: param(url, 'fault'), at: Date.now() });
    if (!ask.formPost) {
      back.searchParams.set('code', code);
      back.searchParams.set('state', ask.state);
      return redirect(res, app.cfg, back.toString());
    }
    // Apple-style: the answer comes back as a form post. The page posts it by itself and has a button in case scripts are off.
    const n = nonce();
    res.writeHead(200, { ...securityHeaders(n, app.cfg), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test Apple sign-in</title></head><body><form method="post" action="${esc(back.toString())}"><input type="hidden" name="code" value="${esc(code)}"><input type="hidden" name="state" value="${esc(ask.state)}"><noscript><button>Return to ACTIGEN</button></noscript></form><script nonce="${n}">document.forms[0].submit()</script></body></html>`,
    );
    return;
  }

  if (what === 'token' && method === 'POST') {
    const f = await readForm(req);
    const c = codes.get(f.get('code') ?? '');
    codes.delete(f.get('code') ?? ''); // one use: a replayed code finds nothing
    const secret = f.get('client_secret') ?? '';
    const verifier = f.get('code_verifier') ?? '';
    const ok =
      c &&
      c.p === p &&
      f.get('grant_type') === 'authorization_code' &&
      f.get('client_id') === `dev-${p}` &&
      equal(secret, SECRET) &&
      f.get('redirect_uri') === c.redirect &&
      (c.challenge === '' || createHash('sha256').update(verifier).digest('base64url') === c.challenge);
    if (!ok) return json(res, app, 400, { error: 'invalid_grant' });
    if (p === 'facebook') {
      const at = token(24);
      access.set(at, { who: c.who, at: Date.now() });
      return json(res, app, 200, { access_token: at, token_type: 'bearer', expires_in: 3600 });
    }
    const now = Math.floor(Date.now() / 1000);
    const claims: Record<string, unknown> = {
      iss: c.fault === 'iss' ? `${base}-other` : base,
      aud: c.fault === 'aud' ? 'someone-else' : `dev-${p}`,
      sub: `dev-${p}-${c.who.key}`,
      iat: now,
      exp: c.fault === 'exp' ? now - 3600 : now + 300,
      nonce: c.fault === 'nonce' ? 'not-the-nonce-we-sent' : c.nonce,
      email: c.who.email,
      email_verified: p === 'apple' ? String(c.who.verified) : c.who.verified,
      name: c.who.name,
    };
    let signer = sign(keys);
    if (c.fault === 'sig') {
      wrongKeys ??= generateKeyPairSync('rsa', { modulusLength: 2048 });
      signer = sign(wrongKeys);
    }
    return json(res, app, 200, {
      token_type: 'Bearer',
      expires_in: 300,
      id_token: signJwt({ alg: 'RS256', kid: KID, typ: 'JWT' }, claims, signer),
    });
  }

  if (what === 'me' && method === 'GET' && p === 'facebook') {
    const at = access.get(param(url, 'access_token'));
    const proof = createHmac('sha256', SECRET).update(param(url, 'access_token')).digest('hex');
    if (!at || !equal(param(url, 'appsecret_proof'), proof))
      return json(res, app, 401, { error: { message: 'Invalid OAuth access token.' } });
    return json(res, app, 200, { id: `dev-${p}-${at.who.key}`, name: at.who.name, email: at.who.email });
  }
  throw new HttpError(404, 'Not found.', 'not_found');
}
