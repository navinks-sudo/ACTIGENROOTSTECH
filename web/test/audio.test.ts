import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { JobRow, Segment } from '../../shared/contract/audio.ts';
import { bars, exportUrl, nextStart, pickJob, speakerChoices, speakerNames, steps, wordTime } from '../src/features/audio/model.ts';

const seg = (id: number, fromMs: number, toMs: number, speaker: string | null): Segment => ({
  id,
  fromMs,
  toMs,
  speaker,
  text: 'words',
  confidence: null,
  source: 'person',
  version: 1,
  by: 'Ann',
});
const row = (id: string, status: JobRow['status']): JobRow => ({
  id,
  fileId: '00000000-0000-4000-8000-000000000000',
  fileName: 'tape.wav',
  batchId: null,
  status,
  progress: 0,
  segments: 0,
  created: '',
  updated: '',
  by: '',
});

describe('audio workbench logic (Module 4)', () => {
  it('names speakers Person 1, 2 in the order they first speak, unless a person gave a name', () => {
    const list = [seg(1, 5000, 6000, 'S1'), seg(2, 0, 1000, 'S3'), seg(3, 7000, 8000, null)];
    assert.deepEqual(
      [...speakerNames({ list, speakers: {} })],
      [
        ['S3', 'Person 1'],
        ['S1', 'Person 2'],
      ],
    );
    assert.equal(speakerNames({ list, speakers: { S1: 'Gran' } }).get('S1'), 'Gran');
    assert.deepEqual(speakerChoices(list), ['S1', 'S3', 'S4']);
    assert.deepEqual(speakerChoices([]), ['S1']);
  });
  it('shows the newest job that was not cancelled', () => {
    assert.equal(pickJob([row('a', 'cancelled'), row('b', 'done')])?.id, 'b');
    assert.equal(pickJob([row('a', 'cancelled')])?.id, 'a');
    assert.equal(pickJob([]), null);
  });
  it('the steps strip: done before, now at the state, stopped where a job failed', () => {
    const at = steps({ status: 'transcribing', studio: null });
    assert.deepEqual(
      at.slice(2, 5).map((x) => x.state),
      ['done', 'now', 'next'],
    );
    const failed = steps({ status: 'failed', studio: { failedStep: 'preparing' } });
    assert.equal(failed.find((x) => x.key === 'preparing')?.state, 'stopped');
    assert.ok(steps({ status: 'done', studio: null }).every((x) => x.state === 'done'));
    assert.ok(steps({ status: 'cancelled', studio: null }).every((x) => x.state === 'next'));
  });
  it('a new line starts at the playhead, or after the line that covers it', () => {
    const list = [seg(1, 0, 4000, 'S1')];
    assert.equal(nextStart(list, 2500), 4000);
    assert.equal(nextStart(list, 6200.4), 6200);
  });
  it('word times are spread evenly over the line; the shape is squeezed by keeping the loudest', () => {
    assert.equal(wordTime({ fromMs: 1000, toMs: 3000 }, 1, 4), 1500);
    assert.deepEqual(bars([0.1, 0.9, 0.2, 0.4], 2), [0.9, 0.4]);
    assert.deepEqual(bars([], 10), []);
    assert.equal(exportUrl('aud_x', 'srt'), '/api/audio/jobs/aud_x/export?format=srt');
  });
});
