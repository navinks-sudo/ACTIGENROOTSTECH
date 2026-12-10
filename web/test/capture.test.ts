import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adviceFor, checkFrame, lightOf, STEADY_BELOW } from '../src/features/capture/frame.ts';
import { clock, levelOf, pickRecordingType, placeNote, stamped, troubleOf, troubleWords } from '../src/features/capture/media.ts';

const W = 30;
const H = 30;
const flat = (v: number): Float32Array => new Float32Array(W * H).fill(v);
/** A grey picture with a blown-out white patch over the columns from `x0` and the rows from `y0`. */
function patch(grey: number, x0: number, y0: number): Float32Array {
  const a = flat(grey);
  for (let y = y0; y < H; y++) for (let x = x0; x < W; x++) a[y * W + x] = 255;
  return a;
}

describe('scan coach: simple checks on one frame', () => {
  it('turns RGBA bytes into light', () => {
    const l = lightOf([255, 255, 255, 255, 0, 0, 0, 255]);
    assert.equal(Math.round(l[0] ?? -1), 255);
    assert.equal(l[1], 0);
  });
  it('a well-lit, even page is fine and steady against itself', () => {
    const f = checkFrame(flat(170), W, H, flat(170));
    assert.deepEqual([f.dark, f.glare, f.change], [false, null, 0]);
    assert.deepEqual(adviceFor(f, false), { text: 'Looks good. Hold it steady.', good: true });
  });
  it('a dark picture is told to find more light', () => {
    const f = checkFrame(flat(20), W, H, null);
    assert.equal(f.dark, true);
    assert.match(adviceFor(f, true).text, /too dark/);
  });
  it('glare on the right is found and named', () => {
    const f = checkFrame(patch(150, 22, 0), W, H, null);
    assert.equal(f.glare, 'right');
    assert.equal(adviceFor(f, true).text, 'Glare on the right. Tilt slightly.');
    assert.equal(checkFrame(patch(150, 0, 22), W, H, null).glare, 'bottom');
  });
  it('a page that is bright everywhere is not called glare', () => {
    assert.equal(checkFrame(flat(255), W, H, null).glare, null);
  });
  it('movement between two looks is noticed, and comes first in the advice', () => {
    const f = checkFrame(flat(170), W, H, flat(120));
    assert.ok(f.change >= STEADY_BELOW);
    assert.equal(adviceFor(f, false).text, 'Hold the phone still.');
    assert.equal(adviceFor(f, true).good, true, 'the very first look has nothing to compare with');
  });
  it('an empty picture does not crash', () => {
    assert.deepEqual(checkFrame(new Float32Array(0), 0, 0, null), { dark: false, glare: null, change: 0 });
  });
});

describe('recording and camera helpers', () => {
  it('maps the browser’s device errors to what happened', () => {
    const err = (name: string): Error => Object.assign(new Error('x'), { name });
    assert.equal(troubleOf(err('NotAllowedError')), 'blocked');
    assert.equal(troubleOf(err('NotFoundError')), 'missing');
    assert.equal(troubleOf(err('NotReadableError')), 'busy');
    assert.equal(troubleOf(err('SomethingElse')), 'failed');
    assert.equal(troubleOf('nope'), 'failed');
  });
  it('every trouble has a sentence that names the device and a way on', () => {
    for (const t of ['unsupported', 'blocked', 'missing', 'busy', 'failed'] as const) {
      assert.match(troubleWords('camera', t), /camera/);
      assert.match(troubleWords('camera', t), /still/);
      assert.match(troubleWords('microphone', t), /microphone/);
    }
  });
  it('loudness is 0 for silence and rises with the wave', () => {
    assert.equal(levelOf(new Uint8Array(64).fill(128)), 0);
    assert.equal(levelOf([]), 0);
    const quiet = levelOf(Uint8Array.from({ length: 64 }, (_v, i) => 128 + (i % 2 ? 4 : -4)));
    const loud = levelOf(Uint8Array.from({ length: 64 }, (_v, i) => 128 + (i % 2 ? 60 : -60)));
    assert.ok(quiet > 0 && quiet < loud && loud <= 1);
  });
  it('picks the first recording type the browser knows', () => {
    assert.equal(
      pickRecordingType((t) => t === 'audio/mp4'),
      'audio/mp4',
    );
    assert.equal(
      pickRecordingType(() => true),
      'audio/webm;codecs=opus',
    );
    assert.equal(
      pickRecordingType(() => false),
      undefined,
    );
  });
  it('writes times and names without colons', () => {
    assert.deepEqual([clock(0), clock(7), clock(723), clock(3729)], ['0:00', '0:07', '12:03', '1:02:09']);
    assert.equal(stamped('Scan', new Date(2026, 11, 10, 14, 5)), 'Scan 10 Dec 2026 14.05');
    assert.ok(!stamped('Story').includes(':'));
  });
  it('a place note says where, to how many metres, and nothing else', () => {
    assert.equal(placeNote(52.123456, -1.5, 18.4), 'Place saved from the phone: 52.12346, -1.50000, to within about 18 metres.');
    assert.equal(placeNote(1, 2, null), 'Place saved from the phone: 1.00000, 2.00000.');
  });
});
