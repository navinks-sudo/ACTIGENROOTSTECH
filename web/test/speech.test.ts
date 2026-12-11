import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankedVoices, sentences } from '../src/features/ask/speech.ts';

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, voiceURI: name });

test('natural voices in the page language come first; other languages are left out', () => {
  const got = rankedVoices(
    [
      v('Microsoft Zira - English (United States)', 'en-US'),
      v('Google UK English Female', 'en-GB', false),
      v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', false),
      v('Microsoft Hazel - English (United Kingdom)', 'en-GB'),
      v('Google Deutsch', 'de-DE', false),
    ],
    'en-GB',
  ).map((x) => x.name);
  assert.deepEqual(got, [
    'Microsoft Sonia Online (Natural) - English (United Kingdom)',
    'Google UK English Female',
    'Microsoft Hazel - English (United Kingdom)',
    'Microsoft Zira - English (United States)',
  ]);
});

test('answers are read sentence by sentence, short bits joined to the one before', () => {
  assert.deepEqual(sentences('Yes. Thomas sailed to Boston in 1921 with his brother. He opened a shop in 1937!'), [
    'Yes. Thomas sailed to Boston in 1921 with his brother.',
    'He opened a shop in 1937!',
  ]);
  assert.deepEqual(sentences(''), []);
});
