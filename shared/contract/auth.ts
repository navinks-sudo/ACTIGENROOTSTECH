import { z } from 'zod';
import { ep } from '../api.ts';
import { AccountType, Email, Empty, Id, Level, Name, Ok, RoleKey, Text } from '../schema.ts';

export const NavItem = z.object({
  key: z.string(),
  to: z.string(),
  group: z.enum(['main', 'yours', 'admin', 'rail']),
  count: z.number().int().optional(),
});
export type NavItem = z.infer<typeof NavItem>;

export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  role: RoleKey,
  roleLabel: z.string(),
  baseRole: RoleKey,
  roleKind: z.enum(['customer', 'guest', 'support']),
  spaceId: Id.nullable(),
  spaceName: z.string(),
  accountType: AccountType.nullable(),
  sample: z.boolean(),
  csrf: z.string(),
  stage: z.enum(['mfa', 'full']),
  mustChange: z.boolean(),
  mfa: z.object({ enabled: z.boolean(), required: z.boolean() }),
  nav: z.array(NavItem),
  platform: z.record(z.string(), Level),
  engine: z.object({ connected: z.boolean(), name: z.string() }),
  scanner: z.object({ available: z.boolean(), name: z.string() }),
  balance: z.object({ balance: z.number().int(), available: z.number().int() }).nullable(),
});
export type Me = z.infer<typeof Me>;

export const Password = z.string().min(1).max(200);
export const Token = z.string().min(20).max(100);
export const MailMode = z.enum(['smtp', 'outbox', 'off']);
const B64u = z
  .string()
  .max(16_384)
  .regex(/^[A-Za-z0-9_-]*$/);
/** What the browser hands back after a passkey sign-in (navigator.credentials.get), each part base64url. */
export const Assertion = z.object({
  id: B64u.min(1).max(1400),
  clientDataJSON: B64u,
  authenticatorData: B64u,
  signature: B64u,
});
export type Assertion = z.infer<typeof Assertion>;
export const Attestation = z.object({ clientDataJSON: B64u, attestationObject: B64u });
export const auth = {
  login: ep(
    'POST',
    '/api/auth/login',
    z.object({ email: Email, password: Password }),
    z.object({ stage: z.enum(['mfa', 'full']), mustChange: z.boolean(), mfaEnrol: z.boolean() }),
  ),
  mfa: ep('POST', '/api/auth/mfa', z.object({ code: z.string().min(6).max(20) }), z.object({ stage: z.literal('full') })),
  mfaStart: ep('POST', '/api/auth/mfa/start', Empty, z.object({ secret: z.string(), uri: z.string() })),
  mfaConfirm: ep('POST', '/api/auth/mfa/confirm', z.object({ code: z.string().length(6) }), z.object({ recovery: z.array(z.string()) })),
  /** Asks without causing a 401 in the browser console: signed-out visitors get a plain no. */
  state: ep('GET', '/api/session/state', Empty, z.object({ signedIn: z.boolean() })),
  ping: ep('GET', '/api/session/ping', Empty, Ok),
  logout: ep('POST', '/api/auth/logout', Empty, Ok),
  session: ep('GET', '/api/session', Empty, Me),
  changePassword: ep('POST', '/api/auth/password', z.object({ current: Password, next: Password }), Ok),
  forgot: ep('POST', '/api/auth/forgot', z.object({ email: Email }), Ok),
  reset: ep('POST', '/api/auth/reset', z.object({ token: z.string().min(20).max(100), next: Password }), Ok),
  acceptInvite: ep('POST', '/api/auth/invite/accept', z.object({ token: z.string().min(20).max(100), name: Name, password: Password }), Ok),
  inviteInfo: ep(
    'GET',
    '/api/auth/invite',
    z.object({ token: z.string().min(20).max(100) }),
    z.object({ email: z.string(), spaceName: z.string(), roleLabel: z.string() }),
  ),
  /** Local mode only: makes an account and its workspace straight away, because there is no e-mail to confirm the address. */
  signupLocal: ep(
    'POST',
    '/api/auth/signup-local',
    z.object({ name: Name, email: Email, password: Password, accountType: AccountType, orgName: Text(120).optional() }),
    z.object({ stage: z.enum(['mfa', 'full']) }),
  ),
  guestJoin: ep('POST', '/api/auth/guest', z.object({ code: Text(40).min(4) }), Ok),
  /** What this server can do before sign-in: how mail goes out, and whether the local mailbox exists. */
  options: ep('GET', '/api/auth/options', Empty, z.object({ mail: MailMode, localMailbox: z.boolean() })),
  /** Sign-up with e-mail confirmation. The answer is the same whether or not the address already has an account. */
  signup: ep(
    'POST',
    '/api/auth/signup',
    z.object({
      name: Name,
      email: Email,
      password: Password,
      accountType: AccountType,
      orgName: Text(120).optional(),
      terms: z.literal(true),
      termsVersion: Text(40).min(1),
      news: z.boolean(),
    }),
    Ok,
  ),
  signupResend: ep('POST', '/api/auth/signup/resend', z.object({ email: Email }), Ok),
  /** The link in the confirmation e-mail: confirms the address, opens the workspace and signs the person in. */
  verify: ep('POST', '/api/auth/verify', z.object({ token: Token }), z.object({ stage: z.enum(['mfa', 'full']) })),
  passkeyOptions: ep(
    'POST',
    '/api/auth/passkey/options',
    Empty,
    z.object({ challenge: z.string(), rpId: z.string(), timeout: z.number() }),
  ),
  passkeyLogin: ep('POST', '/api/auth/passkey', Assertion, z.object({ stage: z.enum(['mfa', 'full']), mustChange: z.boolean() })),
};
