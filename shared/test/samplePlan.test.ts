import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { z } from 'zod';
import { CATEGORIES, isOn, PLAN_ROWS, sampleTotal, TIERS } from '../samplePlan.ts';

const features = z
  .array(z.object({ n: z.number(), name: z.string() }))
  .parse(JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'seed', 'features.json'), 'utf8')));

test('the sample plan table has one row for each of the 161 features, same number and same name', () => {
  assert.equal(PLAN_ROWS.length, 161);
  features.forEach((f, i) => {
    assert.equal(PLAN_ROWS[i]?.no, f.n);
    assert.equal(PLAN_ROWS[i]?.name, f.name);
  });
});
test('every row names a real group and plan, and no row names an AI company or model', () => {
  for (const r of PLAN_ROWS) {
    assert.ok(r.category >= 0 && r.category < CATEGORIES.length, r.name);
    assert.ok(r.tier >= 0 && r.tier < TIERS.length, r.name);
    assert.ok(r.media.length > 0 && r.price >= 0, r.name);
    assert.doesNotMatch(
      `${r.name} ${r.blurb}`,
      /ChatGPT|Claude|Gemini|OpenAI|Anthropic|GPT|Llama|Mistral|Whisper|Qwen|Surya|Gemma/i,
      r.name,
    );
  }
});
test('the sample counts: Family has most features, an add-on turns one more on, the total adds only what the plan lacks', () => {
  const none = new Set<number>();
  const on = PLAN_ROWS.filter((r) => isOn(r, 1, none)).length;
  assert.ok(on > 100 && on < 161);
  const off = PLAN_ROWS.find((r) => r.tier > 1);
  assert.ok(off);
  assert.ok(isOn(off, 1, new Set([off.no])));
  assert.equal(sampleTotal(1, none), 12);
  assert.equal(sampleTotal(1, new Set([off.no])), 12 + off.price);
  assert.equal(sampleTotal(3, none), null);
});
