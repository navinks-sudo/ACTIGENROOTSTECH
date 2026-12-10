import assert from 'node:assert/strict';
import { test } from 'node:test';
import { givenAlike, nameReasons, soundex } from '../names.ts';

test('names that sound alike share a sound key', () => {
  assert.equal(soundex('Walsh'), 'W420');
  assert.equal(soundex('Welsh'), 'W420');
  assert.equal(soundex('Walshe'), 'W420');
  assert.equal(soundex('Robert'), 'R163');
  assert.equal(soundex('Ashcraft'), 'A261');
  assert.equal(soundex(''), '');
});
test('two names are compared by spelling and by sound, with the reason in words', () => {
  assert.deepEqual(nameReasons('Mary Walsh', 'mary  walsh'), ['Same name']);
  assert.deepEqual(nameReasons('Mary Walsh', 'Mary Welsh'), ['Almost the same spelling']);
  assert.deepEqual(nameReasons('Mary Walshe', 'Mary Welsh'), ['Surname spelt differently but sounds the same']);
  assert.deepEqual(nameReasons('Tom Walshe', 'Mary Welsh'), [], 'different given names are not the same person');
  assert.ok(givenAlike('M. Walsh', 'Mary Walsh'));
});
