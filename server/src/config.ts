import { resolve } from 'node:path';
import { z } from 'zod';

const flag = z.enum(['0', '1']).transform((v) => v === '1');
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];

const Env = z.object({
  ACTIGEN_ENV: z.enum(['local', 'test', 'production']),
  // 32 random bytes, base64. Encrypts second-step secrets and connection keys. No default on purpose.
  ACTIGEN_DATA_KEY: z.string().regex(/^[A-Za-z0-9+/=_-]{43,}$/, 'must be 32 random bytes, base64'),
  ACTIGEN_HOST: z.string().default('127.0.0.1'),
  ACTIGEN_PORT: int(0, 65535).default(8090),
  ACTIGEN_PUBLIC_ORIGIN: z.url().optional(),
  ACTIGEN_DATA_DIR: z.string().default('data'),
  ACTIGEN_WEB_DIR: z.string().default('web/dist'),
  ACTIGEN_COOKIE_SECURE: flag.default(true),
  ACTIGEN_TRUST_PROXY: flag.default(false),
  ACTIGEN_SESSION_HOURS: int(1, 72).default(8),
  ACTIGEN_IDLE_MINUTES: int(1, 600).default(30),
  ACTIGEN_MAX_UPLOAD_MB: int(1, 2048).default(50),
  ACTIGEN_SPACE_QUOTA_MB: int(1, 1_000_000).default(2048),
  ACTIGEN_SPACE_FILES: int(1, 1_000_000).default(500),
  ACTIGEN_TEMP_PASSWORD_HOURS: int(1, 720).default(72),
  ACTIGEN_LOGIN_TRIES: int(1, 100).default(5),
  ACTIGEN_LOGIN_WINDOW_MIN: int(1, 1440).default(15),
  ACTIGEN_API_PER_MINUTE: int(1, 100_000).default(600),
  ACTIGEN_SCANNER: z.enum(['none', 'clamd']).default('none'),
  ACTIGEN_CLAMD_HOST: z.string().default('127.0.0.1'),
  ACTIGEN_CLAMD_PORT: int(1, 65535).default(3310),
  ACTIGEN_SCAN_REQUIRED: flag.default(false),
  ACTIGEN_AI_ENGINE: z.enum(['none']).default('none'),
  // Module 3 restorer. stub: pass-through, nothing is changed. http: the restoration service at ACTIGEN_RESTORER_URL (POST /v1/restoration/run, /evaluate).
  ACTIGEN_RESTORER: z.enum(['stub', 'http']).default('stub'),
  ACTIGEN_RESTORER_URL: z.string().default(''),
  ACTIGEN_RESTORER_TOKEN: z.string().default(''),
  // Admins and platform staff must use a second step. On by default in production; local and test runs can leave it off.
  ACTIGEN_ADMIN_MFA: flag.optional(),
  ACTIGEN_DISK_ALERT_MB: int(1, 10_000_000).default(2048),
  // Social sign-in. A provider is on only when all of its settings are filled. Left empty, its button says "Not connected".
  ACTIGEN_GOOGLE_CLIENT_ID: z.string().default(''),
  ACTIGEN_GOOGLE_CLIENT_SECRET: z.string().default(''),
  ACTIGEN_MICROSOFT_CLIENT_ID: z.string().default(''),
  ACTIGEN_MICROSOFT_CLIENT_SECRET: z.string().default(''),
  ACTIGEN_MICROSOFT_TENANT: z.string().default('common'),
  ACTIGEN_APPLE_CLIENT_ID: z.string().default(''),
  ACTIGEN_APPLE_TEAM_ID: z.string().default(''),
  ACTIGEN_APPLE_KEY_ID: z.string().default(''),
  ACTIGEN_APPLE_PRIVATE_KEY: z.string().default(''),
  ACTIGEN_FACEBOOK_APP_ID: z.string().default(''),
  ACTIGEN_FACEBOOK_APP_SECRET: z.string().default(''),
  // Facebook does not say whether an e-mail is confirmed. Leave 0 unless you have checked, at setup, that you accept its e-mails as confirmed.
  ACTIGEN_FACEBOOK_EMAIL_TRUSTED: flag.default(false),
  // 1 turns on a pretend sign-in provider on this computer for trying the whole path. Refused in production and off a loopback address.
  ACTIGEN_DEV_IDP: flag.default(false),
  // E-mail. Both set: mail goes out by SMTP. Neither set: local and test runs keep mail in a mailbox on this computer (/dev/mail); production says e-mail is not set up.
  ACTIGEN_SMTP_URL: z.string().default(''),
  ACTIGEN_MAIL_FROM: z.string().default(''),
});

export interface MailConfig {
  secure: boolean;
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}
const MAIL_FROM = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
function mailConfig(url: string, from: string): MailConfig | null {
  if (!url && !from) return null;
  const bad = (m: string): Error => new Error(`Settings are not valid:\n  ${m}`);
  if (!url || !from) throw bad('ACTIGEN_SMTP_URL and ACTIGEN_MAIL_FROM must be set together');
  const u = URL.parse(url);
  if (!u || !['smtp:', 'smtps:'].includes(u.protocol) || !u.hostname)
    throw bad('ACTIGEN_SMTP_URL: must look like smtp://user:password@host:587 or smtps://user:password@host:465');
  if (!MAIL_FROM.test(from)) throw bad('ACTIGEN_MAIL_FROM: must be one e-mail address, e.g. no-reply@example.org');
  const secure = u.protocol === 'smtps:';
  return {
    secure,
    host: u.hostname.replace(/^\[|\]$/g, ''),
    port: Number(u.port) || (secure ? 465 : 587),
    user: decodeURIComponent(u.username),
    pass: decodeURIComponent(u.password),
    from,
  };
}

export interface SocialConfig {
  google: { id: string; secret: string } | null;
  microsoft: { id: string; secret: string; tenant: string } | null;
  apple: { id: string; team: string; key: string; privateKey: string } | null;
  facebook: { id: string; secret: string; emailTrusted: boolean } | null;
  devIdp: boolean;
}

export interface Config {
  env: 'local' | 'test' | 'production';
  dataKey: Buffer;
  host: string;
  port: number;
  origin: string;
  dataDir: string;
  webDir: string;
  cookieSecure: boolean;
  trustProxy: boolean;
  sessionHours: number;
  idleMinutes: number;
  maxUploadBytes: number;
  spaceQuotaBytes: number;
  spaceFiles: number;
  tempPasswordHours: number;
  loginTries: number;
  loginWindowMs: number;
  apiPerMinute: number;
  scanner: 'none' | 'clamd';
  clamdHost: string;
  clamdPort: number;
  scanRequired: boolean;
  aiEngine: 'none';
  /** Where pages and photos are cleaned. url is empty for the stub. The token is never printed. */
  restorer: { kind: 'stub' | 'http'; url: string; token: string };
  diskAlertBytes: number;
  adminMfa: boolean;
  social: SocialConfig;
  /** null: no SMTP server is set. */
  mail: MailConfig | null;
}

/** Reads and checks every setting once. Anything wrong stops the server at start-up with a plain message (never prints values). */
export function loadConfig(env: NodeJS.ProcessEnv, root = resolve(import.meta.dirname, '..', '..')): Config {
  const r = Env.safeParse(env);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Settings are not valid:\n${lines.join('\n')}`);
  }
  const e = r.data;
  const dataKey = Buffer.from(e.ACTIGEN_DATA_KEY, 'base64');
  if (dataKey.length !== 32) throw new Error('Settings are not valid:\n  ACTIGEN_DATA_KEY: must decode to exactly 32 bytes');
  const loopback = LOOPBACK.includes(e.ACTIGEN_HOST);
  if (!e.ACTIGEN_COOKIE_SECURE && !loopback)
    throw new Error('Settings are not valid:\n  ACTIGEN_COOKIE_SECURE=0 is allowed only on a loopback address');
  if (e.ACTIGEN_ENV === 'production' && !e.ACTIGEN_PUBLIC_ORIGIN)
    throw new Error('Settings are not valid:\n  ACTIGEN_PUBLIC_ORIGIN is required in production');
  if (e.ACTIGEN_ENV === 'production' && !e.ACTIGEN_COOKIE_SECURE)
    throw new Error('Settings are not valid:\n  production needs secure cookies');
  if (e.ACTIGEN_RESTORER === 'http' && !URL.canParse(e.ACTIGEN_RESTORER_URL))
    throw new Error('Settings are not valid:\n  ACTIGEN_RESTORER=http needs ACTIGEN_RESTORER_URL, e.g. http://127.0.0.1:8103');
  if (e.ACTIGEN_DEV_IDP && (e.ACTIGEN_ENV === 'production' || !loopback))
    throw new Error('Settings are not valid:\n  ACTIGEN_DEV_IDP is allowed only on a loopback address, never in production');
  const on = (...v: string[]): boolean => v.every((x) => x.trim() !== '');
  const social: SocialConfig = {
    google: on(e.ACTIGEN_GOOGLE_CLIENT_ID, e.ACTIGEN_GOOGLE_CLIENT_SECRET)
      ? { id: e.ACTIGEN_GOOGLE_CLIENT_ID.trim(), secret: e.ACTIGEN_GOOGLE_CLIENT_SECRET.trim() }
      : null,
    microsoft: on(e.ACTIGEN_MICROSOFT_CLIENT_ID, e.ACTIGEN_MICROSOFT_CLIENT_SECRET)
      ? {
          id: e.ACTIGEN_MICROSOFT_CLIENT_ID.trim(),
          secret: e.ACTIGEN_MICROSOFT_CLIENT_SECRET.trim(),
          tenant: e.ACTIGEN_MICROSOFT_TENANT.trim() || 'common',
        }
      : null,
    apple: on(e.ACTIGEN_APPLE_CLIENT_ID, e.ACTIGEN_APPLE_TEAM_ID, e.ACTIGEN_APPLE_KEY_ID, e.ACTIGEN_APPLE_PRIVATE_KEY)
      ? {
          id: e.ACTIGEN_APPLE_CLIENT_ID.trim(),
          team: e.ACTIGEN_APPLE_TEAM_ID.trim(),
          key: e.ACTIGEN_APPLE_KEY_ID.trim(),
          // a key kept on one line in a settings file has its line breaks written as \n
          privateKey: e.ACTIGEN_APPLE_PRIVATE_KEY.replaceAll('\\n', '\n'),
        }
      : null,
    facebook: on(e.ACTIGEN_FACEBOOK_APP_ID, e.ACTIGEN_FACEBOOK_APP_SECRET)
      ? {
          id: e.ACTIGEN_FACEBOOK_APP_ID.trim(),
          secret: e.ACTIGEN_FACEBOOK_APP_SECRET.trim(),
          emailTrusted: e.ACTIGEN_FACEBOOK_EMAIL_TRUSTED,
        }
      : null,
    devIdp: e.ACTIGEN_DEV_IDP,
  };
  return {
    social,
    mail: mailConfig(e.ACTIGEN_SMTP_URL.trim(), e.ACTIGEN_MAIL_FROM.trim()),
    env: e.ACTIGEN_ENV,
    dataKey,
    host: e.ACTIGEN_HOST,
    port: e.ACTIGEN_PORT,
    origin: e.ACTIGEN_PUBLIC_ORIGIN ?? `http://${e.ACTIGEN_HOST}:${e.ACTIGEN_PORT}`,
    dataDir: resolve(root, e.ACTIGEN_DATA_DIR),
    webDir: resolve(root, e.ACTIGEN_WEB_DIR),
    cookieSecure: e.ACTIGEN_COOKIE_SECURE,
    trustProxy: e.ACTIGEN_TRUST_PROXY,
    sessionHours: e.ACTIGEN_SESSION_HOURS,
    idleMinutes: e.ACTIGEN_IDLE_MINUTES,
    maxUploadBytes: e.ACTIGEN_MAX_UPLOAD_MB * 1024 * 1024,
    spaceQuotaBytes: e.ACTIGEN_SPACE_QUOTA_MB * 1024 * 1024,
    spaceFiles: e.ACTIGEN_SPACE_FILES,
    tempPasswordHours: e.ACTIGEN_TEMP_PASSWORD_HOURS,
    loginTries: e.ACTIGEN_LOGIN_TRIES,
    loginWindowMs: e.ACTIGEN_LOGIN_WINDOW_MIN * 60_000,
    apiPerMinute: e.ACTIGEN_API_PER_MINUTE,
    scanner: e.ACTIGEN_SCANNER,
    clamdHost: e.ACTIGEN_CLAMD_HOST,
    clamdPort: e.ACTIGEN_CLAMD_PORT,
    scanRequired: e.ACTIGEN_SCAN_REQUIRED,
    aiEngine: e.ACTIGEN_AI_ENGINE,
    restorer: { kind: e.ACTIGEN_RESTORER, url: e.ACTIGEN_RESTORER_URL.trim().replace(/\/+$/, ''), token: e.ACTIGEN_RESTORER_TOKEN.trim() },
    diskAlertBytes: e.ACTIGEN_DISK_ALERT_MB * 1024 * 1024,
    adminMfa: e.ACTIGEN_ADMIN_MFA ?? e.ACTIGEN_ENV === 'production',
  };
}
