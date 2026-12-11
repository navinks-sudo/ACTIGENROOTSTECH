import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Config } from './config.ts';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly extra: Record<string, unknown>;
  constructor(status: number, message: string, code = 'error', extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const nonce = (): string => randomBytes(16).toString('base64');
/** Strict policy: nothing inline, nothing from other sites, no eval. The page gets one nonce per response. */
export function securityHeaders(n: string | null, cfg: Config): Record<string, string> {
  const scripts = n ? `'self' 'nonce-${n}'` : "'none'";
  const h: Record<string, string> = {
    'Content-Security-Policy': [
      "default-src 'none'",
      `script-src ${scripts}`,
      `style-src 'self'${n ? ` 'nonce-${n}'` : ''}`,
      "img-src 'self' blob: data:",
      "media-src 'self' blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "manifest-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      'upgrade-insecure-requests',
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()',
    'X-Frame-Options': 'DENY',
    'X-Permitted-Cross-Domain-Policies': 'none',
  };
  if (cfg.cookieSecure) h['Strict-Transport-Security'] = 'max-age=31536000';
  return h;
}

export function sendJson(
  res: ServerResponse,
  cfg: Config,
  status: number,
  body: unknown,
  extra: Record<string, string | string[]> = {},
): void {
  res.writeHead(status, {
    ...securityHeaders(null, cfg),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extra,
  });
  res.end(JSON.stringify(body));
}

const BODY_LIMIT = 256 * 1024;
/** Reads a JSON body of at most 256 KB and checks it against the schema. */
export async function readJson<S extends z.ZodType>(req: IncomingMessage, schema: S): Promise<z.infer<S>> {
  const type = req.headers['content-type'] ?? '';
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const piece of req) {
    const c = Buffer.isBuffer(piece) ? piece : Buffer.from(String(piece));
    size += c.length;
    if (size > BODY_LIMIT) throw new HttpError(413, 'That request is too large.', 'too_large');
    chunks.push(c);
  }
  let raw: unknown = {};
  if (size > 0) {
    if (!type.startsWith('application/json')) throw new HttpError(415, 'Send JSON.', 'bad_type');
    try {
      raw = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw new HttpError(400, 'That request could not be read.', 'bad_json');
    }
  }
  return parseWith(schema, raw);
}
export function parseWith<S extends z.ZodType>(schema: S, raw: unknown): z.infer<S> {
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const first = r.error.issues[0];
  const field = first?.path.join('.') ?? '';
  // the key in plain words for the sentence (newPassword, new_password: "new password"); the key itself goes in `field` so a form can mark that box
  const words = field
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.]/g, ' ')
    .toLowerCase();
  throw new HttpError(400, `Please check what you entered${words ? ` (${words})` : ''}.`, 'invalid', {
    ...(field ? { field } : {}),
    fields: r.error.issues.slice(0, 8).map((i) => i.path.join('.')),
  });
}

export function cookieValue(req: IncomingMessage, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}
export const cookieName = (cfg: Config): string => (cfg.cookieSecure ? '__Host-actigen' : 'actigen');
export function setCookie(cfg: Config, value: string, maxAgeSeconds: number): string {
  return `${cookieName(cfg)}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${cfg.cookieSecure ? '; Secure' : ''}`;
}
export const clientIp = (req: IncomingMessage, cfg: Config): string => {
  if (cfg.trustProxy) {
    const last = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')
      .pop()
      ?.trim();
    if (last) return last;
  }
  return req.socket.remoteAddress ?? '?';
};
export const maskIp = (ip: string): string => ip.replace(/(\d+\.\d+\.\d+)\.\d+$/, '$1.0').replace(/(:[0-9a-f]*){2}$/i, ':0:0');

const FORM_LIMIT = 32 * 1024;
/** Reads a small form post (the kind a provider's page or Apple sends back), at most 32 KB. */
export async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  if (!(req.headers['content-type'] ?? '').startsWith('application/x-www-form-urlencoded'))
    throw new HttpError(415, 'Send a form.', 'bad_type');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const piece of req) {
    const c = Buffer.isBuffer(piece) ? piece : Buffer.from(String(piece));
    size += c.length;
    if (size > FORM_LIMIT) throw new HttpError(413, 'That request is too large.', 'too_large');
    chunks.push(c);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

/** The cookie that ties a trip to a provider to the browser that started it. Not the session. Lax so it comes back with the provider's redirect;
 *  None only for Apple, which sends the person back with a cross-site form post. */
export const SOCIAL_COOKIE = 'actigen-social';
export function socialCookie(cfg: Config, value: string, maxAgeSeconds: number, crossSitePost = false): string {
  const same = crossSitePost && cfg.cookieSecure ? 'None' : 'Lax';
  return `${SOCIAL_COOKIE}=${value}; HttpOnly; SameSite=${same}; Path=/api/auth/social; Max-Age=${maxAgeSeconds}${cfg.cookieSecure ? '; Secure' : ''}`;
}
/** Sends the browser on to another address of ours or of a provider, with cookies if there are any. */
export function redirect(res: ServerResponse, cfg: Config, to: string, cookies: string[] = []): void {
  res.writeHead(302, {
    ...securityHeaders(null, cfg),
    Location: to,
    'Cache-Control': 'no-store',
    ...(cookies.length ? { 'Set-Cookie': cookies } : {}),
  });
  res.end();
}
