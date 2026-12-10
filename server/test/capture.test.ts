import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { detect } from '../src/sniff.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

// What a browser's own recorder makes (MediaRecorder): sound-only WebM from Chrome and Firefox's relatives, sound-only MP4 from Safari.
const ebml = (...codecs: string[]): Buffer =>
  Buffer.concat([
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]),
    Buffer.alloc(40),
    ...codecs.map((c) => Buffer.from(c)),
    Buffer.alloc(200),
  ]);
const u32 = (n: number): Buffer => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const mp4With = (...handlers: string[]): Buffer =>
  Buffer.concat([
    u32(24),
    Buffer.from('ftypiso5'),
    u32(0),
    Buffer.from('iso5mp41'),
    ...handlers.flatMap((h) => [u32(33), Buffer.from('hdlr'), Buffer.alloc(8), Buffer.from(h), Buffer.alloc(32)]),
  ]);

describe('what a recording from the browser is', () => {
  it('sound-only WebM is a tape, WebM with a picture track is a film', () => {
    const s = detect(ebml('A_OPUS'));
    assert.deepEqual([s?.kind, s?.mime, s?.ext], ['tape', 'audio/webm', 'weba']);
    assert.equal(detect(ebml('V_VP9', 'A_OPUS'))?.kind, 'film');
    assert.equal(detect(ebml('V_VP8'))?.kind, 'film');
    assert.equal(detect(ebml())?.kind, 'film', 'with no track list in view it stays a film, as before');
  });
  it('sound-only MP4 is a tape, MP4 with a picture track is a film', () => {
    assert.equal(detect(mp4With('soun'))?.kind, 'tape');
    assert.equal(detect(mp4With('vide', 'soun'))?.kind, 'film');
    assert.equal(detect(mp4With())?.kind, 'film');
    assert.equal(detect(Buffer.concat([u32(24), Buffer.from('ftypM4A '), Buffer.alloc(20)]))?.kind, 'tape');
  });
});

const Out = z.object({ file: z.object({ id: z.string(), kind: z.string(), mime: z.string(), name: z.string() }) });
describe('phone capture: what the upload route does with a scan, a stone photo and a story', () => {
  let h: Harness;
  let space: string;
  let owner: Person;
  let member: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    owner = await person(h, space, 'Admin');
    member = await person(h, space, 'Operator');
  });
  after(() => h.close());

  it('a scan is filed with the papers when the page says so, a photo stays a photo without the hint', async () => {
    const scan = await upload(h, member, 2, 'Scan 1.png', PNG, { 'x-kind': 'paper' });
    assert.equal(scan.status, 200, JSON.stringify(scan.body));
    const f = Out.parse(scan.body).file;
    assert.deepEqual([f.kind, f.mime], ['paper', 'image/png']);
    const got = await call(h, owner, 'GET', `/api/files/${f.id}`);
    assert.equal(got.status, 200, JSON.stringify(got.body));
    assert.equal((got.body as { file: { kind: string } }).file.kind, 'paper');
    const plain = Out.parse((await upload(h, member, 2, 'Photo 1.png', PNG)).body).file;
    assert.equal(plain.kind, 'photo');
    const row = h.app.db.one<{ detail: string }>(
      "SELECT detail FROM audit WHERE space_id=? AND action='file.add' AND target=?",
      space,
      f.name,
    );
    assert.equal((JSON.parse(row?.detail ?? '{}') as { kind?: string }).kind, 'paper', 'the audit line says what it was filed as');
  });
  it('the hint only moves a picture to the papers: other hints and other files are left as they are', async () => {
    const odd = Out.parse((await upload(h, member, 2, 'a.png', PNG, { 'x-kind': 'tape' })).body).file;
    assert.equal(odd.kind, 'photo', 'only "paper" is understood');
    const pdf = Out.parse((await upload(h, member, 2, 'b.pdf', Buffer.from('%PDF-1.4\n/Type /Page\n'), { 'x-kind': 'paper' })).body).file;
    assert.equal(pdf.kind, 'paper');
    const sound = Out.parse((await upload(h, member, 6, 'c.webm', ebml('A_OPUS'), { 'x-kind': 'paper' })).body).file;
    assert.equal(sound.kind, 'tape', 'a recording stays a tape whatever the hint says');
  });
  it('a recording made in the browser is stored as a tape and can be played back', async () => {
    const r = await upload(h, owner, 6, 'Story 1.webm', ebml('A_OPUS'));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const f = Out.parse(r.body).file;
    assert.deepEqual([f.kind, f.mime, f.name], ['tape', 'audio/webm', 'Story 1.weba']);
    const play = await fetch(`${h.base}/api/files/${f.id}/content?inline=1`, { headers: { cookie: owner.cookie } });
    assert.equal(play.status, 200);
    assert.equal(play.headers.get('content-type'), 'audio/webm');
    assert.match(play.headers.get('content-disposition') ?? '', /^inline/);
  });
  it('the role matrix decides, on the server: a Viewer cannot add a headstone photo, a Checker cannot scan or record', async () => {
    const viewer = await person(h, space, 'Viewer');
    const checker = await person(h, space, 'Checker');
    assert.equal((await upload(h, viewer, 3, 'stone.png', PNG)).status, 403, 'Viewer holds tool 3 as view only');
    assert.equal((await upload(h, checker, 3, 'stone.png', PNG)).status, 200, 'Checker holds tool 3 in full');
    assert.ok(
      [403, 404].includes((await upload(h, checker, 2, 'scan.png', PNG, { 'x-kind': 'paper' })).status),
      'scan coach is hidden from a Checker',
    );
    assert.ok(
      [403, 404].includes((await upload(h, checker, 6, 'story.webm', ebml('A_OPUS'))).status),
      'family interview is hidden from a Checker',
    );
    assert.ok([403, 404].includes((await upload(h, viewer, 6, 'story.webm', ebml('A_OPUS'))).status));
  });
  it('the app\u2019s own pages may ask for the camera, microphone and place, and nobody else may', async () => {
    const policy = (await fetch(h.base + '/')).headers.get('permissions-policy') ?? '';
    for (const what of ['camera', 'microphone', 'geolocation']) assert.match(policy, new RegExp(`\\b${what}=\\(self\\)`), what);
  });
});
