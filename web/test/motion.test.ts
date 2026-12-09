import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeSeries, linePoints, nearestIndex, niceMax, pathOf } from '../src/motion/chart.ts';
import { springDuration, springEasing, springs, staggerDelay, stagger } from '../src/motion/tokens.ts';

describe('chart helpers', () => {
  it('rounds an axis maximum up to 1, 2 or 5 times a power of ten', () => {
    assert.equal(niceMax(0), 1);
    assert.equal(niceMax(46), 50);
    assert.equal(niceMax(50), 50);
    assert.equal(niceMax(51), 100);
    assert.equal(niceMax(0.3), 0.5);
    assert.equal(niceMax(1200), 2000);
  });
  it('places points evenly and puts the highest value at the top', () => {
    const pts = linePoints([0, 5, 10], { width: 100, height: 50, pad: 5 });
    assert.deepEqual(
      pts.map((p) => p.x),
      [5, 50, 95],
    );
    assert.equal(pts[0]?.y, 45);
    assert.equal(pts[2]?.y, 5);
  });
  it('keeps a flat series, a single value and a fixed axis inside the box', () => {
    assert.equal(linePoints([3, 3, 3], { width: 100, height: 40, pad: 4 })[1]?.y, 20);
    assert.equal(linePoints([7], { width: 100, height: 40, pad: 4 })[0]?.x, 50);
    assert.equal(linePoints([25], { width: 100, height: 100, pad: 0 }, 0, 50)[0]?.y, 50);
    assert.equal(pathOf(linePoints([1, 2], { width: 10, height: 10, pad: 0 })), 'M0 10 L10 0');
  });
  it('finds the nearest point to a position, and stays in range', () => {
    assert.equal(nearestIndex(0, 100, 5), 0);
    assert.equal(nearestIndex(49, 100, 5), 2);
    assert.equal(nearestIndex(500, 100, 5), 4);
    assert.equal(nearestIndex(-20, 100, 5), 0);
    assert.equal(nearestIndex(10, 100, 1), 0);
  });
  it('describes a series in words, including when it is empty', () => {
    const f = (n: number): string => String(n);
    assert.equal(describeSeries('Files', [], f), 'Files: no data yet.');
    assert.equal(describeSeries('Files', [4, 9, 6], f), 'Files: 3 values from 4 to 9, latest 6.');
  });
});

describe('motion tokens', () => {
  it('caps the stagger so a long list does not crawl', () => {
    assert.equal(staggerDelay(0), 0);
    assert.equal(staggerDelay(3), 3 * stagger.step);
    assert.equal(staggerDelay(500), stagger.max * stagger.step);
  });
  it('turns a spring into a linear() easing that starts at 0 and ends at 1, and overshoots when under-damped', () => {
    const css = springEasing(springs.soft);
    assert.match(css, /^linear\(0, /);
    assert.match(css, /, 1\)$/);
    const nums = css.slice(7, -1).split(', ').map(Number);
    assert.ok(Math.max(...nums) > 1, 'a soft spring overshoots');
    assert.ok(springDuration(springs.snappy) < springDuration(springs.soft) + 1000);
  });
  it('does not overshoot a critically damped spring', () => {
    const nums = springEasing({ stiffness: 100, damping: 20 }).slice(7, -1).split(', ').map(Number);
    assert.ok(Math.max(...nums) <= 1.0001);
  });
});
