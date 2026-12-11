import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isStaleBuild, reloadForUpdate } from '../src/staleBuild.ts';

describe('stale build after an update', () => {
  it('knows a missing page-code error', () => {
    assert.ok(isStaleBuild(new TypeError('Failed to fetch dynamically imported module: http://x/assets/a.js')));
    assert.ok(!isStaleBuild(new Error('Cannot read properties of undefined')));
  });
  it('reloads once, then lets the error show', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    let n = 0;
    assert.equal(
      reloadForUpdate(store, () => n++),
      true,
    );
    assert.equal(
      reloadForUpdate(store, () => n++),
      false,
    );
    assert.equal(n, 1);
  });
});
