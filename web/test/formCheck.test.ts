import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { looksLikeEmail, signInProblem } from '../src/pages/formCheck.ts';

test('a sign-in form names the field to fix, email first', () => {
  assert.deepEqual(signInProblem('', ''), { field: 'email', text: 'Enter your email address.' });
  assert.equal(signInProblem('maeve', 'x')?.field, 'email');
  assert.deepEqual(signInProblem('maeve@example.org', ''), { field: 'password', text: 'Enter your password.' });
  assert.equal(signInProblem(' maeve@example.org ', 'secret'), null);
  assert.deepEqual(['a@b.c', 'a b@c.d', 'a@b', '@b.c'].map(looksLikeEmail), [true, false, false, false]);
});
