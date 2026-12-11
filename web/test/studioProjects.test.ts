import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StudioProject } from '../../shared/contract/studio.ts';
import {
  activityWords,
  ago,
  attentionFrom,
  checkedPercent,
  kindWords,
  pageGroups,
  stepsFor,
} from '../src/features/studio/projects/derive.ts';

const project = (o: Partial<StudioProject>): StudioProject => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Deeds',
  files: 2,
  pages: 10,
  checkedPages: 5,
  draftPages: 0,
  kinds: ['paper'],
  lead: null,
  lastAdded: null,
  lastActivity: null,
  cover: null,
  ...o,
});

describe('studio projects: what the page says about the numbers', () => {
  it('never shows more than 100 percent checked, and 0 when there are no pages', () => {
    assert.equal(checkedPercent(project({})), 50);
    assert.equal(checkedPercent(project({ pages: 0, checkedPages: 0 })), 0);
    assert.equal(checkedPercent(project({ pages: 4, checkedPages: 9 })), 100);
  });
  it('names the kinds of file once each, and the steps of the main kind', () => {
    assert.equal(kindWords(['paper', 'text', 'photo']), 'Documents, Photos');
    assert.equal(kindWords([]), 'No files yet');
    assert.deepEqual(stepsFor(['tape', 'paper']), ['Denoise', 'transcribe', 'speakers']);
  });
  it('lists attention items only for real things: pages waiting, runs that failed or could not start, people waiting', () => {
    const b = (status: 'failed' | 'not_connected' | 'done') => ({
      id: '00000000-0000-4000-8000-000000000002',
      featureNo: 16,
      featureName: 'x',
      status,
      files: 1,
      message: '',
      created: '2026-01-01',
      finished: null,
    });
    assert.deepEqual(attentionFrom([project({})], [b('done')], 0), []);
    const items = attentionFrom([project({ draftPages: 1 })], [b('failed'), b('not_connected')], 2);
    assert.deepEqual(
      items.map((i) => i.id),
      ['check-00000000-0000-4000-8000-000000000001', 'failed', 'stuck', 'join'],
    );
    assert.match(items[0]?.text ?? '', /1 page to check/);
  });
  it('writes how long ago in the page words', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    assert.equal(ago('2026-12-10T11:50:00Z', now), '10 min');
    assert.equal(ago('2026-12-10T10:00:00Z', now), '2 h');
    assert.equal(ago('2026-12-09T09:00:00Z', now), 'Yesterday');
    assert.equal(ago('nonsense', now), '');
  });
  it('turns a history entry into a sentence, and leaves sign-ins out', () => {
    assert.equal(activityWords('file.add', 'deed.png'), 'added deed.png');
    assert.equal(activityWords('export.all', ''), 'exported records');
    assert.equal(activityWords('login', ''), null);
    assert.equal(activityWords('session.ended', ''), null);
  });

  it('puts the page-run states into plain-word groups, in the order a page goes through them', () => {
    const g = pageGroups({ uploaded: 2, reading: 3, validating: 1, needs_review: 4, failed: 1, cancelled: 2 });
    assert.deepEqual(
      g.map((x) => [x.id, x.n]),
      [
        ['waiting', 2],
        ['working', 4],
        ['person', 4],
        ['ready', 0],
        ['approved', 0],
        ['exported', 0],
        ['stopped', 3],
      ],
    );
    assert.ok(pageGroups({}).every((x) => x.n === 0));
  });
});
