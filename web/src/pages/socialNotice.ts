// The plain words for a social sign-in that stopped. The server sends the person back with ?social=<reason>&p=<provider>.
import { PROVIDER_LABEL, Provider, SocialFail } from '../../../shared/contract/social.ts';

const WORDS: Record<SocialFail, (who: string) => string> = {
  cancelled: () => 'Sign-in was cancelled. Nothing was changed.',
  unverified: (who) =>
    `${who} has not confirmed your e-mail address, so ACTIGEN cannot use it. Confirm it with ${who} and try again, or sign in with your password.`,
  provider_error: (who) => `${who} could not finish the sign-in. Try again in a moment, or sign in with your password.`,
  blocked: () => 'This account cannot sign in this way. It uses a password and a second step, or it has been switched off.',
  expired: () => 'That sign-in took too long or could not be checked. Please start again.',
  taken: (who) => `That ${who} login is already linked to another ACTIGEN account.`,
  busy: () => 'Too many tries. Wait a minute and try again.',
};
/** The sentence for the failure in the address, or an empty string when there is none. */
export function socialNotice(query: URLSearchParams): string {
  const why = SocialFail.safeParse(query.get('social'));
  if (!why.success) return '';
  const p = Provider.safeParse(query.get('p'));
  return WORDS[why.data](p.success ? PROVIDER_LABEL[p.data] : 'The provider');
}

const SSO: Record<string, string> = {
  cancelled: 'Sign-in was cancelled. Nothing was changed.',
  failed: 'Your organisation’s sign-in could not be checked. Try again, or ask your administrator.',
  expired: 'That sign-in took too long or was started in another browser. Please start again.',
  wrong_domain: 'Your organisation’s service gave an address outside your organisation’s domain.',
  no_account: 'You do not have a place in this workspace yet. Ask your administrator to invite you.',
  blocked: 'This account cannot sign in right now. Ask your administrator.',
  busy: 'Too many tries. Wait a minute and try again.',
};
/** The sentence for a single sign-on that stopped (?sso=<reason>), or an empty string. */
export const ssoNotice = (query: URLSearchParams): string => SSO[query.get('sso') ?? ''] ?? '';
