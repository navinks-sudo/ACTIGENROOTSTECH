// The browser half of passkeys: asks the device to make or use a key, and turns its answer into base64url text for the server.
import { account } from '../../../../shared/contract/account.ts';
import { auth, type Assertion } from '../../../../shared/contract/auth.ts';
import { call } from '../../api.ts';

export function toB64u(b: ArrayBuffer | Uint8Array): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64u(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const passkeysWork = (): boolean => typeof window !== 'undefined' && 'PublicKeyCredential' in window && !!navigator.credentials;
/** Why a passkey step stopped, in plain words. The device's own "cancelled" is not an error worth shouting about. */
export const passkeyProblem = (e: unknown): string =>
  e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError')
    ? 'The passkey step was cancelled or timed out.'
    : e instanceof DOMException && e.name === 'InvalidStateError'
      ? 'This device already has a passkey for your account.'
      : e instanceof DOMException && e.name === 'SecurityError'
        ? 'Passkeys need the site to be opened by its name (for example localhost), not by a number address.'
        : e instanceof Error
          ? e.message
          : 'The passkey step did not work.';

/** Asks the device for a passkey sign-in and returns the signed answer. */
export async function passkeyAssertion(): Promise<Assertion> {
  const o = await call(auth.passkeyOptions);
  const cred = await navigator.credentials.get({
    publicKey: { challenge: fromB64u(o.challenge), rpId: o.rpId, timeout: o.timeout, userVerification: 'required' },
  });
  if (!(cred instanceof PublicKeyCredential) || !(cred.response instanceof AuthenticatorAssertionResponse))
    throw new Error('The device did not give a passkey.');
  return {
    id: cred.id,
    clientDataJSON: toB64u(cred.response.clientDataJSON),
    authenticatorData: toB64u(cred.response.authenticatorData),
    signature: toB64u(cred.response.signature),
  };
}

/** Makes a new passkey on this device and saves it to the account. */
export async function addPasskey(name: string): Promise<void> {
  const o = await call(account.passkeyStart);
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: fromB64u(o.challenge),
      rp: { id: o.rpId, name: o.rpName },
      user: { id: fromB64u(o.userId), name: o.userName, displayName: o.displayName },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      excludeCredentials: o.exclude.map((id) => ({ type: 'public-key', id: fromB64u(id) })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      attestation: 'none',
      timeout: o.timeout,
    },
  });
  if (!(cred instanceof PublicKeyCredential) || !(cred.response instanceof AuthenticatorAttestationResponse))
    throw new Error('The device did not make a passkey.');
  await call(account.passkeyAdd, {
    name,
    clientDataJSON: toB64u(cred.response.clientDataJSON),
    attestationObject: toB64u(cred.response.attestationObject),
  });
}

/** A name to start from: the kind of device this browser runs on. */
export function deviceLabel(ua: string): string {
  if (/iPhone|iPad/.test(ua)) return 'iPhone or iPad';
  if (/Android/.test(ua)) return 'Android phone';
  if (/Mac OS/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows computer';
  return 'This device';
}
