import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { Job, JobRow } from '../../shared/contract/audio.ts';
import { audioTick, NOT_HEARD, type SpeechEngine } from '../src/audio.ts';
import { filePath } from '../src/files.ts';
import { call, newSpace, person, start, upload, type Harness, type Person } from './harness.ts';

/** A mono 16-bit WAV: `tone` seconds of a 440 Hz note, then `quiet` seconds of silence. */
export function wav(tone: number, quiet = 0, rate = 8000): Buffer {
  const n = Math.round((tone + quiet) * rate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < tone * rate; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000), 44 + i * 2);
  return b;
}
const J = z.object({ job: Job });
const Started = z.object({ jobs: z.array(JobRow), batchId: z.string().nullable() });
const fileOf = async (h: Harness, p: Person, bytes: Buffer, name = 'interview_sample.wav'): Promise<string> =>
  z.object({ file: z.object({ id: z.string() }) }).parse((await upload(h, p, 1, name, bytes, { 'x-living': 'no' })).body).file.id;
const begin = async (h: Harness, p: Person, fileId: string, extra: Record<string, string> = {}): Promise<string> => {
  const r = await call(h, p, 'POST', '/api/audio/jobs', { fileIds: [fileId] }, extra);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return Started.parse(r.body).jobs[0]?.id ?? '';
};
const get = async (h: Harness, p: Person, id: string, view = 'studio'): Promise<z.infer<typeof Job>> => {
  const r = await call(h, p, 'GET', `/api/audio/jobs/${id}?view=${view}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return J.parse(r.body).job;
};

describe('audio (Module 4)', () => {
  let h: Harness;
  let clock = Date.now();
  let space: string;
  let admin: Person;
  let member: Person;
  let checker: Person;
  let viewer: Person;
  before(async () => {
    h = await start({}, { clock: () => clock });
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin');
    member = await person(h, space, 'Operator', 'Mary Member');
    checker = await person(h, space, 'Checker', 'Cora Checker');
    viewer = await person(h, space, 'Viewer');
  });
  after(() => h.close());

  it('a job id has the module prefix; the worker measures a WAV on the server, cuts pieces and invents no words', async () => {
    const file = await fileOf(h, admin, wav(3, 3));
    const sha = createHash('sha256')
      .update(readFileSync(filePath(h.app, space, file)))
      .digest('hex');
    const id = await begin(h, admin, file);
    assert.match(id, /^aud_[0-9a-f]{32}$/);
    assert.equal((await get(h, admin, id)).status, 'queued');
    await audioTick(h.app);
    const j = await get(h, admin, id);
    assert.equal(j.status, 'needs_review');
    assert.equal(j.durationMs, 6000);
    assert.equal(j.list.length, 0, 'no words were written by a machine');
    assert.equal(j.studio?.reason, NOT_HEARD);
    assert.equal(j.studio?.measuredBy, 'server');
    assert.ok((j.studio?.measures?.loudnessDb ?? 0) < -10);
    assert.deepEqual(j.studio?.measures?.silences, [{ fromMs: 3000, toMs: 6000 }]);
    assert.deepEqual(
      j.studio?.pieces.map((p) => p.status),
      ['not_connected'],
    );
    assert.equal(
      createHash('sha256')
        .update(readFileSync(filePath(h.app, space, file)))
        .digest('hex'),
      sha,
      'the original is unchanged',
    );
  });

  it('the same Idempotency-Key gives one job; a picture is not a recording', async () => {
    const file = await fileOf(h, admin, wav(1));
    const a = await begin(h, admin, file, { 'idempotency-key': 'audio-key-0001' });
    const b = await begin(h, admin, file, { 'idempotency-key': 'audio-key-0001' });
    assert.equal(a, b);
    const png = z
      .object({ file: z.object({ id: z.string() }) })
      .parse(
        (
          await upload(
            h,
            admin,
            1,
            'a.png',
            Buffer.from(
              '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082',
              'hex',
            ),
          )
        ).body,
      ).file.id;
    assert.equal((await call(h, admin, 'POST', '/api/audio/jobs', { fileIds: [png] })).status, 422);
  });

  it('a damaged recording stops with UNREADABLE_FILE and keeps the original', async () => {
    const bad = Buffer.concat([Buffer.from('RIFF\u0000\u0000\u0000\u0000WAVEjunk', 'latin1'), Buffer.alloc(64)]);
    const id = await begin(h, admin, await fileOf(h, admin, bad, 'broken.wav'));
    await audioTick(h.app);
    const j = await get(h, admin, id);
    assert.equal(j.status, 'failed');
    assert.match(j.studio?.reason ?? '', /UNREADABLE_FILE/);
  });

  it('roles: a member types and fixes words, a checker approves, only the owner exports; a viewer only reads the simple view', async () => {
    const id = await begin(h, member, await fileOf(h, member, wav(2, 8)));
    await audioTick(h.app);
    const add = (p: Person, body: unknown): Promise<{ status: number; body: unknown }> =>
      call(h, p, 'POST', `/api/audio/jobs/${id}/segments`, body);
    assert.equal((await add(viewer, { fromMs: 0, toMs: 1000, text: 'x' })).status, 403);
    assert.equal((await add(member, { fromMs: 0, toMs: 20_000, text: 'too long' })).status, 422, 'all times inside the file');
    assert.equal((await add(member, { fromMs: 900, toMs: 900, text: 'nothing' })).status, 422);
    assert.equal((await add(member, { fromMs: 0, toMs: 4200, speaker: 'S1', text: 'Tell me where you were born.' })).status, 200);
    let j = J.parse((await add(member, { fromMs: 9000, toMs: 9800, speaker: 'S2', text: 'In Galway, by the sea.' })).body).job;
    assert.equal(j.list.length, 2);
    const first = j.list[0];
    assert.ok(first);
    // fixing the words keeps the old ones; a stale version is refused
    const put = (v: number, text: string): Promise<{ status: number; body: unknown }> =>
      call(h, member, 'PUT', `/api/audio/jobs/${id}/segments/${first.id}`, { fromMs: 0, toMs: 4200, speaker: 'S1', text, version: v });
    assert.equal((await put(1, 'Tell me where you were born, Gran.')).status, 200);
    assert.equal((await put(1, 'again')).status, 409);
    const hist = z
      .object({ edits: z.array(z.object({ old: z.string(), new: z.string() })) })
      .parse((await call(h, member, 'GET', `/api/audio/jobs/${id}/segments/${first.id}/history`)).body);
    assert.equal(hist.edits.length, 1);
    assert.match(hist.edits[0]?.old ?? '', /were born\./);
    assert.equal((await call(h, member, 'PUT', `/api/audio/jobs/${id}/speakers`, { label: 'S2', name: 'Gran' })).status, 200);
    j = J.parse((await call(h, member, 'POST', `/api/audio/jobs/${id}/chapters/rules`, { pauseMs: 4000 })).body).job;
    assert.equal(j.chapters.length, 2, 'a pause of 4.8 s starts a new chapter');
    assert.equal(j.chapters[1]?.title, 'In Galway, by the sea.');
    j = J.parse(
      (await call(h, member, 'POST', `/api/audio/jobs/${id}/marks`, { kind: 'place', value: 'Galway', fromMs: 9000, toMs: 9800 })).body,
    ).job;
    assert.equal(j.marks[0]?.quote, 'In Galway, by the sea.', 'the words said then are kept as evidence');
    assert.equal(
      (await call(h, member, 'POST', `/api/audio/jobs/${id}/marks`, { kind: 'place', value: 'x', fromMs: 9000, toMs: 99_000 })).status,
      422,
    );

    assert.equal((await call(h, member, 'POST', `/api/audio/jobs/${id}/approve`)).status, 403);
    assert.equal((await call(h, checker, 'POST', `/api/audio/jobs/${id}/approve`)).status, 200);
    assert.equal((await get(h, admin, id)).status, 'done');
    assert.equal((await get(h, admin, id)).approvedBy, 'Cora Checker');

    assert.equal((await call(h, member, 'GET', `/api/audio/jobs/${id}/export?format=srt`)).status, 403);
    const srt = await call(h, admin, 'GET', `/api/audio/jobs/${id}/export?format=srt`);
    assert.equal(srt.status, 200);
    assert.equal(
      srt.body,
      '1\n00:00:00,000 --> 00:00:04,200\nPerson 1: Tell me where you were born, Gran.\n\n2\n00:00:09,000 --> 00:00:09,800\nGran: In Galway, by the sea.\n',
    );
    const vtt = await call(h, admin, 'GET', `/api/audio/jobs/${id}/export?format=vtt`);
    assert.match(String(vtt.body), /^WEBVTT\n\n00:00:00\.000 --> 00:00:04\.200\n<v Person 1>Tell me/);
    const json = z
      .object({ job_id: z.string(), draft: z.boolean(), output: z.object({ segments: z.array(z.object({ from_ms: z.number() })) }) })
      .parse((await call(h, admin, 'GET', `/api/audio/jobs/${id}/export?format=json`)).body);
    assert.equal(json.draft, false);
    assert.equal(json.output.segments.length, 2);
    assert.match(String((await call(h, admin, 'GET', `/api/audio/jobs/${id}/export?format=txt`)).body), /\[0:09\] Gran: In Galway/);

    // a change after approval sends it back for checking
    await call(h, member, 'POST', `/api/audio/jobs/${id}/segments`, { fromMs: 5000, toMs: 6000, text: 'Mm.' });
    assert.equal((await get(h, admin, id)).status, 'needs_review');

    // the simple view: the words, chapters and people, nothing about how it was made
    assert.equal((await call(h, viewer, 'GET', `/api/audio/jobs/${id}?view=studio`)).status, 403);
    const simple = await get(h, viewer, id, 'simple');
    assert.equal(simple.studio, null);
    assert.ok(simple.list.every((s) => s.confidence === null));
    assert.doesNotMatch(JSON.stringify(simple), /restor|improv|filter|measure|engine/i);

    // jump to the moment: a search returns the time
    const hits = z
      .object({ hits: z.array(z.object({ fromMs: z.number(), jobId: z.string() })) })
      .parse((await call(h, viewer, 'GET', '/api/audio/search?q=galway%20sea')).body).hits;
    assert.deepEqual(
      hits.map((x) => [x.jobId, x.fromMs]),
      [[id, 9000]],
    );
  });

  it('another space cannot see, search or change a job; a guest cannot reach audio at all', async () => {
    const id = await begin(h, admin, await fileOf(h, admin, wav(1, 1)));
    await audioTick(h.app);
    await call(h, admin, 'POST', `/api/audio/jobs/${id}/segments`, { fromMs: 0, toMs: 900, text: 'private words' });
    const other = await person(h, newSpace(h, 'enterprise'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/audio/jobs/${id}`)).status, 404);
    assert.equal((await call(h, other, 'POST', `/api/audio/jobs/${id}/segments`, { fromMs: 0, toMs: 10, text: 'x' })).status, 404);
    assert.equal((await call(h, other, 'GET', `/api/audio/jobs/${id}/export?format=txt`)).status, 404);
    assert.equal((await call(h, other, 'DELETE', `/api/audio/jobs/${id}`)).status, 404);
    assert.deepEqual((await call(h, other, 'GET', '/api/audio/search?q=private')).body, { hits: [] });
    const guest = await person(h, space, 'Guest');
    assert.equal((await call(h, guest, 'GET', '/api/audio/jobs')).status, 403);
  });

  it('cancel, retry and delete follow the state rules; delete removes words and marks but never the recording', async () => {
    const file = await fileOf(h, admin, wav(1));
    const id = await begin(h, admin, file);
    assert.equal((await call(h, admin, 'POST', `/api/audio/jobs/${id}/retry`)).status, 409, 'only a stopped job is retried');
    assert.equal((await call(h, admin, 'POST', `/api/audio/jobs/${id}/cancel`)).status, 200);
    await audioTick(h.app);
    assert.equal((await get(h, admin, id)).status, 'cancelled', 'a cancelled job is not picked up');
    assert.equal((await call(h, admin, 'POST', `/api/audio/jobs/${id}/segments`, { fromMs: 0, toMs: 10, text: 'x' })).status, 409);
    assert.equal((await call(h, member, 'DELETE', `/api/audio/jobs/${id}`)).status, 403);
    assert.equal((await call(h, admin, 'DELETE', `/api/audio/jobs/${id}`)).status, 200);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM audio_pieces WHERE job_id=?', id)?.n, 0);
    assert.equal((await call(h, admin, 'GET', `/api/audio/jobs/${id}`)).status, 404);
    assert.equal((await call(h, admin, 'GET', `/api/files/${file}`)).status, 200);
  });

  it('a long file is cut into five-minute pieces; a killed worker resumes at the unfinished piece; silence gives no words', async () => {
    const heard: number[] = [];
    let words = true;
    const speech: SpeechEngine = {
      kind: 'local',
      name: 'test engine',
      version: '1',
      connected: true,
      transcribe: (p) => {
        heard.push(p.fromMs);
        return Promise.resolve({
          segments: words
            ? [
                { fromMs: p.fromMs + 1000, toMs: p.fromMs + 3000, text: `words at ${p.fromMs}`, confidence: 0.9 },
                { fromMs: p.fromMs + 500, toMs: (p.toMs ?? 0) + 60_000, text: 'runs past the end', confidence: 0.4 },
              ]
            : [],
        });
      },
    };
    const id = await begin(h, admin, await fileOf(h, admin, wav(1, 659, 800), 'tape_60.wav'));
    await audioTick(h.app, { speech, limit: 4 }); // queued, preparing, improving, first piece
    assert.equal(heard.length, 1);
    // a worker takes the job and dies holding it
    h.app.db.run('UPDATE audio_jobs SET lease_owner=?, lease_until=? WHERE id=?', 'dead-worker', clock + 90_000, id);
    assert.equal(await audioTick(h.app, { speech }), 0, 'nobody touches a job under a live lease');
    clock += 91_000;
    await audioTick(h.app, { speech });
    assert.equal(heard.length, 3, 'pieces 2 and 3 only: piece 1 was not heard again');
    const j = await get(h, admin, id);
    assert.equal(j.status, 'needs_review');
    assert.deepEqual(
      j.studio?.pieces.map((p) => [p.fromMs, p.toMs]),
      [
        [0, 300_000],
        [298_000, 600_000],
        [598_000, 660_000],
      ],
    );
    assert.ok(
      j.list.every((s) => s.fromMs >= 0 && s.toMs <= 660_000 && s.toMs > s.fromMs),
      'all times inside the file',
    );
    assert.match(j.studio?.reason ?? '', /low confidence/);

    words = false;
    const quiet = await begin(h, admin, await fileOf(h, admin, wav(0, 5), 'silence.wav'));
    await audioTick(h.app, { speech });
    const q = await get(h, admin, quiet);
    assert.equal(q.list.length, 0);
    assert.equal(q.status, 'done');
  });

  it('a problem at a step waits and tries again, then stops; retry resumes there', async () => {
    const id = await begin(h, admin, await fileOf(h, admin, wav(1)));
    const boom = (): Error => new Error('disk away');
    await audioTick(h.app, { fault: boom, limit: 1 });
    let j = await get(h, admin, id);
    assert.equal(j.studio?.attempts, 1);
    for (const wait of [10_000, 60_000, 300_000]) {
      clock += wait + 1;
      await audioTick(h.app, { fault: boom, limit: 1 });
    }
    j = await get(h, admin, id);
    assert.equal(j.status, 'failed');
    assert.equal(j.studio?.failedStep, 'queued');
    assert.equal((await call(h, admin, 'POST', `/api/audio/jobs/${id}/retry`)).status, 200);
    await audioTick(h.app);
    assert.equal((await get(h, admin, id)).status, 'needs_review');
  });

  it('archives: staff fill in catalogue details and start a batch; the public viewer reads but cannot change', async () => {
    const arch = newSpace(h, 'archives');
    const staff = await person(h, arch, 'Operator');
    const publicViewer = await person(h, arch, 'Viewer');
    const a = await fileOf(h, staff, wav(1), 'reel_a.wav');
    const b = await fileOf(h, staff, wav(1), 'reel_b.wav');
    const r = Started.parse(
      (await call(h, staff, 'POST', '/api/audio/jobs', { fileIds: [a, b], catalogue: { reference: 'OH/1/2' } })).body,
    );
    assert.equal(r.jobs.length, 2);
    assert.match(r.batchId ?? '', /^b_[0-9a-f]{32}$/);
    assert.ok(r.jobs.every((x) => x.batchId === r.batchId));
    await audioTick(h.app);
    const id = r.jobs[0]?.id ?? '';
    const put = await call(h, staff, 'PUT', `/api/audio/jobs/${id}/catalogue`, {
      reference: 'OH/1/2',
      title: 'Oral history, reel A',
      date: '1974',
    });
    assert.equal(J.parse(put.body).job.catalogue?.title, 'Oral history, reel A');
    assert.equal((await call(h, publicViewer, 'PUT', `/api/audio/jobs/${id}/catalogue`, { title: 'x' })).status, 403);
    assert.equal((await call(h, publicViewer, 'POST', '/api/audio/jobs', { fileIds: [a] })).status, 403);
    assert.equal((await get(h, publicViewer, id, 'simple')).catalogue?.reference, 'OH/1/2');
  });

  it('measures from a browser are kept for a file the server cannot read, and must stay inside the file', async () => {
    const mp3 = Buffer.concat([Buffer.from('ID3', 'latin1'), Buffer.alloc(400)]);
    const id = z
      .object({ jobs: z.array(z.object({ id: z.string() })) })
      .parse(
        (await call(h, admin, 'POST', '/api/audio/jobs', { fileIds: [await fileOf(h, admin, mp3, 'tape.mp3')], durationMs: 5000 })).body,
      ).jobs[0]?.id;
    await audioTick(h.app);
    const m = {
      loudnessDb: -40,
      peakDb: -3,
      noiseFloorDb: -30,
      clipping: 0,
      hum: 0.5,
      clicksPerMin: 0,
      silences: [{ fromMs: 0, toMs: 2000 }],
    };
    assert.equal(
      (
        await call(h, admin, 'POST', `/api/audio/jobs/${id}/measures`, {
          measures: { ...m, silences: [{ fromMs: 0, toMs: 9000 }] },
          durationMs: 5000,
        })
      ).status,
      422,
    );
    const j = J.parse((await call(h, admin, 'POST', `/api/audio/jobs/${id}/measures`, { measures: m, durationMs: 5000 })).body).job;
    assert.equal(j.studio?.measuredBy, 'browser');
    assert.deepEqual(j.studio?.filtersAsked, ['loudness', 'hum', 'hiss']);
    assert.match(j.studio?.improveNote ?? '', /^Measured in a browser\. Not connected/);
    assert.equal(j.durationMs, 5000);
  });
});
