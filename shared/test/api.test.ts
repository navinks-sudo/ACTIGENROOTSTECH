import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fill } from '../api.ts';

test('a path is filled from its values, and a missing value fails loudly', () => {
  assert.equal(fill('/api/features/:n/jobs', { n: 14 }), '/api/features/14/jobs');
  assert.equal(fill('/api/files/:id/pages/:page', { id: 'a b', page: 2 }), '/api/files/a%20b/pages/2');
  assert.equal(fill('/api/files'), '/api/files');
  assert.throws(() => fill('/api/features/:n/jobs'), /No value for :n/);
  assert.throws(() => fill('/api/files/:id', { id: '' }), /No value for :id/);
});
