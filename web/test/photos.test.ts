import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boxBetween, cropOf, fitBox, overlapShare, readingOrder, toPixels } from '../src/features/photos/geometry.ts';

describe('album page and face box geometry', () => {
  it('draws a box in any direction and keeps it inside the picture', () => {
    assert.deepEqual(boxBetween({ x: 0.75, y: 0.5 }, { x: 0.25, y: 0.25 }), { x: 0.25, y: 0.25, w: 0.5, h: 0.25 });
    assert.deepEqual(fitBox({ x: 0.9, y: -0.2, w: 0.3, h: 0.3 }), { x: 0.7, y: 0, w: 0.3, h: 0.3 });
    assert.deepEqual(fitBox({ x: 0.5, y: 0.5, w: 0, h: 0 }, 0.04), { x: 0.5, y: 0.5, w: 0.04, h: 0.04 });
  });
  it('turns a box into whole pixels that never run past the edge', () => {
    assert.deepEqual(toPixels({ x: 0.25, y: 0.5, w: 0.5, h: 0.5 }, 800, 600), { sx: 200, sy: 300, sw: 400, sh: 300 });
    assert.deepEqual(toPixels({ x: 0.999, y: 0, w: 0.5, h: 1 }, 100, 50), { sx: 99, sy: 0, sw: 1, sh: 50 });
  });
  it('shows exactly the box of a picture as a crop', () => {
    assert.deepEqual(cropOf({ x: 0, y: 0, w: 1, h: 1 }), { size: '100.000% 100.000%', position: '0% 0%' });
    assert.deepEqual(cropOf({ x: 0.5, y: 0.25, w: 0.5, h: 0.5 }), { size: '200.000% 200.000%', position: '100.000% 50.000%' });
  });
  it('orders album photos as a person reads the page: rows, then left to right', () => {
    const page = [
      { id: 'd', x: 0.55, y: 0.56, w: 0.4, h: 0.4 },
      { id: 'a', x: 0.05, y: 0.05, w: 0.4, h: 0.4 },
      { id: 'c', x: 0.05, y: 0.55, w: 0.4, h: 0.4 },
      { id: 'b', x: 0.55, y: 0.08, w: 0.4, h: 0.4 },
    ];
    assert.deepEqual(
      readingOrder(page).map((b) => b.id),
      ['a', 'b', 'c', 'd'],
    );
  });
  it('spots a photo drawn twice', () => {
    const a = { x: 0.1, y: 0.1, w: 0.4, h: 0.4 };
    assert.equal(overlapShare(a, { x: 0.6, y: 0.6, w: 0.2, h: 0.2 }), 0);
    assert.ok(overlapShare(a, { x: 0.12, y: 0.12, w: 0.36, h: 0.36 }) > 0.9);
  });
});
