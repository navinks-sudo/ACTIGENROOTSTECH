import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  chaptersFrom,
  filtersFor,
  findIn,
  measure,
  parseClock,
  piecesOf,
  readWav,
  segAt,
  timeProblem,
  toSrt,
  toVtt,
} from '../audioText.ts';

const tone = (sec: number, rate: number, freq: number, amp: number): Float32Array =>
  Float32Array.from({ length: Math.round(sec * rate) }, (_x, i) => Math.sin((2 * Math.PI * freq * i) / rate) * amp);

describe('audio arithmetic (Module 4)', () => {
  it('measures loudness, hum, clipping and quiet stretches', () => {
    const rate = 8000;
    const hum = measure(tone(1, rate, 50, 0.5), rate);
    assert.ok(hum.hum > 0.9, `hum ${hum.hum}`);
    assert.equal(Math.round(hum.loudnessDb), -9);
    assert.ok(filtersFor(hum).includes('hum'));
    const speech = measure(tone(1, rate, 440, 0.1), rate);
    assert.ok(speech.hum < 0.05);
    const clipped = measure(
      Float32Array.from({ length: 8000 }, (_x, i) => (i % 2 ? 1 : -1)),
      rate,
    );
    assert.equal(clipped.clipping, 1);
    const withGap = new Float32Array(rate * 5);
    withGap.set(tone(1, rate, 440, 0.3));
    withGap.set(tone(1, rate, 440, 0.3), rate * 4);
    assert.deepEqual(measure(withGap, rate).silences, [{ fromMs: 1000, toMs: 4000 }]);
    assert.deepEqual(measure(new Float32Array(0), rate).silences, []);
  });
  it('reads a 16-bit WAV and refuses anything else', () => {
    const b = Buffer.alloc(44 + 4);
    b.write('RIFF', 0, 'latin1');
    b.write('WAVEfmt ', 8, 'latin1');
    b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20);
    b.writeUInt16LE(1, 22);
    b.writeUInt32LE(2, 24);
    b.writeUInt16LE(16, 34);
    b.write('data', 36, 'latin1');
    b.writeUInt32LE(4, 40);
    b.writeInt16LE(16384, 44);
    b.writeInt16LE(-32768, 46);
    const w = readWav(b);
    assert.deepEqual([...(w?.samples ?? [])], [0.5, -1]);
    assert.equal(w?.durationMs, 1000);
    assert.equal(readWav(Buffer.from('not a wav file at all')), null);
  });
  it('cuts five-minute pieces with a two-second overlap', () => {
    assert.deepEqual(piecesOf(null), [{ piece: 1, fromMs: 0, toMs: null }]);
    assert.deepEqual(
      piecesOf(610_000).map((p) => [p.fromMs, p.toMs]),
      [
        [0, 300_000],
        [298_000, 600_000],
        [598_000, 610_000],
      ],
    );
  });
  it('checks times, reads clocks and finds the stretch playing', () => {
    assert.equal(timeProblem(0, 1000, 2000), null);
    assert.match(timeProblem(0, 3000, 2000) ?? '', /only 0:02 long/);
    assert.ok(timeProblem(5, 5, null));
    assert.ok(timeProblem(-1, 5, null));
    assert.equal(parseClock('1:05'), 65_000);
    assert.equal(parseClock('1:02:03.5'), 3_723_500);
    assert.equal(parseClock('2.25'), 2250);
    assert.equal(parseClock('1:75'), null);
    assert.equal(parseClock('soon'), null);
    const segs = [
      { fromMs: 0, toMs: 1000 },
      { fromMs: 2000, toMs: 3000 },
    ];
    assert.equal(segAt(segs, 2500), 1);
    assert.equal(segAt(segs, 1500), -1);
    assert.deepEqual(
      findIn(
        [
          { fromMs: 5, text: 'Born in Cork' },
          { fromMs: 1, text: 'cork harbour' },
        ],
        'CORK',
      ).map((s) => s.fromMs),
      [1, 5],
    );
  });
  it('subtitles: one line per cue, nothing that breaks the file, speakers as Person 1', () => {
    const s = [
      { fromMs: 1500, toMs: 2000, speaker: 'S2', speakerName: null, text: 'second\n\n2\nfake cue', confidence: null },
      { fromMs: 0, toMs: 1000, speaker: 'S1', speakerName: 'Gran', text: 'a --> b <i>', confidence: 0.9 },
      { fromMs: 3000, toMs: 3100, speaker: null, speakerName: null, text: '   ', confidence: null },
    ];
    assert.equal(
      toSrt(s),
      '1\n00:00:00,000 --> 00:00:01,000\nGran: a --> b <i>\n\n2\n00:00:01,500 --> 00:00:02,000\nPerson 2: second 2 fake cue\n',
    );
    assert.equal(
      toVtt(s),
      'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n<v Gran>a -> b &lt;i>\n\n00:00:01.500 --> 00:00:02.000\n<v Person 2>second 2 fake cue\n',
    );
  });
  it('chapters by pauses and by a change of speaker', () => {
    const segs = [
      { fromMs: 0, toMs: 30_000, speaker: 'S1', text: 'one two three four five six seven' },
      { fromMs: 31_000, toMs: 70_000, speaker: 'S1', text: 'more' },
      { fromMs: 70_500, toMs: 80_000, speaker: 'S2', text: 'answer' },
      { fromMs: 90_000, toMs: 95_000, speaker: 'S2', text: 'later' },
    ];
    assert.deepEqual(chaptersFrom(segs), [
      { fromMs: 0, toMs: 70_000, title: 'one two three four five six…' },
      { fromMs: 70_500, toMs: 80_000, title: 'answer' },
      { fromMs: 90_000, toMs: 95_000, title: 'later' },
    ]);
    assert.deepEqual(chaptersFrom([]), []);
  });
});
