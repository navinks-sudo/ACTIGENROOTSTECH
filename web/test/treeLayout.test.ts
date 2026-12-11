import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PersonOut, Sex } from '../../shared/contract/people.ts';
import {
  buildGraph,
  CARD,
  fanSegments,
  inView,
  layoutFor,
  nearest,
  parentSlots,
  pickFocus,
  segmentPath,
  spousesOf,
  type Layout,
} from '../src/features/tree/layout.ts';

const P = (id: string, born = '', sex: Sex = 'unknown'): PersonOut => ({
  id,
  name: id,
  born,
  died: '',
  deceased: false,
  minor: false,
  opened: false,
  living: false,
  masked: false,
  facePermission: false,
  notes: '',
  sample: false,
  sex,
});
let n = 0;
const parent = (from: string, to: string, state: 'confirmed' | 'suggested' = 'confirmed') =>
  ({ id: `l${++n}`, fromId: from, toId: to, kind: 'parent', state }) as const;
const partner = (a: string, b: string) => ({ id: `l${++n}`, fromId: a, toId: b, kind: 'partner', state: 'confirmed' }) as const;
const O = { gens: 4, depth: new Map<string, number>(), slots: false };
const overlap = (l: Layout): boolean =>
  [...l.boxes, ...l.slots].some((a, i, all) => all.some((b, j) => j > i && Math.abs(a.x - b.x) < CARD.w && Math.abs(a.y - b.y) < CARD.h));

// Kid has a father and mother; the father's parents are known; the mother's mother is known.
const people = [
  P('kid', '1990', 'female'),
  P('dad', '1960', 'male'),
  P('mum', '1962', 'female'),
  P('gpa', '1930', 'male'),
  P('gma', '1932', 'female'),
  P('mgma', '1935', 'female'),
];
const links = [
  parent('mum', 'kid'),
  parent('dad', 'kid'),
  parent('gpa', 'dad'),
  parent('gma', 'dad'),
  parent('mgma', 'mum'),
  partner('dad', 'mum'),
];

describe('family tree layout', () => {
  it('father first and mother second, whatever order the links came in; a parent of unknown sex takes the free place', () => {
    const g = buildGraph(people, links);
    assert.deepEqual(parentSlots(g, 'kid'), ['dad', 'mum']);
    const g2 = buildGraph([P('a'), P('m', '', 'female'), P('x')], [parent('m', 'a'), parent('x', 'a')]);
    assert.deepEqual(parentSlots(g2, 'a'), ['x', 'm']);
  });

  it('pedigree: generations in columns, each parent centred on its own parents, nothing overlapping, the father above the mother', () => {
    const g = buildGraph(people, links);
    const l = layoutFor('pedigree', g, 'kid', O);
    const at = (id: string) => l.boxes.find((b) => b.id === id);
    assert.equal(l.boxes.length, 6);
    assert.ok(!overlap(l));
    assert.deepEqual([at('kid')?.gen, at('dad')?.gen, at('gpa')?.gen], [0, 1, 2]);
    assert.ok((at('dad')?.x ?? 0) > (at('kid')?.x ?? 0), 'parents to the right');
    assert.ok((at('dad')?.y ?? 0) < (at('mum')?.y ?? 0), 'the father above the mother');
    assert.equal(at('dad')?.y, ((at('gpa')?.y ?? 0) + (at('gma')?.y ?? 0)) / 2, 'centred on his parents');
    assert.equal(l.lines.filter((x) => x.kind === 'parent').length, 5);
  });

  it('portrait: the same tree standing up, oldest at the top', () => {
    const l = layoutFor('portrait', buildGraph(people, links), 'kid', O);
    const at = (id: string) => l.boxes.find((b) => b.id === id);
    assert.ok((at('gpa')?.y ?? 0) < (at('dad')?.y ?? 0) && (at('dad')?.y ?? 0) < (at('kid')?.y ?? 0));
    assert.ok(!overlap(l));
  });

  it('missing parents: empty places only where asked for, and only where a parent is missing', () => {
    const g = buildGraph(people, links);
    assert.equal(layoutFor('pedigree', g, 'kid', O).slots.length, 0);
    const l = layoutFor('pedigree', g, 'kid', { ...O, gens: 3, slots: true });
    assert.deepEqual(
      l.slots.map((s) => `${s.of}:${s.role}`),
      ['mum:father'],
      'only inside the generations shown',
    );
    const four = layoutFor('pedigree', g, 'kid', { ...O, gens: 4, slots: true });
    assert.equal(four.slots.length, 7, 'one generation more: the places for the great-grandparents too');
    assert.ok(!overlap(l));
  });

  it('generations and folding: fewer generations stop sooner, an arrow says there is more, a folded branch stops there', () => {
    const g = buildGraph(people, links);
    const two = layoutFor('pedigree', g, 'kid', { ...O, gens: 2 });
    assert.deepEqual(two.boxes.map((b) => b.id).sort(), ['dad', 'kid', 'mum']);
    assert.ok(
      two.mores.some((m) => m.id === 'dad' && !m.open),
      'more above dad',
    );
    const dadKey = two.boxes.find((b) => b.id === 'dad')?.key ?? '';
    const opened = layoutFor('pedigree', g, 'kid', { ...O, gens: 2, depth: new Map([[dadKey, 3]]) });
    assert.ok(
      opened.boxes.some((b) => b.id === 'gpa'),
      'shown after the arrow',
    );
    const folded = layoutFor('pedigree', g, 'kid', { ...O, depth: new Map([[dadKey, 0]]) });
    assert.ok(!folded.boxes.some((b) => b.id === 'gpa'));
  });

  it('descendants: couples side by side, children under the couple, several partners each with their own children', () => {
    const ps = [
      P('p', '1900', 'male'),
      P('s1', '1901', 'female'),
      P('s2', '1905', 'female'),
      P('c1', '1920'),
      P('c2', '1922'),
      P('c3', '1930'),
      P('g1', '1950'),
    ];
    const ls = [
      partner('p', 's1'),
      partner('p', 's2'),
      parent('p', 'c1'),
      parent('s1', 'c1'),
      parent('p', 'c2'),
      parent('s1', 'c2'),
      parent('p', 'c3'),
      parent('s2', 'c3'),
      parent('c1', 'g1'),
    ];
    const g = buildGraph(ps, ls);
    assert.deepEqual(spousesOf(g, 'p'), ['s1', 's2']);
    const l = layoutFor('descendants', g, 'p', O);
    const at = (id: string) => l.boxes.find((b) => b.id === id);
    assert.ok(!overlap(l));
    assert.equal(at('s1')?.y, at('p')?.y, 'partners in one row');
    assert.ok((at('s2')?.x ?? 0) < (at('p')?.x ?? 0) && (at('p')?.x ?? 0) < (at('s1')?.x ?? 0), 'one partner on each side');
    assert.ok((at('c3')?.x ?? 0) < (at('c1')?.x ?? 0), "the second partner's child is on her side");
    assert.ok((at('g1')?.y ?? 0) > (at('c1')?.y ?? 0), 'grandchild below');
    assert.equal(l.lines.filter((x) => x.kind === 'partner').length, 2);
  });

  it('family: parents above, the couple, children below; empty parent places for the person in focus', () => {
    const g = buildGraph([...people, P('baby', '2020')], [...links, parent('kid', 'baby')]);
    const l = layoutFor('family', g, 'dad', { ...O, slots: true });
    const at = (id: string) => l.boxes.find((b) => b.id === id);
    assert.ok((at('gpa')?.y ?? 9) < (at('dad')?.y ?? 0) && (at('dad')?.y ?? 0) < (at('kid')?.y ?? 0));
    assert.equal(at('mum')?.y, at('dad')?.y);
    assert.ok(at('mgma'), "the partner's parent is shown above her");
    assert.ok(!at('baby'), 'grandchildren are not part of this view');
    assert.ok(!overlap(l));
  });

  it('a loop or a repeated person in the data cannot make the layout run forever', () => {
    // a is b's parent and b is a's parent: the server refuses this, but a layout must still finish.
    const g = buildGraph(
      [P('a'), P('b'), P('c')],
      [parent('a', 'b'), parent('b', 'a'), parent('a', 'c'), parent('c', 'c'), parent('a', 'b')],
    );
    assert.deepEqual(g.parents.get('b'), ['a'], 'the repeated link counts once');
    assert.equal(g.parents.get('c')?.includes('c'), false, 'a link to oneself is dropped');
    const up = layoutFor('pedigree', g, 'b', { ...O, gens: 8 });
    assert.ok(
      up.boxes.some((b) => b.repeat),
      'the loop is drawn once more and stopped',
    );
    assert.ok(up.boxes.length < 10);
    const down = layoutFor('descendants', g, 'a', { ...O, gens: 8 });
    assert.ok(down.boxes.length < 10);
    assert.ok(fanSegments(g, 'b', { ...O, gens: 8 }).length < 10);
    assert.equal(pickFocus(g, null) !== null, true);
  });

  it('cousins who married: the shared ancestors are drawn twice in a pedigree, the descendants once and then marked as repeated', () => {
    const ps = [P('top'), P('x'), P('y'), P('cx', '', 'male'), P('cy', '', 'female'), P('kid')];
    const ls = [parent('top', 'x'), parent('top', 'y'), parent('x', 'cx'), parent('y', 'cy'), parent('cx', 'kid'), parent('cy', 'kid')];
    const g = buildGraph(ps, ls);
    const up = layoutFor('pedigree', g, 'kid', { ...O, gens: 5 });
    assert.equal(up.boxes.filter((b) => b.id === 'top').length, 2);
    const down = layoutFor('descendants', g, 'top', { ...O, gens: 5 });
    assert.equal(down.boxes.filter((b) => b.id === 'kid' && !b.repeat).length, 1);
  });

  it('fan chart: each parent takes half of the child’s arc, father on the left; colours by grandparent line', () => {
    const g = buildGraph(people, links);
    const s = fanSegments(g, 'kid', O);
    const by = (id: string) => s.find((x) => x.id === id);
    const close = (a: number | undefined, b: number): boolean => Math.abs((a ?? NaN) - b) < 1e-9;
    assert.ok(close(by('dad')?.a0, Math.PI) && close(by('dad')?.a1, 1.5 * Math.PI));
    assert.ok(close(by('mum')?.a0, 1.5 * Math.PI) && close(by('mum')?.a1, 2 * Math.PI));
    assert.ok(close(by('gma')?.a0, 1.25 * Math.PI) && close(by('gma')?.a1, 1.5 * Math.PI));
    assert.ok(close(by('mgma')?.a0, 1.75 * Math.PI), "mother's mother: the last quarter");
    assert.deepEqual([by('dad')?.branch, by('mum')?.branch, by('gpa')?.branch, by('gma')?.branch, by('mgma')?.branch], [0, 1, 0, 1, 3]);
    assert.ok((by('gpa')?.r0 ?? 0) >= (by('dad')?.r1 ?? 1), 'rings do not overlap');
    const dad = by('dad');
    assert.ok(dad);
    assert.match(segmentPath(dad, 0, 0), /^M.*A.*L.*A.*Z$/);
    assert.equal(fanSegments(g, 'kid', { ...O, gens: 2 }).length, 3, 'two generations: the person and the parents');
  });

  it('starts with the home person, else the one with the most generations above them', () => {
    const g = buildGraph(people, links);
    assert.equal(pickFocus(g, 'mum'), 'mum');
    assert.equal(pickFocus(g, 'gone'), 'kid');
  });

  it('arrow keys go to the nearest card that way, and only what is in sight is drawn', () => {
    const pts = [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 300, y: 10 },
      { id: 'c', x: 300, y: -400 },
      { id: 'd', x: -300, y: 0 },
    ];
    assert.equal(nearest({ x: 0, y: 0 }, 'right', pts)?.id, 'b');
    assert.equal(nearest({ x: 0, y: 0 }, 'up', pts)?.id, 'c');
    assert.equal(nearest({ x: -300, y: 0 }, 'left', pts), null);
    const many = Array.from({ length: 400 }, (_v, i) => ({ x: (i % 20) * 300, y: Math.floor(i / 20) * 120 }));
    const seen = inView(many, { x: 0, y: 0, w: 1200, h: 800 });
    assert.ok(seen.length > 10 && seen.length < 120, String(seen.length));
  });
});
