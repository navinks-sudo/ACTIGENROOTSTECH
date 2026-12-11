import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deviceLabel, fromB64u, passkeyProblem, toB64u } from '../src/features/settings/passkey.ts';
import { linkify } from '../src/pages/mailLinks.ts';
import { ssoNotice } from '../src/pages/socialNotice.ts';

test('base64url goes both ways, with no padding and the URL-safe letters', () => {
  const bytes = new Uint8Array([0, 251, 255, 62, 63, 1, 2]);
  const s = toB64u(bytes);
  assert.equal(s, Buffer.from(bytes).toString('base64url'));
  assert.ok(!/[+/=]/.test(s));
  assert.deepEqual([...fromB64u(s)], [...bytes]);
  assert.deepEqual([...fromB64u(toB64u(new Uint8Array(0)))], []);
  assert.equal(toB64u(bytes.buffer), s);
});

test('the passkey words: a cancel is plain, a number address is explained', () => {
  assert.match(passkeyProblem(new DOMException('x', 'NotAllowedError')), /cancelled/);
  assert.match(passkeyProblem(new DOMException('x', 'SecurityError')), /localhost/);
  assert.equal(passkeyProblem(new Error('From the server.')), 'From the server.');
  assert.equal(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows computer');
});

test('the local mailbox links only to this app, as paths', () => {
  const t = 'Open https://127.0.0.1:8090/verify/abc?x=1 now. Not https://evil.example/verify/abc.';
  assert.deepEqual(linkify(t, 'http://localhost:8090'), [
    { text: 'Open ' },
    { link: '/verify/abc?x=1' },
    { text: ' now. Not ' },
    { text: 'https://evil.example/verify/abc.' },
  ]);
  assert.deepEqual(linkify('no links', 'http://a'), [{ text: 'no links' }]);
});

test('single sign-on reasons have plain words and unknown ones are silent', () => {
  assert.match(ssoNotice(new URLSearchParams('sso=no_account')), /invite you/);
  assert.equal(ssoNotice(new URLSearchParams('sso=<script>')), '');
  assert.equal(ssoNotice(new URLSearchParams('')), '');
});
