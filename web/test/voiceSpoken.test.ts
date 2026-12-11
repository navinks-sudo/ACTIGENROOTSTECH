import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spoken } from '../src/features/ask/VoiceMode.tsx';

test('voice chat reads the answer without its source numbers', () => {
  assert.equal(spoken('Thomas sailed in **1929** (1) to Boston (2).'), 'Thomas sailed in 1929 to Boston .');
});
