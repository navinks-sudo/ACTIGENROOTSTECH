import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { findBanned } from '../src/features/samples/banned.ts';
import { clock, samplePeaks } from '../src/features/samples/peaks.ts';
import { PICS } from '../src/features/samples/pictures.ts';
import { CATEGORIES, SAMPLE_COUNT, sampleFor } from '../src/features/samples/records/index.ts';
import type { Block, SampleData } from '../src/features/samples/types.ts';
import { usedPictures } from '../src/features/samples/used.ts';

const root = resolve(import.meta.dirname, '..', '..');
const seed = z
  .array(z.object({ n: z.number(), name: z.string() }))
  .parse(JSON.parse(readFileSync(resolve(root, 'seed', 'features.json'), 'utf8')));
const ALL: SampleData[] = CATEGORIES.flatMap((c) => [...c.items]);

describe('prepared results: coverage', () => {
  it('has one result for each of the 161 features, same numbers and names as seed/features.json', () => {
    assert.equal(seed.length, 161);
    assert.equal(SAMPLE_COUNT, 161);
    for (const f of seed) assert.equal(sampleFor(f.n)?.name, f.name, `feature ${f.n}`);
  });
  it('lists the features once each, in the order of the ten steps of the portal', () => {
    assert.deepEqual(
      ALL.map((s) => s.no),
      seed.map((f) => f.n),
    );
    assert.deepEqual(
      CATEGORIES.map((c) => c.items.length),
      [13, 23, 15, 24, 20, 10, 27, 11, 8, 10],
    );
  });
  it('gives every result at least one block, a plain line, and a Sample-worthy shape', () => {
    for (const s of ALL) {
      assert.ok(s.blocks.length > 0, `feature ${s.no} has no blocks`);
      assert.ok(s.shows.length > 10, `feature ${s.no} has no description`);
    }
  });
});

describe('prepared results: rules that do not bend', () => {
  it('names no model, provider or engine anywhere in the content', () => {
    for (const s of ALL) assert.deepEqual(findBanned(JSON.stringify(s)), [], `feature ${s.no}`);
  });
  it('catches a model name when one is there', () => {
    assert.deepEqual(findBanned('Read with Gemma, then GPT'), ['gemma', 'gpt']);
    assert.deepEqual(findBanned('A gentle reading of the begged question'), []);
  });
  it('uses only pictures that exist in the public-domain sample folder', () => {
    for (const s of ALL)
      for (const id of usedPictures(s)) {
        assert.ok(PICS[id], `feature ${s.no}: ${id}`);
        assert.ok(existsSync(resolve(root, 'web', 'public', 'samples', `${id}.webp`)), `feature ${s.no}: file for ${id}`);
      }
  });
  it('credits every picture', () => {
    for (const [id, p] of Object.entries(PICS)) assert.ok(p.credit.length > 10, id);
  });
});

function check(no: number, b: Block): void {
  const at = `feature ${no}, ${b.kind}`;
  switch (b.kind) {
    case 'transcript':
      for (const l of b.lines) assert.ok(b.speakers[l.speaker] !== undefined, `${at}: speaker ${l.speaker}`);
      break;
    case 'timeline':
      assert.ok(b.items.length > 0, at);
      break;
    case 'map': {
      const names = new Set(b.points.map((p) => p.label));
      for (const l of b.route ?? []) assert.ok(names.has(l), `${at}: route point ${l}`);
      for (const p of b.points) assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100, `${at}: ${p.label}`);
      break;
    }
    case 'faces':
      for (const m of b.marks)
        assert.ok(m.x >= 0 && m.y >= 0 && m.x + (m.w ?? 0) <= 100.5 && m.y + (m.h ?? 0) <= 100.5, `${at}: ${m.label}`);
      if (b.range) assert.ok(b.range.min <= b.range.from && b.range.from <= b.range.to && b.range.to <= b.range.max, `${at}: range`);
      break;
    case 'sound':
      for (const m of b.marks ?? []) assert.ok(m.at >= 0 && m.at <= b.lengthSec, `${at}: mark at ${m.at}`);
      break;
    case 'scenes':
      for (const t of b.tracks ?? []) for (const i of t.items) assert.ok(i.at + i.len <= b.lengthSec + 1, `${at}: ${i.label}`);
      for (const [lang, words] of Object.entries(b.languages ?? {})) assert.equal(words.length, b.subtitles?.length ?? 0, `${at}: ${lang}`);
      break;
    case 'tree': {
      const ids = new Set(b.people.map((p) => p.id));
      for (const l of b.links) assert.ok(ids.has(l.from) && ids.has(l.to), `${at}: link ${l.from}-${l.to}`);
      break;
    }
    case 'conflict':
      assert.ok(b.rows.length >= 2, at);
      break;
    case 'suggestions':
      for (const i of b.items) assert.ok(i.reason.length > 5, `${at}: ${i.title} has no reason`);
      break;
    default:
      break;
  }
}

describe('prepared results: shape of each block', () => {
  it('holds together: speakers, ranges, routes, boxes and links all point at something', () => {
    for (const s of ALL) for (const b of s.blocks) check(s.no, b);
  });
  it('shows nothing about a living person: no tree label carries a living person’s name', () => {
    for (const s of ALL)
      for (const b of s.blocks)
        if (b.kind === 'tree') for (const p of b.people) assert.ok(!/\bb\. ?(19[4-9]\d|20\d\d)\b/.test(p.label), p.label);
  });
});

describe('sample wave', () => {
  it('draws the same wave for the same seed and a different one for another', () => {
    assert.deepEqual(samplePeaks(5), samplePeaks(5));
    assert.notDeepEqual(samplePeaks(5), samplePeaks(6));
  });
  it('keeps every slice between 0 and 1, and adds hiss and clicks when asked', () => {
    const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
    for (const f of ['none', 'hiss', 'clicks', 'speed', 'music'] as const)
      for (const p of samplePeaks(9, 64, f)) assert.ok(p >= 0.04 && p <= 1, f);
    assert.ok(mean(samplePeaks(9, 64, 'hiss')) > mean(samplePeaks(9, 64, 'none')));
    assert.ok(samplePeaks(9, 64, 'clicks').filter((p) => p === 1).length >= 5);
  });
  it('writes times as minutes and seconds', () => {
    assert.equal(clock(125), '2:05');
    assert.equal(clock(0), '0:00');
    assert.equal(clock(59.6), '1:00');
  });
});
