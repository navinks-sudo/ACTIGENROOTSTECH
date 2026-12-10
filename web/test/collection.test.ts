import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arrowTarget, nextSort, parseView, sortItems, toggleAll, toggleKey, viewKey } from '../src/ui/collection.ts';

describe('the view a screen shows', () => {
  it('reads only the three known words', () => {
    assert.equal(parseView('grid'), 'grid');
    assert.equal(parseView('thumbs'), 'thumbs');
    assert.equal(parseView('table'), 'table');
    assert.equal(parseView('list'), null);
    assert.equal(parseView(''), null);
    assert.equal(parseView(null), null);
    assert.equal(parseView(undefined), null);
  });
  it('is remembered under the name of the screen', () => {
    assert.equal(viewKey('documents'), 'actigen.view.documents');
  });
  it('moves with the arrow keys, wraps round, and ignores other keys', () => {
    assert.equal(arrowTarget('grid', 'ArrowRight'), 'thumbs');
    assert.equal(arrowTarget('table', 'ArrowRight'), 'grid');
    assert.equal(arrowTarget('grid', 'ArrowLeft'), 'table');
    assert.equal(arrowTarget('thumbs', 'Home'), 'grid');
    assert.equal(arrowTarget('thumbs', 'End'), 'table');
    assert.equal(arrowTarget('grid', 'a'), null);
    assert.equal(arrowTarget('grid', 'Enter'), null);
  });
});

describe('sorting', () => {
  const rows = [
    { n: 'b', v: 2 },
    { n: 'a', v: null },
    { n: 'c', v: 10 },
    { n: 'd', v: 2 },
  ];
  it('puts numbers in number order, not text order', () => {
    assert.deepEqual(
      sortItems(rows, (r) => r.v, 'asc').map((r) => r.n),
      ['b', 'd', 'c', 'a'],
    );
  });
  it('keeps empty values last in both directions and equal values in their order', () => {
    assert.deepEqual(
      sortItems(rows, (r) => r.v, 'desc').map((r) => r.n),
      ['c', 'b', 'd', 'a'],
    );
  });
  it('sorts text without caring about capitals and reads numbers inside it', () => {
    const names = [{ n: 'file 10' }, { n: 'File 2' }, { n: 'apple' }];
    assert.deepEqual(
      sortItems(names, (r) => r.n, 'asc').map((r) => r.n),
      ['apple', 'File 2', 'file 10'],
    );
  });
  it('leaves the order alone when there is nothing to sort by', () => {
    assert.equal(sortItems(rows, undefined, 'asc'), rows);
  });
  it('a click on a column: new column ascending, same column descending, then off', () => {
    assert.deepEqual(nextSort(null, 'a'), { column: 'a', dir: 'asc' });
    assert.deepEqual(nextSort({ column: 'a', dir: 'asc' }, 'a'), { column: 'a', dir: 'desc' });
    assert.equal(nextSort({ column: 'a', dir: 'desc' }, 'a'), null);
    assert.deepEqual(nextSort({ column: 'a', dir: 'desc' }, 'b'), { column: 'b', dir: 'asc' });
  });
});

describe('selection', () => {
  it('ticks and unticks one item and returns a new set', () => {
    const none = new Set<string>();
    const one = toggleKey(none, 'x');
    assert.deepEqual([...one], ['x']);
    assert.equal(none.size, 0);
    assert.equal(toggleKey(one, 'x').size, 0);
  });
  it('select all ticks every item shown, a second press unticks them, and other ticks stay', () => {
    const all = toggleAll(new Set(['z']), ['a', 'b']);
    assert.deepEqual([...all].sort(), ['a', 'b', 'z']);
    assert.deepEqual([...toggleAll(all, ['a', 'b'])], ['z']);
    assert.deepEqual([...toggleAll(new Set(['a']), ['a', 'b'])].sort(), ['a', 'b']);
  });
});
