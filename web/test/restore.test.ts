// Module 3's code steps on made-up pages: every scenario of the specification that can be decided without a model.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RestoreOptions } from '../../shared/contract/restoration.ts';
import { applyPlan, evaluate, inkSafe, LIMITS, restorePage, type Rgba } from '../src/quality/restore.ts';

const opts = (o: Partial<RestoreOptions> = {}): RestoreOptions => RestoreOptions.parse(o);
const clock = (): number => 0;
/** A page of "text": dark strokes in lines every 18 px with a straight left margin, on paper of the given colour. */
function page(o: { tilt?: number; paper?: [number, number, number]; ink?: number; shadow?: boolean; w?: number; h?: number } = {}): Rgba {
  const [w, h] = [o.w ?? 320, o.h ?? 240];
  const paper = o.paper ?? [242, 242, 240];
  const data = new Uint8ClampedArray(w * h * 4);
  const t = Math.tan(((o.tilt ?? 0) * Math.PI) / 180);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4;
      const yy = y - (x - w / 2) * t;
      const line = Math.floor(yy / 18);
      const end = 40 + ((line * 53) % 200);
      const ink = yy > 20 && yy < h - 20 && yy % 18 < 4 && x > 24 && x < end && x % 6 !== 0;
      const dim = o.shadow && x < w / 2 ? 0.55 : 1;
      for (let c = 0; c < 3; c++) data[j + c] = (ink ? (o.ink ?? 25) : (paper[c] ?? 240)) * dim;
      data[j + 3] = 255;
    }
  return { data, width: w, height: h };
}
function turnLeft(p: Rgba): Rgba {
  const out = new Uint8ClampedArray(p.data.length);
  const [w, h] = [p.height, p.width];
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++)
      out.set(p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4), ((p.width - 1 - x) * w + y) * 4);
  return { data: out, width: w, height: h };
}
const geometry = (src: Rgba, plan: ReturnType<typeof restorePage>['plan']): Rgba =>
  applyPlan(
    src,
    plan.filter((s) => s.op === 'orient' || s.op === 'deskew' || s.op === 'crop'),
    'document',
  );
const BIG = 2400; // the stored file is a full-size scan; only the working copy is small

test('restore: a straight, sharp page is skipped and nothing changes', () => {
  const r = restorePage(page(), 'document', opts(), BIG, clock);
  assert.equal(r.decision, 'skipped', JSON.stringify(r.report.before));
  assert.equal(r.label, 'Original');
  assert.deepEqual(r.plan, []);
});

test('restore: a page turned 5 degrees is straightened to within half a degree, all text kept', () => {
  const src = page({ tilt: 5 });
  const r = restorePage(src, 'document', opts(), BIG, clock);
  assert.equal(r.decision, 'enhanced', r.report.reason);
  assert.equal(r.label, 'Cleaned');
  const deskew = r.plan.find((s) => s.op === 'deskew');
  assert.ok(deskew, JSON.stringify(r.plan));
  const after = evaluate(applyPlan(src, r.plan, 'document'), 'document', BIG);
  assert.ok(Math.abs(after.measures.skew_deg ?? 9) <= 0.5, JSON.stringify(after.measures));
});

test('restore: a page scanned sideways is turned back by 90 or 270 degrees', () => {
  const r = restorePage(turnLeft(page()), 'document', opts(), BIG, clock);
  const orient = r.plan.find((s) => s.op === 'orient');
  assert.equal(r.decision, 'enhanced', r.report.reason);
  assert.equal(orient?.params.deg, 90);
  const back = applyPlan(
    turnLeft(page()),
    r.plan.filter((s) => s.op === 'orient'),
    'document',
  );
  assert.equal(back.width, 320);
  assert.ok(inkSafe(page(), back).ok, 'the text is all still there');
});

test('restore: a yellowed register has its light evened and the ink kept', () => {
  const src = page({ paper: [236, 214, 150] });
  const before = evaluate(src, 'document', BIG);
  assert.ok(
    before.problems.some((p) => p.key === 'stains' && p.over),
    JSON.stringify(before.measures),
  );
  const r = restorePage(src, 'document', opts(), BIG, clock);
  assert.equal(r.decision, 'enhanced', r.report.reason);
  assert.ok(r.plan.some((s) => s.op === 'flatten_light'));
  assert.ok(inkSafe(geometry(src, r.plan), applyPlan(src, r.plan, 'document')).ok);
});

test('restore: a shadow across a page is evened out, or the original is kept with a reason', () => {
  const r = restorePage(page({ shadow: true }), 'document', opts(), BIG, clock);
  assert.ok(r.decision === 'enhanced' || (r.decision === 'kept_original' && r.report.reason.length > 0), r.report.reason);
});

test('restore: faint writing is darkened by tone only, never redrawn', () => {
  const src = page({ ink: 175 });
  const r = restorePage(src, 'document', opts(), BIG, clock);
  assert.ok(r.plan.every((s) => ['orient', 'deskew', 'crop', 'flatten_light', 'contrast', 'denoise', 'sharpen'].includes(s.op)));
  if (r.decision === 'enhanced') assert.ok(inkSafe(geometry(src, r.plan), applyPlan(src, r.plan, 'document')).ok);
  else assert.equal(r.decision, 'kept_original');
});

test('restore: when no step may run the loop stops and keeps the original with a reason', () => {
  const r = restorePage(page({ paper: [236, 214, 150] }), 'document', opts({ ops: [] }), BIG, clock);
  assert.equal(r.decision, 'kept_original');
  assert.match(r.report.reason, /original is kept/);
  assert.ok(r.report.attempts <= LIMITS.evaluations);
});

test('restore: the black edge of a scanner is cut off, a plain margin is not', () => {
  const src = page();
  for (let y = 0; y < src.height; y++) for (let x = 0; x < 16; x++) src.data.fill(8, (y * src.width + x) * 4, (y * src.width + x) * 4 + 3);
  const r = restorePage(src, 'document', opts(), BIG, clock);
  const cut = r.plan.find((s) => s.op === 'crop');
  assert.ok(cut && (cut.params.left ?? 0) > 0.04 && cut.params.top === 0, JSON.stringify(r.plan));
});

test('restore: the loop always ends within its limits', () => {
  for (const p of [page({ tilt: 3, shadow: true, ink: 160 }), page({ paper: [200, 180, 120], ink: 120 })]) {
    const r = restorePage(p, 'document', opts({ strength: 'strong' }), BIG, clock);
    assert.ok(r.report.attempts <= LIMITS.evaluations, String(r.report.attempts));
    assert.ok(r.report.steps.filter((s) => s.attempt > LIMITS.passes).length === 0);
  }
});

test('restore: a black-and-white photo stays grey, and colour or repair say Not connected', () => {
  const src = page({ paper: [180, 180, 180], ink: 60 });
  const r = restorePage(src, 'photo', opts({ colourise: true }), BIG, clock);
  assert.notEqual(r.label, 'Restored with AI');
  assert.ok(r.report.warnings.some((w) => /colour needs the AI restoring engine/.test(w)));
  assert.ok(r.report.warnings.some((w) => /Tears, scratches and stain patches: Not connected/.test(w)));
  assert.ok(
    r.plan.every((s) => s.op !== 'colour_cast'),
    'a grey photo has no colour cast to correct',
  );
});

test('restore: a very small picture is flagged to scan again, and is never enlarged', () => {
  const r = restorePage(page({ w: 120, h: 90 }), 'document', opts(), 120, clock);
  assert.ok(r.report.warnings.some((w) => /Scan it again/.test(w)));
  assert.ok(r.report.before.problems.some((p) => p.key === 'resolution' && p.over));
});

test('restore: glare on a phone shot is flagged, never painted over; white paper alone is not glare', () => {
  const src = page({ paper: [215, 210, 200] });
  for (let y = 40; y < 110; y++) for (let x = 120; x < 220; x++) src.data.fill(255, (y * src.width + x) * 4, (y * src.width + x) * 4 + 3);
  const r = restorePage(src, 'document', opts(), BIG, clock);
  assert.ok(r.report.before.problems.some((p) => p.key === 'glare' && p.over));
  assert.ok(r.report.warnings.some((w) => /Glare found/.test(w)));
  const white = evaluate(page({ paper: [255, 255, 255] }), 'document', BIG);
  assert.ok(!white.problems.some((p) => p.key === 'glare' && p.over));
});

test('restore: an upright tall page with a black scanner edge and uneven lines is never turned sideways', () => {
  // working-copy size: the tilt is sampled sparsely here, which once made 0 degrees always win
  const [w, h] = [762, 1000];
  const data = new Uint8ClampedArray(w * h * 4);
  const t = Math.tan((3.5 * Math.PI) / 180);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const yy = y - (x - w / 2) * t;
      const line = Math.floor(yy / 22);
      const ink = yy > 57 && yy < h - 57 && yy % 22 < 4 && x > 72 && x < 125 + ((line * 137) % 427) && (x + line * 7) % 11 > 1;
      const s = 0.82 + 0.18 * (x / w);
      const c = x < 29 ? [14, 14, 16] : ink ? [52, 40, 34] : [228 * s, 208 * s, 150 * s];
      data.set([c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 255], (y * w + x) * 4);
    }
  const r = restorePage({ data, width: w, height: h }, 'document', opts(), BIG, clock);
  assert.ok(!r.report.before.problems.some((p) => p.key === 'sideways' && p.over), 'read as sideways');
  assert.ok(r.plan.every((s) => s.op !== 'orient'));
  assert.ok(Math.abs(Math.abs(r.report.before.measures.skew_deg ?? 0) - 3.5) < 1, `tilt read as ${r.report.before.measures.skew_deg}`);
  assert.ok(r.plan.some((s) => s.op === 'deskew'));
});
