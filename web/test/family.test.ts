import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Job } from '../../shared/contract/family.ts';
import { clip, csvRows, parseList, startChoices, stillToDo, toConfirm } from '../src/features/family/model.ts';

const job = (extra: Partial<Job> = {}): Job => ({
  id: '00000000-0000-4000-8000-000000000000',
  from: 'speech',
  status: 'awaiting_confirm',
  title: 't',
  created: '',
  by: '',
  segments: null,
  persons: [
    { ref: 'me', name: '', born: '', died: '', part: 'the speaker', seen: null, matches: [] },
    { ref: 'p1', name: 'Ann Devlin', born: '', died: '', part: 'named', seen: null, matches: [] },
    {
      ref: 'p2',
      name: 'John Devlin',
      born: '',
      died: '',
      part: 'named',
      seen: null,
      matches: [
        { personId: '11111111-1111-4111-8111-111111111111', name: 'John Devlin', born: '1850', score: 0.7, reasons: ['Same name'] },
      ],
    },
  ],
  links: [
    { ref: 'l1', from: 'p1', to: 'me', kind: 'parent', uncertain: false, seen: null },
    { ref: 'l2', from: 'p1', to: 'p2', kind: 'partner', uncertain: true, seen: null },
  ],
  events: [],
  unclear: [],
  needsSpeaker: true,
  added: null,
  engine: { kind: 'rules', name: 'r', version: '1' },
  ...extra,
});

describe('family intake: lists and choices', () => {
  it('reads CSV cells with quotes, commas and blank lines', () => {
    assert.deepEqual(csvRows('name,born\n"Walsh, Mary",1880\r\n\n"Say ""hi""",\n'), [
      ['name', 'born'],
      ['Walsh, Mary', '1880'],
      ['Say "hi"', ''],
    ]);
  });
  it('turns a list into people and the links it states, and reports names it cannot find instead of guessing', () => {
    const r = parseList(
      'Name,Born,Father,Mother,Partner\nMary Devlin,1881,John Devlin,Ann Devlin,\nJohn Devlin,1850,,,Ann Devlin\nAnn Devlin,1852,,,John Devlin\nTom,,Pat Nobody,,\n,1900\nMary Devlin,1999',
    );
    assert.deepEqual(
      r.persons.map((p) => [p.ref, p.name, p.born]),
      [
        ['r2', 'Mary Devlin', '1881'],
        ['r3', 'John Devlin', '1850'],
        ['r4', 'Ann Devlin', '1852'],
        ['r5', 'Tom', ''],
      ],
    );
    assert.deepEqual(r.relationships, [
      { from: 'r3', to: 'r2', kind: 'parent' },
      { from: 'r4', to: 'r2', kind: 'parent' },
      { from: 'r3', to: 'r4', kind: 'partner' },
    ]);
    assert.equal(r.problems.length, 3);
    assert.match(r.problems.join(' '), /Pat Nobody/);
    assert.match(parseList('born\n1900').problems[0] ?? '', /name/);
  });
  it('asks before saving: who the speaker is, and which of two people with the same name', () => {
    const j = job();
    const c = startChoices(j);
    assert.equal(c.persons.p1?.choice, 'new');
    assert.equal(c.persons.p2?.choice, '', 'a possible match is asked about, not decided');
    assert.equal(c.links.l2, false, 'a "maybe" link starts unticked');
    assert.equal(stillToDo(j, c).length, 2);
    const me = c.persons.me;
    const p2 = c.persons.p2;
    if (!me || !p2) throw new Error('missing');
    me.name = 'Rose Kelly';
    p2.choice = 'same';
    p2.personId = '11111111-1111-4111-8111-111111111111';
    assert.deepEqual(stillToDo(j, c), []);
    const out = toConfirm(j, c);
    assert.deepEqual(out.persons, [
      { ref: 'me', action: 'new', name: 'Rose Kelly' },
      { ref: 'p1', action: 'new' },
      { ref: 'p2', action: 'same', personId: '11111111-1111-4111-8111-111111111111' },
    ]);
    assert.deepEqual(out.links, [
      { ref: 'l1', accept: true },
      { ref: 'l2', accept: false },
    ]);
  });
  it('writes the moment of a recording in minutes and seconds', () => {
    assert.equal(clip(41_000, 65_500), 'at 0:41 to 1:05');
    assert.equal(clip(null, null), '');
  });
});
