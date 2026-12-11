// Every one of the 161 features sits in exactly one plain group of the Studio tool list, so each one can be reached.
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { TOOL_GROUPS } from '../src/features/studio/files/toolGroups.ts';

describe('Studio tool groups', () => {
  it('hold each feature 1 to 161 exactly once', () => {
    const all = TOOL_GROUPS.flatMap((g) => g.nos);
    assert.equal(new Set(all).size, all.length, 'no feature twice');
    assert.deepEqual(
      [...all].sort((a, b) => a - b),
      Array.from({ length: 161 }, (_x, i) => i + 1),
    );
  });
});
