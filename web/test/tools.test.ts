// The 161 feature pages (S11): nothing the canvas boards draw may be lost when the Task card is read into typed parts.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { readTask, wordsOf, type Elem, type TaskNode } from '../src/features/tools/task/parse.ts';
import { readStyle, stacksOnPhone } from '../src/features/tools/task/style.ts';
import { columnOnPhone, stacksOnPhoneGrid, wrapsOnPhone } from '../src/features/tools/task/phone.ts';

interface Raw {
  t: string;
  a?: Record<string, string>;
  c?: unknown[];
}
const isRaw = (n: unknown): n is Raw => typeof n === 'object' && n !== null && 't' in n && typeof n.t === 'string';
const dir = join(import.meta.dirname, '..', '..', 'server', 'src', 'seed', 'canvas');
const ids = readdirSync(dir)
  .filter((f) => /^S11-\d{3}\.json\.gz$/.test(f))
  .map((f) => f.slice(0, 7))
  .sort();

const boardMain = (id: string): unknown[] => {
  const b: unknown = JSON.parse(gunzipSync(readFileSync(join(dir, `${id}.json.gz`))).toString('utf8'));
  if (typeof b !== 'object' || b === null || !('main' in b) || !Array.isArray(b.main)) throw new Error(`${id}: no main`);
  return b.main;
};
/** The cards of a board, by the letter the board gives them. */
const cards = (main: unknown[]): Raw[] => {
  const out: Raw[] = [];
  const walk = (n: unknown): void => {
    if (!isRaw(n)) return;
    if (n.a?.['data-blk']) out.push(n);
    (n.c ?? []).forEach(walk);
  };
  main.forEach(walk);
  return out;
};
const text = (n: unknown): string => (typeof n === 'string' ? n : isRaw(n) ? (n.c ?? []).map(text).join('') : '');
const count = (n: unknown, p: (r: Raw) => boolean): number =>
  isRaw(n) ? (p(n) ? 1 : 0) + (n.c ?? []).reduce<number>((s, c) => s + count(c, p), 0) : 0;
const countKinds = (nodes: readonly TaskNode[], kind: string): number =>
  nodes.reduce(
    (s, n) =>
      typeof n === 'string'
        ? s
        : s +
          (n.kind === kind ? 1 : 0) +
          (n.kind === 'glyph' || n.kind === 'drawing' || n.kind === 'picture' ? 0 : countKinds(n.kids, kind)),
    0,
  );

describe('style text', () => {
  it('keeps what is listed, in the order written, and the last of a repeated property', () => {
    const r = readStyle('gap:12px;align-items:stretch;align-items:start;padding:10px 12px');
    assert.deepEqual(r.vars, { gap: '12px', 'align-items': 'start', padding: '10px 12px' });
    assert.deepEqual(r.dropped, []);
  });
  it('drops anything that could run something, and any picture that is not a sample picture', () => {
    assert.deepEqual(readStyle('width:expression(alert(1))').vars, {});
    assert.deepEqual(readStyle('background:url(https://example.org/x.png)').dropped, ['background']);
    assert.equal(readStyle('background:url(a-b.webp)').vars.background, 'url(/api/sample-assets/a-b.webp)');
    assert.deepEqual(readStyle('cursor:pointer').dropped, ['cursor']);
  });
  it('does not split at a semicolon inside brackets', () => {
    assert.equal(readStyle('background:url(a.png);color:red').vars.color, 'red');
  });
});

describe('all 161 feature boards', () => {
  it('has 161 boards', () => {
    assert.equal(ids.length, 161);
  });
  it('reads every card without losing a tag, a word, a style, a picture or a letter', () => {
    const problems: string[] = [];
    for (const id of ids) {
      for (const card of cards(boardMain(id))) {
        if (card.a?.['data-blk'] === 'W' || card.a?.['data-blk'] === 'U') continue; // read from the role matrix, not from the drawing
        const r = readTask(card.c ?? []);
        for (const p of r.problems) problems.push(`${id} ${card.a?.['data-blk']} ${p}`);
        assert.equal(r.nodes.map(wordsOf).join(''), (card.c ?? []).map(text).join(''), `${id} ${card.a?.['data-blk']}: the words changed`);
        const src = card.c ?? [];
        assert.equal(
          countKinds(r.nodes, 'glyph') + countKinds(r.nodes, 'drawing'),
          src.reduce<number>((s, n) => s + count(n, (x) => x.t === 'svg'), 0),
          `${id} ${card.a?.['data-blk']}: a drawing went missing`,
        );
        assert.equal(
          countKinds(r.nodes, 'picture'),
          src.reduce<number>((s, n) => s + count(n, (x) => x.t === 'img'), 0),
          `${id}: a picture went missing`,
        );
      }
    }
    assert.deepEqual(problems.slice(0, 20), []);
  });
  it('turns nearly every icon into a named one from the icon set', () => {
    let glyphs = 0;
    let drawings = 0;
    for (const id of ids)
      for (const card of cards(boardMain(id))) {
        const r = readTask(card.c ?? []);
        glyphs += countKinds(r.nodes, 'glyph');
        drawings += countKinds(r.nodes, 'drawing');
      }
    assert.ok(glyphs > 3000, `glyphs ${glyphs}`);
    assert.ok(drawings < 40, `drawings ${drawings}`);
  });
});

describe('which grids stack on a phone', () => {
  it('stacks a side panel and unequal parts, and keeps equal and small columns', () => {
    assert.equal(stacksOnPhone('230px 1fr'), true);
    assert.equal(stacksOnPhone('200px minmax(0,1fr)'), true);
    assert.equal(stacksOnPhone('304px 304px'), true);
    assert.equal(stacksOnPhone('1.15fr 1fr'), true);
    assert.equal(stacksOnPhone('auto 1fr'), true);
    assert.equal(stacksOnPhone('1fr 1fr'), true);
    assert.equal(stacksOnPhone('repeat(2,minmax(0,1fr))'), false);
    assert.equal(stacksOnPhone('repeat(3,minmax(0,1fr))'), false);
    assert.equal(stacksOnPhone('88px minmax(0,1fr) minmax(0,1fr) 74px'), false);
    assert.equal(stacksOnPhone(undefined), false);
  });
});

describe('which parts change layout on a phone', () => {
  const tally = (nodes: readonly TaskNode[], rule: (e: Elem) => boolean): number =>
    nodes.reduce<number>((s, n) => (typeof n === 'string' || !('kids' in n) ? s : s + (rule(n) ? 1 : 0) + tally(n.kids, rule)), 0);
  const count = (id: string, rule: (e: Elem) => boolean): number => tally(readTask(boardMain(id)).nodes, rule);
  it('wraps the two 290px pictures of S11-028 side by side, and puts the details of S11-159 under its picture', () => {
    assert.ok(count('S11-028', wrapsOnPhone) >= 1);
    assert.ok(count('S11-159', columnOnPhone) >= 1);
    assert.ok(count('S11-035', stacksOnPhoneGrid) >= 1);
  });
  it('changes only some rows and grids overall, so ordinary ones keep their line', () => {
    for (const rule of [wrapsOnPhone, columnOnPhone, stacksOnPhoneGrid]) {
      const total = ids.reduce((s, id) => s + count(id, rule), 0);
      assert.ok(total >= 1 && total < 400, `${total}`);
    }
    assert.equal(count('S11-005', wrapsOnPhone), 0);
  });
});
