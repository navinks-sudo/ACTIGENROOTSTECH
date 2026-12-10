// The browser's quality check, on made-up pictures: a flat page scores low, ruled lines tilted 3° are found, a white border is found,
// and the phone coach says the plain thing for a dark, burnt, blurred or tilted frame.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coach, levels, measure, type Gray } from '../src/quality/quality.ts';

function page(tilt: number, border = 0, edge = 255, paper = 230, ink = 30): Gray {
  const [w, h] = [400, 300];
  const px = new Float32Array(w * h).fill(paper);
  const t = Math.tan((tilt * Math.PI) / 180);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x < border || y < border || x >= w - border || y >= h - border) {
        px[y * w + x] = edge;
        continue;
      }
      // Dark lines of "text" every 20 pixels, sloping by the tilt.
      if (Math.round(y - x * t) % 20 < 3 && x % 7 !== 0) px[y * w + x] = ink;
    }
  return { w, h, px };
}
const keys = (g: Gray): string[] => coach(measure(g)).map((a) => a.key);

test('quality: tilt, border, flat page and tone levels', () => {
  assert.equal(measure(page(3)).tilt, 3);
  assert.equal(measure(page(-2)).tilt, -2);
  const straight = measure(page(0, 24));
  assert.equal(straight.tilt, 0);
  assert.ok(straight.border.top > 0.06 && straight.border.left > 0.04, JSON.stringify(straight.border));
  // The black edge of a scanner counts as border and lowers the score.
  const scanned = measure(page(0, 30, 10));
  assert.ok(scanned.border.left > 0.06 && scanned.scores.framing < 80, JSON.stringify(scanned));
  const flat = measure({ w: 100, h: 100, px: new Float32Array(10000).fill(128) });
  assert.ok(flat.score < measure(page(0)).score);
  assert.equal(flat.scores.contrast, 0);
  const rgba = new Uint8ClampedArray(400).map((_, i) => (i % 4 === 3 ? 255 : 60 + (i % 100)));
  assert.deepEqual(levels(rgba, 0, 0.01), [60, 156]);
});

test('coach: a good page passes, and each problem is named', () => {
  assert.deepEqual(keys(page(0, 20, 120)), [], 'a sharp straight page with a visible edge needs no advice');
  assert.ok(keys(page(0, 20, 120, 40, 5)).includes('dark'));
  assert.ok(keys(page(0, 20, 120, 255, 200)).includes('bright'));
  assert.ok(keys(page(4, 20, 120)).includes('tilt'));
  assert.ok(keys({ w: 100, h: 100, px: new Float32Array(10000).fill(128) }).includes('blur'));
  const good = measure(page(0, 20, 120));
  const edge = coach({ ...good, border: { top: 0, right: 0, bottom: 0, left: 0 } });
  assert.deepEqual(
    edge.map((a) => [a.key, a.hard]),
    [['edge', false]],
    'a page that fills the frame only gets a tip',
  );
});
