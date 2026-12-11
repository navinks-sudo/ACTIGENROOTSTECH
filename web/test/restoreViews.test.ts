// Module 3's two views, from the same result: the simple view's words carry no score, step or model name; the Studio view reads every
// stage of the workflow, and a skipped page skips the middle stages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RestoreOptions, type StudioResult } from '../../shared/contract/restoration.ts';
import { stagesOf } from '../src/features/studio/measure/stages.ts';
import { plainOutcome } from '../src/quality/clean.ts';
import { restorePage, type Rgba } from '../src/quality/restore.ts';

function page(tilt: number): Rgba {
  const [w, h] = [300, 220];
  const data = new Uint8ClampedArray(w * h * 4).fill(242);
  const t = Math.tan((tilt * Math.PI) / 180);
  for (let y = 0; y < h; y++)
    for (let x = 30; x < 260; x++)
      if ((y - (x - w / 2) * t) % 18 < 4 && y > 20 && y < h - 20 && x % 6) data.fill(25, (y * w + x) * 4, (y * w + x) * 4 + 3);
  return { data, width: w, height: h };
}
const asResult = (o: ReturnType<typeof restorePage>): StudioResult => ({
  id: `res_${'0'.repeat(32)}`,
  page: 1,
  label: o.label,
  image: o.decision === 'enhanced' ? '/x' : null,
  created: '2026-12-11T10:00:00Z',
  profile: 'document',
  decision: o.decision,
  source: 'browser',
  review: o.decision === 'enhanced' ? 'pending' : null,
  reviewNote: '',
  reviewedBy: null,
  by: 'Helen',
  report: o.report,
  options: RestoreOptions.parse({}),
});

test('simple view words: plain, with no score, step or model name', () => {
  for (const tilt of [0, 4]) {
    const o = restorePage(page(tilt), 'document', RestoreOptions.parse({}), 2400, () => 0);
    const words = plainOutcome(o);
    assert.ok(words.length > 10);
    assert.doesNotMatch(words, /\d|score|deskew|browser|model|engine/i, words);
  }
});

test('Studio stages: a cleaned page passes every stage; a page good already skips plan, tries and measure again', () => {
  const cleaned = stagesOf(asResult(restorePage(page(4), 'document', RestoreOptions.parse({}), 2400, () => 0)), false);
  assert.equal(cleaned.length, 7);
  assert.ok(
    cleaned.every((s) => s.state === 'done'),
    JSON.stringify(cleaned),
  );
  assert.match(cleaned[5]?.detail ?? '', /Cleaned/);
  const skipped = stagesOf(asResult(restorePage(page(0), 'document', RestoreOptions.parse({}), 2400, () => 0)), false);
  assert.deepEqual(
    skipped.map((s) => s.state),
    ['done', 'done', 'skipped', 'skipped', 'skipped', 'done', 'done'],
  );
  assert.ok(stagesOf(null, true)[0]?.state === 'running');
});
