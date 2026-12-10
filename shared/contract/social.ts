import { z } from 'zod';
import { ep } from '../api.ts';
import { AccountType, Empty, Ok, Text } from '../schema.ts';
import { Password } from './auth.ts';

export const Provider = z.enum(['google', 'microsoft', 'apple', 'facebook']);
export type Provider = z.infer<typeof Provider>;
export const PROVIDER_LABEL: Record<Provider, string> = { google: 'Google', microsoft: 'Microsoft', apple: 'Apple', facebook: 'Facebook' };

/** Why a social sign-in stopped. The sign-in screen shows plain words for each. */
export const SocialFail = z.enum(['cancelled', 'unverified', 'provider_error', 'blocked', 'expired', 'taken', 'busy']);
export type SocialFail = z.infer<typeof SocialFail>;

const On = z.object({ google: z.boolean(), microsoft: z.boolean(), apple: z.boolean(), facebook: z.boolean() });
const Stage = z.enum(['mfa', 'full']);

export const social = {
  /** Which buttons work on this server. A provider is on only when its keys are filled in (or the test provider is on). */
  providers: ep('GET', '/api/auth/social/providers', Empty, On),
  /** A page address, not a data call: the browser is sent on to the provider. */
  start: ep('GET', '/api/auth/social/:provider/start', z.object({ link: z.literal('1').optional() }), Ok),
  /** The provider sends the person back here. */
  back: ep(
    'GET',
    '/api/auth/social/:provider/callback',
    z.object({ code: z.string().max(4096).optional(), state: z.string().max(300).optional(), error: z.string().max(100).optional() }),
    Ok,
  ),
  /** Apple sends the person back with a form post instead. */
  backPost: ep('POST', '/api/auth/social/apple/callback', Empty, Ok),
  /** Who is waiting at "One more step" in this browser. */
  pending: ep(
    'GET',
    '/api/auth/social/pending',
    Empty,
    z.object({ kind: z.enum(['new', 'link']), provider: Provider, email: z.string(), name: z.string() }),
  ),
  /** A brand-new person says what they will use ACTIGEN for and agrees to the terms. */
  create: ep(
    'POST',
    '/api/auth/social/new',
    z.object({ accountType: AccountType, orgName: Text(120).optional(), agree: z.literal(true) }),
    z.object({ stage: Stage, accountType: AccountType }),
  ),
  /** The owner of an existing account proves it with the password, then the login is linked. */
  link: ep('POST', '/api/auth/social/link', z.object({ password: Password }), z.object({ stage: Stage })),
  cancel: ep('POST', '/api/auth/social/cancel', Empty, Ok),
  methods: ep(
    'GET',
    '/api/account/sign-in-methods',
    Empty,
    z.object({
      methods: z.array(z.object({ provider: Provider, email: z.string(), since: z.string() })),
      password: z.boolean(),
      available: On,
    }),
  ),
  unlink: ep('POST', '/api/account/sign-in-methods/unlink', z.object({ provider: Provider }), Ok),
};
