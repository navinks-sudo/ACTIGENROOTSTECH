import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FileOut } from '../../shared/contract/library.ts';
import { fitWithin, inkOnly, localContrast, localMean, spread, type Pixels } from '../src/features/record/imageOps.ts';
import { FOUND, TABS, aboutRows, exampleFor, mediaOf, variantOf } from '../src/features/record/model.ts';
import { POSTCARD, RESTORE, readRequest } from '../src/features/record/sample.ts';

/** A grey picture with a band of another grey across the middle third. */
function band(w: number, h: number, paper: number, ink: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = y >= h / 3 && y < (2 * h) / 3 ? ink : paper;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  return { data, width: w, height: h };
}
/** A picture with thin lines, two pixels wide every eight, like handwriting on paper. */
function lines(w: number, h: number, paper: number, ink: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = y % 8 < 2 ? ink : paper;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  return { data, width: w, height: h };
}
const file = (o: Partial<FileOut>): FileOut => ({
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Postcard to Mil',
  ext: 'webp',
  mime: 'image/webp',
  kind: 'paper',
  size: 150_000,
  living: 'no',
  scan: 'clean',
  pages: 1,
  collectionId: null,
  note: '',
  created: '2026-12-08T10:00:00.000Z',
  sample: false,
  ...o,
});

describe('the lab sums', () => {
  it('a local mean of a flat picture is that flat value', () => {
    const g = new Float32Array(30 * 20).fill(200);
    for (const v of localMean(g, 30, 20, 4)) assert.ok(Math.abs(v - 200) < 1e-3);
  });
  it('ink only makes the paper white, keeps dark marks and says how much of the picture they are', () => {
    const p = band(60, 60, 220, 60);
    const r = inkOnly(p);
    assert.equal(r.out[0], 255);
    assert.ok((r.out[(30 * 60 + 30) * 4] ?? 255) < 120);
    assert.ok(r.inkPct > 25 && r.inkPct < 40, `ink share ${r.inkPct}`);
    assert.equal(r.out[3], 255);
  });
  it('thin faint pencil lines are found too', () => {
    const r = inkOnly(lines(80, 80, 225, 170));
    assert.ok(r.inkPct > 15 && r.inkPct < 30, `ink share ${r.inkPct}`);
  });
  it('a picture with no ink in it has none found', () => {
    assert.ok(inkOnly(band(40, 40, 230, 230)).inkPct < 0.5);
  });
  it('faint ink readable: a barely darker band gets clearly more contrast', () => {
    const p = lines(80, 80, 225, 205);
    const r = localContrast(p);
    assert.ok(r.after > r.before * 1.5, `${r.before} to ${r.after}`);
  });
  it('works on a real ImageData, whose width and height are not plain properties', () => {
    const p = lines(80, 80, 225, 205);
    class Fake {
      readonly data = p.data;
      get width(): number {
        return p.width;
      }
      get height(): number {
        return p.height;
      }
    }
    const r = localContrast(new Fake());
    assert.ok(r.before > 1 && r.after > r.before, `${r.before} to ${r.after}`);
    assert.ok(inkOnly(new Fake()).after > 1);
  });
  it('never changes the picture it was given', () => {
    const p = band(30, 30, 200, 100);
    const before = Uint8ClampedArray.from(p.data);
    inkOnly(p);
    localContrast(p);
    assert.deepEqual(p.data, before);
  });
  it('spread of a flat picture is zero; a big scan is made smaller for the lab only', () => {
    assert.equal(spread(new Float32Array(10).fill(5)), 0);
    assert.deepEqual(fitWithin(4000, 2000, 1200), { width: 1200, height: 600 });
    assert.deepEqual(fitWithin(300, 200, 1200), { width: 300, height: 200 });
  });
});

describe('the record screens', () => {
  it('picks the screen from the kind of file, and what the browser can show from its type', () => {
    assert.equal(variantOf(file({ kind: 'text' })), 'paper');
    assert.equal(variantOf(file({ kind: 'film' })), 'film');
    assert.equal(mediaOf(file({ mime: 'application/pdf' })), 'none');
    assert.equal(mediaOf(file({ mime: 'audio/mpeg' })), 'audio');
  });
  it('shows a prepared example only in a sample space, and the postcard one only for the postcard', () => {
    assert.equal(exampleFor(file({ sample: false })), null);
    assert.equal(exampleFor(file({ sample: true })), 'postcard');
    assert.equal(exampleFor(file({ sample: true, name: 'Census page 3' })), 'generic');
    assert.equal(exampleFor(file({ sample: true, kind: 'photo', name: 'Postcard front' })), 'generic');
  });
  it('every tab that needs a reading engine says what it would show', () => {
    for (const v of ['paper', 'photo', 'tape', 'film'] as const)
      for (const t of TABS[v]) if (t.id !== 'words' && t.id !== 'scenes') assert.ok(FOUND[v][t.id], `${v}/${t.id}`);
    assert.deepEqual(
      TABS.paper.map((t) => t.label),
      ['Words', 'Facts', 'How it was read', 'Restore', 'Explain'],
    );
  });
  it('lists only plain facts about the file', () => {
    const rows = aboutRows(file({ note: 'From the box' }));
    assert.deepEqual(
      rows.find(([k]) => k === 'Added'),
      ['Added', '8 December 2026'],
    );
    assert.ok(rows.some(([k, v]) => k === 'Original' && v === 'Kept unchanged'));
  });
});

describe('the sample postcard', () => {
  it('has the sixteen lines of the demonstration, inside the picture', () => {
    assert.equal(POSTCARD.lines.length, 16);
    for (const l of POSTCARD.lines) assert.ok(l.top > 0 && l.top < 95 && l.left >= 0 && l.right <= 100 && l.right > l.left, l.text);
    assert.equal(POSTCARD.lines[10]?.text, 'six from you I sure will be diss-');
    assert.equal(POSTCARD.unsure.length, 2);
  });
  it('has six restore pages, each with a before and an after', () => {
    assert.equal(RESTORE.length, 6);
    for (const r of RESTORE) assert.ok(r.before.startsWith('/roots/rx/') && r.after.startsWith('/roots/rx/') && r.steps.length === 3, r.id);
  });
  it('reads what was typed in the restore box, and turns down a change of words', () => {
    assert.equal(readRequest('please clean the stains'), 'pc');
    assert.equal(readRequest('make the faded ink readable'), 'note');
    assert.equal(readRequest('change the word Mil to Millie'), 'word');
    assert.equal(readRequest('go back to the original'), 'undo');
    assert.equal(readRequest('xyzzy'), null);
  });
});
