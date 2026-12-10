import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameIndex } from '../src/motion/frameIndex.ts';
import { describeTimeline, greeting, nearestMark, previewKind, sizeText, timelineMarks, uploadRows } from '../src/features/home/logic.ts';

test('the greeting follows the hour of the day', () => {
  assert.equal(greeting(0), 'Good morning');
  assert.equal(greeting(11), 'Good morning');
  assert.equal(greeting(12), 'Good afternoon');
  assert.equal(greeting(17), 'Good afternoon');
  assert.equal(greeting(18), 'Good evening');
  assert.equal(greeting(23), 'Good evening');
});

test('the timeline dots run from 5% to 95% and flag a date that is only about', () => {
  const marks = timelineMarks({
    from: 1851,
    to: 1996,
    marks: [
      { year: 1851, check: false },
      { year: 1919, check: true },
      { year: 1996, check: false },
    ],
  });
  assert.deepEqual(
    marks.map((m) => [m.tag, Math.round(m.pct), m.uncertain === true]),
    [
      ['1851', 5, false],
      ['1919', 47, true],
      ['1996', 95, false],
    ],
  );
  assert.deepEqual(timelineMarks({ from: null, to: null, marks: [] }), []);
});

test('a single year does not divide by zero', () => {
  const [only] = timelineMarks({ from: 1900, to: 1900, marks: [{ year: 1900, check: false }] });
  assert.equal(only?.pct, 5);
});

test('the nearest dot to the pointer', () => {
  assert.equal(nearestMark([5, 35, 62, 95], 0), 0);
  assert.equal(nearestMark([5, 35, 62, 95], 50), 2);
  assert.equal(nearestMark([5, 35, 62, 95], 100), 3);
  assert.equal(nearestMark([], 50), null);
});

test('the timeline is also described in words', () => {
  assert.equal(
    describeTimeline({
      from: 1851,
      to: 1996,
      marks: [
        { year: 1851, check: false },
        { year: 1919, check: true },
      ],
    }),
    'Dates from 1851 to 1996: 1851, 1919 (about)',
  );
  assert.equal(describeTimeline({ from: null, to: null, marks: [] }), 'No dates yet');
});

test('only Saving is real: the three AI steps say not connected and carry no progress', () => {
  const during = uploadRows(false, 40);
  assert.deepEqual(
    during.map((r) => r.state),
    ['running', 'notConnected', 'notConnected', 'notConnected'],
  );
  assert.equal(during[0]?.pct, 40);
  assert.ok(during.slice(1).every((r) => r.pct === undefined));
  const after = uploadRows(true, 40);
  assert.equal(after[0]?.state, 'done');
  assert.equal(after[0]?.pct, 100);
});

test('what picture to show for a file about to be added', () => {
  assert.equal(previewKind('image/png'), 'image');
  assert.equal(previewKind('audio/wav'), 'audio');
  assert.equal(previewKind('video/mp4'), 'video');
  assert.equal(previewKind('application/pdf'), 'paper');
  assert.equal(previewKind(''), 'paper');
});

test('file sizes in plain words', () => {
  assert.equal(sizeText(100), '1 KB');
  assert.equal(sizeText(2048), '2 KB');
  assert.equal(sizeText(5 * 1_048_576), '5.0 MB');
});

test('the film window shows the picture for the place across the card', () => {
  assert.equal(frameIndex(0, 3), 0);
  assert.equal(frameIndex(0.5, 3), 1);
  assert.equal(frameIndex(0.99, 3), 2);
  assert.equal(frameIndex(1, 3), 2);
  assert.equal(frameIndex(-1, 3), 0);
  assert.equal(frameIndex(0.5, 0), 0);
});
