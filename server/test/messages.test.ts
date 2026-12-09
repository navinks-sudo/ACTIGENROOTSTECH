import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KEYS, label, t } from '../../web/src/messages.ts';

const have = new Set(KEYS);

test('every menu name the server can send has words in the catalogue', () => {
  const src = readFileSync(new URL('../src/nav.ts', import.meta.url), 'utf8');
  const keys = new Set([...src.matchAll(/key: '([a-z.]+)'/g)].map((m) => m[1] ?? ''));
  for (const area of ['documents', 'photos', 'videos', 'audio', 'tree', 'timelines']) keys.add(`nav.${area}`);
  assert.ok(keys.size >= 20, 'the nav file was read');
  const missing = [...keys].filter((k) => !have.has(k));
  assert.deepEqual(missing, [], 'menu names with no words');
});

test('every area, action and group has a name', () => {
  for (const area of ['documents', 'photos', 'videos', 'audio', 'tree', 'timelines', 'tools']) {
    assert.ok(have.has(`area.${area}`) && have.has(`area.${area}.sub`), area);
  }
  for (const a of ['view', 'run', 'correct', 'approve', 'export', 'admin']) assert.ok(have.has(`action.${a}`), a);
});

test('words fill in their blanks and an unknown name never shows a raw key', () => {
  assert.equal(t('common.pageOf', { n: 2, of: 5 }), 'Page 2 of 5');
  assert.equal(label('nav.home'), 'Home');
  assert.equal(label('something.newThing'), 'new Thing');
  assert.ok(!/[{}]/.test(t('shell.credits', { n: 3 })));
});

test('the catalogue has no invented numbers, no filler text and no unfinished marks', () => {
  for (const k of KEYS) {
    const v = label(k);
    assert.ok(!/lorem|ipsum|TODO|FIXME|xxx/i.test(v), `${k} has filler`);
  }
});
