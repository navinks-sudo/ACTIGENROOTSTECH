import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { people } from '../contract/people.ts';

describe('changing a person', () => {
  it('keeps the fields that are not sent (renaming does not wipe dates or notes)', () => {
    assert.deepEqual(people.edit.in.parse({ name: 'Mary Walsh' }), { name: 'Mary Walsh' });
  });
});
