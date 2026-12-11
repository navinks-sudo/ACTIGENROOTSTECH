// The signed-in person's own account: where they are signed in, passkeys, e-mail address, deleting the account.
// Also single sign-on for an organisation (set by its Admin) and the local mailbox (local and test runs only).
import { z } from 'zod';
import { ep } from '../api.ts';
import { Email, Empty, Iso, Name, Ok, Text } from '../schema.ts';
import { Assertion, Attestation, Password, Token } from './auth.ts';

const Session = z.object({ id: z.string(), device: z.string(), ip: z.string(), created: Iso, seen: Iso, current: z.boolean() });
const Passkey = z.object({ id: z.string(), name: z.string(), created: Iso, lastUsed: Iso.nullable() });
/** Proof that it is really the owner: the password, or a passkey sign-in made just now. */
const Recheck = z.object({ password: Password.optional(), passkey: Assertion.optional() });
const SsoIn = z.object({
  issuer: z.url().max(300),
  clientId: Text(200).min(1),
  /** Left out to keep the secret already saved. Never sent back. */
  clientSecret: z.string().min(1).max(500).optional(),
  domain: Text(120)
    .min(3)
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, 'Use a domain like example.org'),
});

export const account = {
  sessions: ep('GET', '/api/account/sessions', Empty, z.object({ sessions: z.array(Session) })),
  endSession: ep('DELETE', '/api/account/sessions/:id', Empty, Ok),
  endOthers: ep('POST', '/api/account/sessions/end-others', Empty, z.object({ ended: z.number().int() })),

  passkeys: ep('GET', '/api/account/passkeys', Empty, z.object({ passkeys: z.array(Passkey) })),
  passkeyStart: ep(
    'POST',
    '/api/account/passkeys/start',
    Empty,
    z.object({
      challenge: z.string(),
      rpId: z.string(),
      rpName: z.string(),
      userId: z.string(),
      userName: z.string(),
      displayName: z.string(),
      exclude: z.array(z.string()),
      timeout: z.number(),
    }),
  ),
  passkeyAdd: ep('POST', '/api/account/passkeys', Attestation.extend({ name: Name }), z.object({ id: z.string() })),
  passkeyRename: ep('POST', '/api/account/passkeys/:id/name', z.object({ name: Name }), Ok),
  passkeyRemove: ep('DELETE', '/api/account/passkeys/:id', Empty, Ok),

  /** Asks to move the account to a new address. Nothing changes until a link sent to the new address is opened. */
  emailStart: ep('POST', '/api/account/email', z.object({ email: Email, password: Password }), Ok),
  /** The link in that e-mail. Works in any browser: the link is the proof. */
  emailConfirm: ep('POST', '/api/account/email/confirm', z.object({ token: Token }), Ok),

  /** Deletes the account after 7 days. Signing in again before then keeps it. */
  remove: ep('POST', '/api/account/delete', Recheck, z.object({ after: Iso })),

  sso: ep(
    'GET',
    '/api/admin/sso',
    Empty,
    z.object({
      config: z.object({ issuer: z.string(), clientId: z.string(), domain: z.string(), secretSaved: z.boolean(), updated: Iso }).nullable(),
      callback: z.string(),
    }),
  ),
  ssoSave: ep('PUT', '/api/admin/sso', SsoIn, Ok),
  ssoRemove: ep('DELETE', '/api/admin/sso', Empty, Ok),
  /** Signed out: finds the organisation from the address and says where to send the browser. */
  ssoStart: ep('POST', '/api/auth/sso/start', z.object({ email: Email }), z.object({ url: z.string() })),
  /** The organisation's sign-in service sends the person back here. A page address, not a data call. */
  ssoBack: ep(
    'GET',
    '/api/auth/sso/callback',
    z.object({ code: z.string().max(4096).optional(), state: z.string().max(300).optional(), error: z.string().max(100).optional() }),
    Ok,
  ),

  /** Local and test runs only: every message the server would have sent. */
  devMail: ep(
    'GET',
    '/api/dev/mail',
    Empty,
    z.object({ messages: z.array(z.object({ id: z.number(), to: z.string(), subject: z.string(), text: z.string(), at: Iso })) }),
  ),
};
