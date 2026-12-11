import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Sex } from '../../shared/contract/people.ts';
import { storyNote } from '../src/features/files/story.ts';
import {
  disagreements,
  lifeItems,
  lifespan,
  placeStops,
  relativesOf,
  smallTree,
  statCounts,
  type Ev,
  type Link,
} from '../src/features/person/model.ts';

const UNKNOWN: Sex = 'unknown';
const P = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  born: '',
  died: '',
  deceased: false,
  minor: false,
  opened: false,
  living: false,
  masked: false,
  facePermission: false,
  notes: '',
  sample: false,
  sex: UNKNOWN,
  ...extra,
});
const ev = (id: string, year: number, title: string, place = '', fileId: string | null = null): Ev => ({
  id,
  personId: 'p',
  year,
  title,
  place,
  fileId,
});
const L = (fromId: string, toId: string, kind: 'parent' | 'partner', state: 'confirmed' | 'suggested' = 'confirmed'): Link => ({
  id: `${fromId}-${toId}`,
  fromId,
  toId,
  kind,
  state,
});

describe('person screen logic', () => {
  it('writes a life span, and none for a person the server hid', () => {
    assert.equal(lifespan(P('a', 'A', { born: '1868', died: '1941' })), '1868 to 1941');
    assert.equal(lifespan(P('a', 'A', { born: '1958' })), 'Born 1958');
    assert.equal(lifespan(P('a', 'A', { born: '2004', masked: true })), '');
  });
  it('lists places in the order of their first date, one stop for a place named twice', () => {
    const stops = placeStops([
      ev('1', 1921, 'Sailed', 'Boston'),
      ev('2', 1868, 'Born', 'County Donegal'),
      ev('3', 1946, 'Picnic', 'boston'),
      ev('4', 1900, 'No place'),
    ]);
    assert.deepEqual(
      stops.map((s) => [s.place, s.from, s.to, s.count]),
      [
        ['County Donegal', 1868, 1868, 1],
        ['Boston', 1921, 1946, 2],
      ],
    );
  });
  it('finds a birth year that differs between the details and an event, and says nothing when they agree', () => {
    assert.deepEqual(
      disagreements(P('a', 'A', { born: '1892' }), [ev('1', 1893, 'Born in Galway')]).map((d) => d.what),
      ['born'],
    );
    assert.match(
      disagreements(P('a', 'A', { born: '1892' }), [ev('1', 1893, 'Born in Galway')])[0]?.text ?? '',
      /say(s)? born 1892, but an event says born 1893/,
    );
    assert.deepEqual(disagreements(P('a', 'A', { born: '1892' }), [ev('1', 1892, 'Born (Sample)')]), []);
    assert.match(
      disagreements(P('a', 'A', { born: '1898' }), [ev('1', 1898, 'Born (Sample)'), ev('2', 1899, 'Born in Donegal')])[0]?.text ?? '',
      /born 1898, but an event says born 1899/,
      'an event that agrees does not make the others plural',
    );
    assert.deepEqual(disagreements(P('a', 'A', { born: '1892' }), [ev('1', 1900, 'Census')]), []);
    assert.equal(
      disagreements(P('a', 'A', { born: '' }), [ev('1', 1890, 'Born'), ev('2', 1893, 'Born')]).length,
      1,
      'two different years and no details',
    );
    assert.deepEqual(
      disagreements(P('a', 'A', { born: '1892', masked: true }), [ev('1', 1893, 'Born')]),
      [],
      'nothing about a hidden person',
    );
  });
  it('puts events in date order with their source, and keeps the name of a file the list cannot show', () => {
    const items = lifeItems([ev('2', 1930, 'Married', '', 'f1'), ev('1', 1900, 'Born')], [{ id: 'f1', name: 'Marriage entry' }], null);
    assert.deepEqual(
      items.map((i) => i.year),
      [1900, 1930],
    );
    assert.equal(items[0]?.source, null);
    assert.deepEqual(items[1]?.source, { id: 'f1', name: 'Marriage entry', kind: null });
  });
  it('counts papers, photos, recordings and films', () => {
    const f = (kind: string) => ({ kind }) as never;
    assert.deepEqual(
      statCounts([f('paper'), f('text'), f('photo'), f('tape'), f('tape')]).map((s) => s.n),
      [2, 1, 2, 0],
    );
  });
  it('finds parents, partners, children and brothers and sisters from the whole tree', () => {
    const people = ['me', 'mum', 'dad', 'sis', 'kid', 'wife'].map((id) => P(id, id));
    const links = [
      L('mum', 'me', 'parent'),
      L('dad', 'me', 'parent'),
      L('mum', 'sis', 'parent'),
      L('dad', 'sis', 'parent'),
      L('me', 'kid', 'parent'),
      L('me', 'wife', 'partner', 'suggested'),
    ];
    const r = relativesOf('me', people, links);
    assert.deepEqual(
      r.map((x) => `${x.relation}:${x.person.id}`),
      ['Parent:mum', 'Parent:dad', 'Partner:wife', 'Child:kid', 'Brother or sister:sis'],
    );
    assert.equal(r.find((x) => x.person.id === 'wife')?.suggested, true);
    assert.equal(r.find((x) => x.relation === 'Brother or sister')?.linkId, null, 'a sibling has no link of its own');
  });
  it('draws a small tree by rows, keeps the person in their row, and counts the names cut off', () => {
    const people = ['gp', 'mum', 'me', 'k1', 'k2', 'k3', 'k4', 'k5'].map((id) => P(id, `${id} Walsh`));
    const links = [L('gp', 'mum', 'parent'), L('mum', 'me', 'parent'), ...['k1', 'k2', 'k3', 'k4', 'k5'].map((k) => L('me', k, 'parent'))];
    const t = smallTree('me', people, links);
    assert.equal(t.nodes.length, 3 + 3, 'grandparent, parent, me, and three of the five children');
    assert.equal(t.more, 2);
    assert.equal(t.nodes.find((n) => n.id === 'me')?.label, 'me');
    assert.ok(
      t.links.every((l) => t.nodes.some((n) => n.id === l.from) && t.nodes.some((n) => n.id === l.to)),
      'no line to a name that is cut off',
    );
    assert.equal(smallTree('me', [P('me', 'Me Only')], []).nodes.length, 1, 'a person alone');
  });
  it('writes the diary note on one line and cuts a long list with a count', () => {
    assert.equal(storyNote(['A.wav', 'B.jpg']), 'A.wav; B.jpg');
    const many = Array.from({ length: 200 }, (_v, i) => `Record number ${i} with a fairly long file name.pdf`);
    const note = storyNote(many);
    assert.ok(note.length <= 5000 && !note.includes('\n') && /; and \d+ more$/.test(note), note.slice(-40));
  });
});
