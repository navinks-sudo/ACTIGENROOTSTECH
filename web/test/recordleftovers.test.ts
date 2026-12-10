import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pieces } from '../../shared/recordText.ts';
import { flipAcross, lighten, type Pixels } from '../src/features/record/imageOps.ts';
import { CENSUS_COLUMNS, censusRows, commandFor, lineAt, lineTime, markWord, wordEnd } from '../src/features/record/leftovers.ts';

const join = (ps: readonly { text: string; on: boolean }[]): string => ps.map((p) => (p.on ? `<${p.text}>` : p.text)).join('');

describe('the word being spoken', () => {
  it('marks the word inside plain text', () => {
    assert.equal(join(markWord(pieces('Dear Mil, hello'), 5, 8)), 'Dear <Mil>, hello');
    assert.equal(join(markWord(pieces('Dear Mil'), 0, 4)), '<Dear> Mil');
  });
  it('keeps a not-sure word as a not-sure piece, and can mark inside it', () => {
    const ps = pieces('on the [?diss?] day');
    const marked = markWord(ps, 7, 11);
    assert.equal(join(marked), 'on the <diss> day');
    assert.equal(marked.find((p) => p.on)?.unsure, true);
    assert.equal(join(markWord(ps, 3, 5)), 'on <th>e diss day');
  });
  it('marks nothing when the word is outside the line, and does not crash on an empty line', () => {
    assert.equal(join(markWord(pieces('short'), 40, 45)), 'short');
    assert.deepEqual(markWord([], 0, 3), []);
  });
  it('a browser that does not say how long the word is gets the next space', () => {
    assert.equal(wordEnd('Dear Mil, hello', 5), 9);
    assert.equal(wordEnd('Dear Mil, hello', 10), 15);
    assert.equal(wordEnd('Dear Mil', 5, 2), 7);
  });
});

describe('times in a transcript', () => {
  it('reads a time at the start of a line', () => {
    assert.deepEqual(lineTime('0:45 We left in the spring'), { at: 45, rest: 'We left in the spring' });
    assert.deepEqual(lineTime('[1:02] Then the war'), { at: 62, rest: 'Then the war' });
    assert.deepEqual(lineTime('1:02:09 - late'), { at: 3729, rest: 'late' });
    assert.equal(lineTime('12:03: x')?.at, 723);
  });
  it('a line without a time, or with a year, has none', () => {
    assert.equal(lineTime('We left in the spring'), null);
    assert.equal(lineTime('1900: census taken'), null);
    assert.equal(lineTime('Back at 4 o’clock'), null);
  });
  it('finds the line a recording is at', () => {
    const stamps = [0, null, 30, 90, null];
    assert.equal(lineAt(stamps, 0), 0);
    assert.equal(lineAt(stamps, 31), 2);
    assert.equal(lineAt(stamps, 500), 3);
    assert.equal(lineAt([10, 20], 5), -1);
    assert.equal(lineAt([null, null], 50), -1);
  });
});

describe('a census table typed with bars', () => {
  it('turns lines with | into rows of eleven cells and leaves the heading out', () => {
    const rows = censusRows([
      { page: 1, text: `${CENSUS_COLUMNS.join(' | ')}\n1 | Ann Test | Head | F | 1870 | 30\nnot a row\n2 | Bo Test | [?Son?]` },
      { page: 2, text: '' },
    ]);
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.cells.length, CENSUS_COLUMNS.length);
    assert.deepEqual(rows[0]?.cells.slice(0, 3), ['1', 'Ann Test', 'Head']);
    assert.equal(rows[0]?.cells[10], '');
    assert.equal(rows[1]?.cells[2], '[?Son?]');
    assert.equal(rows[1]?.page, 1);
  });
});

describe('what a person asks of a photo in words', () => {
  it('knows the suggested commands', () => {
    assert.equal(commandFor('Remove the spots'), 'spots');
    assert.equal(commandFor('Brighter and less yellow'), 'brighter');
    assert.equal(commandFor('Flip the mirror image'), 'flip');
    assert.equal(commandFor('When was this taken?'), 'date');
    assert.equal(commandFor('This is Uncle Frank'), 'name');
    assert.equal(commandFor('Profile cut-out'), 'cutout');
    assert.equal(commandFor('Go back to the original'), 'undo');
    assert.equal(commandFor('make it sing'), 'unknown');
    assert.equal(commandFor(''), 'unknown');
  });
});

describe('the two edits that run in the browser', () => {
  const px = (w: number, h: number, f: (x: number, y: number) => number[]): Pixels => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4);
    return { data, width: w, height: h };
  };
  it('flips left to right and back again', () => {
    const p = px(3, 2, (x, y) => [x * 10, y * 10, 0, 255]);
    const f = flipAcross(p);
    assert.deepEqual([...f.subarray(0, 4)], [20, 0, 0, 255]);
    assert.deepEqual([...f.subarray(8, 12)], [0, 0, 0, 255]);
    assert.deepEqual([...flipAcross({ ...p, data: f })], [...p.data]);
  });
  it('takes the yellow out and does not touch the see-through part', () => {
    const p = px(4, 4, () => [200, 190, 120, 200]);
    const o = lighten(p);
    assert.ok(Math.abs((o[0] ?? 0) - (o[2] ?? 0)) < 6, 'red and blue meet');
    assert.equal(o[3], 200);
    const dark = lighten(px(2, 2, () => [40, 40, 40, 255]));
    assert.ok((dark[0] ?? 0) > 40, 'a dark picture is lifted');
    assert.deepEqual([...lighten(px(1, 1, () => [0, 0, 0, 255]))], [0, 0, 0, 255]);
  });
});
