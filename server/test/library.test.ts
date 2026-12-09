import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, pngOf, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string(), name: z.string(), ext: z.string(), size: z.number() }) });
describe('uploads and downloads', () => {
  let h: Harness;
  let space: string;
  let op: Person;
  before(async () => {
    h = await start({ ACTIGEN_SPACE_FILES: '3' });
    space = newSpace(h);
    op = await person(h, space, 'Operator');
  });
  after(() => h.close());

  it('stores a real picture and names it by what it is', async () => {
    const r = await upload(h, op, 1, 'wedding.jpeg', PNG);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(FileId.parse(r.body).file.name, 'wedding.png');
  });
  it('finding 7: scripts, programs and web pages are refused, and a program wearing a picture name is still refused', async () => {
    for (const [name, bytes] of [
      ['open-me.bat', Buffer.from('@echo off\r\ndel *.*')],
      ['page.html', Buffer.from('hello\n<script>alert(1)</script>')],
      ['page2.html', Buffer.from('<!doctype html><html><script>x</script>')],
      ['run.exe', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)])],
      ['x.sh', Buffer.from('#!/bin/sh\nrm -rf /')],
    ] as const) {
      const r = await upload(h, op, 1, name, bytes);
      assert.equal(r.status, 415, `${name} should be refused`);
    }
  });
  it('finding 7: right-to-left and control characters are removed from names, and the extension is forced', async () => {
    assert.equal((await upload(h, op, 1, 'photo.hta', PNG)).status, 415, 'a picture wearing a program name is refused');
    const r = await upload(h, op, 1, 'photo‮gpj.jpeg', PNG);
    assert.equal(r.status, 200);
    const f = FileId.parse(r.body).file;
    assert.ok(!/[\u202a-\u202e\u2066-\u2069]/.test(f.name), f.name);
    assert.ok(f.name.endsWith('.png'));
  });
  it('finding 2: ten uploads at once cannot go past the file limit', async () => {
    const sp = newSpace(h);
    const p = await person(h, sp, 'Operator');
    h.app.db.run("INSERT INTO space_settings(space_id,key,value) VALUES(?, 'limit.space_files', '3')", sp);
    const out = await Promise.all(Array.from({ length: 20 }, (_v, i) => upload(h, p, 1, `a${i}.png`, pngOf(i))));
    assert.equal(out.filter((x) => x.status === 200).length, 3);
    assert.equal(out.filter((x) => x.status === 413).length, 17);
    const used = h.app.db.one<{ used_files: number; reserved_files: number }>(
      'SELECT used_files,reserved_files FROM space_usage WHERE space_id=?',
      sp,
    );
    assert.equal(used?.used_files, 3);
    assert.equal(used?.reserved_files, 0);
  });
  it('finding 2: a size limit holds too, and a failed upload gives its room back', async () => {
    const sp = newSpace(h);
    const p = await person(h, sp, 'Operator');
    h.app.db.run("INSERT INTO space_settings(space_id,key,value) VALUES(?, 'limit.space_bytes', ?)", sp, String(PNG.length * 2 + 10));
    assert.equal((await upload(h, p, 1, 'a.png', PNG)).status, 200);
    assert.equal((await upload(h, p, 1, 'b.exe', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(8)]))).status, 415);
    assert.equal((await upload(h, p, 1, 'c.png', PNG)).status, 200, 'the refused upload did not keep its room');
    assert.equal((await upload(h, p, 1, 'd.png', PNG)).status, 413);
  });
  it('finding 4: aborted downloads do not leave files open', async () => {
    const sp = newSpace(h);
    const p = await person(h, sp, 'Admin');
    const up = await upload(h, p, 1, 'big.png', pngOf(3_000_000));
    const id = FileId.parse(up.body).file.id;
    for (let i = 0; i < 20; i++) {
      const ctl = new AbortController();
      const res = await fetch(`${h.base}/api/files/${id}/content`, { headers: { cookie: p.cookie }, signal: ctl.signal });
      const reader = res.body?.getReader();
      await reader?.read();
      ctl.abort();
    }
    // The file can still be deleted afterwards (on Windows an open handle would block this).
    const del = await call(h, p, 'DELETE', `/api/files/${id}`);
    assert.equal(del.status, 200);
  });
  it('finding 5: a file missing from the disk answers 404 and the server keeps running', async () => {
    const sp = newSpace(h);
    const p = await person(h, sp, 'Admin');
    const up = await upload(h, p, 1, 'gone.png', PNG);
    const id = FileId.parse(up.body).file.id;
    rmSync(join(h.dir, 'files', sp, id));
    const r = await fetch(`${h.base}/api/files/${id}/content`, { headers: { cookie: p.cookie } });
    assert.equal(r.status, 404);
    assert.equal((await call(h, p, 'GET', '/api/files')).status, 200);
  });
  it('serves downloads with safe headers', async () => {
    const sp = newSpace(h);
    const p = await person(h, sp, 'Admin');
    const id = FileId.parse((await upload(h, p, 1, 'a.png', PNG)).body).file.id;
    const r = await fetch(`${h.base}/api/files/${id}/content?inline=0`, { headers: { cookie: p.cookie } });
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.match(r.headers.get('content-disposition') ?? '', /^attachment/);
    assert.match(r.headers.get('content-security-policy') ?? '', /sandbox/);
  });
  it('another space cannot read a file even with its id', async () => {
    const a = newSpace(h);
    const b = newSpace(h);
    const pa = await person(h, a, 'Admin');
    const pb = await person(h, b, 'Admin');
    const id = FileId.parse((await upload(h, pa, 1, 'secret.png', PNG)).body).file.id;
    assert.equal((await fetch(`${h.base}/api/files/${id}/content`, { headers: { cookie: pb.cookie } })).status, 404);
    assert.equal((await call(h, pb, 'GET', `/api/files/${id}`)).status, 404);
    assert.equal((await call(h, pb, 'DELETE', `/api/files/${id}`)).status, 404);
  });
  it('files that might show a living person stay hidden from a viewer until the Admin opens them', async () => {
    const sp = newSpace(h, 'individual');
    const admin = await person(h, sp, 'Admin');
    const viewer = await person(h, sp, 'Viewer');
    const id = FileId.parse((await upload(h, admin, 1, 'cousin.png', PNG, { 'x-living': 'yes' })).body).file.id;
    assert.equal(z.object({ total: z.number() }).parse((await call(h, viewer, 'GET', '/api/files')).body).total, 0);
    assert.equal((await call(h, admin, 'POST', `/api/files/${id}/living`, { living: 'opened' })).status, 200);
    assert.equal(z.object({ total: z.number() }).parse((await call(h, viewer, 'GET', '/api/files')).body).total, 1);
  });
});
