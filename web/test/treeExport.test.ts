import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PersonOut } from '../../shared/contract/people.ts';
import { treeSvg } from '../src/features/tree/exportTree.ts';
import { buildGraph, layoutFor } from '../src/features/tree/layout.ts';

const P = (id: string, over: Partial<PersonOut> = {}): PersonOut => ({
  id,
  name: `${id} Walsh`,
  born: '1900',
  died: '',
  deceased: false,
  minor: false,
  opened: false,
  living: false,
  masked: false,
  facePermission: false,
  notes: '',
  sample: false,
  sex: 'unknown',
  ...over,
});

describe('tree picture portraits', () => {
  const ppl = [P('ann'), P('bob'), P('kid', { masked: true, living: true, name: 'Private', born: '' })];
  const g = buildGraph(ppl, [
    { id: 'l1', fromId: 'ann', toId: 'kid', kind: 'parent', state: 'confirmed' },
    { id: 'l2', fromId: 'bob', toId: 'kid', kind: 'parent', state: 'confirmed' },
  ]);
  const layout = layoutFor('descendants', g, 'ann', { gens: 4, depth: new Map(), slots: false });
  const draw = (portraits: Map<string, string>): string =>
    treeSvg({ title: 'T', people: g.people, places: new Map(), layout, fan: null, portraits }).svg;

  it('draws the portrait when there is one and initials when there is not', () => {
    const svg = draw(new Map([['ann', 'data:image/jpeg;base64,QUFB']]));
    assert.match(svg, /<image href="data:image\/jpeg;base64,QUFB"[^>]*clip-path="url\(#pc0\)"/);
    assert.equal((svg.match(/<image /g) ?? []).length, 1);
    assert.doesNotMatch(svg, />AW</); // Ann's initials give way to her photo
    assert.match(svg, />BW</); // Bob has no photo, so his initials stay
  });

  it('a hidden living person gets no photo and no name, even if one was passed', () => {
    const svg = draw(new Map([['kid', 'data:image/jpeg;base64,S0lE']]));
    assert.doesNotMatch(svg, /S0lE/);
    assert.doesNotMatch(svg, /kid Walsh/);
    assert.match(svg, />\?</);
  });
});
