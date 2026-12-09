import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { crc32 } from 'node:zlib';
import { z } from 'zod';
import { call, newSpace, person, PNG, pngOf, start, upload, type Harness, type Person } from './harness.ts';

/** Reads a zip back with its own small parser, checking every size and checksum. */
function readZip(buf: Buffer): Map<string, Buffer> {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, 'end record');
  const n = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let i = 0; i < n; i++) {
    assert.equal(buf.readUInt32LE(at), 0x02014b50);
    const crc = buf.readUInt32LE(at + 16);
    const size = buf.readUInt32LE(at + 24);
    const nl = buf.readUInt16LE(at + 28);
    const off = buf.readUInt32LE(at + 42);
    const name = buf.subarray(at + 46, at + 46 + nl).toString('utf8');
    assert.equal(buf.readUInt32LE(off), 0x04034b50);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const data = buf.subarray(start, start + size);
    assert.equal(crc32(data) >>> 0, crc >>> 0, `checksum of ${name}`);
    out.set(name, Buffer.from(data));
    at += 46 + nl;
  }
  return out;
}

describe('space page, change history, export everything', () => {
  let h: Harness;
  let admin: Person;
  let space: string;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());
  it('the space page counts what is there, and the history shows record changes but not sign-ins', async () => {
    await call(h, admin, 'POST', '/api/people', { name: 'Ann Walsh', born: '1800', died: '1860' });
    await upload(h, admin, 1, 'a.png', PNG);
    const s = z
      .object({
        name: z.string(),
        counts: z.object({ files: z.number(), people: z.number() }),
        members: z.array(z.unknown()),
        usage: z.object({ usedFiles: z.number() }),
      })
      .parse((await call(h, admin, 'GET', '/api/space')).body);
    assert.deepEqual([s.counts.files, s.counts.people, s.usage.usedFiles, s.members.length], [1, 1, 1, 1]);
    const hist = z.object({ rows: z.array(z.object({ what: z.string() })) }).parse((await call(h, admin, 'GET', '/api/history')).body);
    assert.ok(hist.rows.some((r) => r.what === 'person.added'));
    assert.ok(hist.rows.every((r) => !r.what.startsWith('login') && !r.what.startsWith('support') && !r.what.startsWith('denied')));
  });
  it('the zip is a real zip: every file, every page, the tree file, the list; and living people stay out by default', async () => {
    const f = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, admin, 1, 'big.png', pngOf(300_000), { 'x-living': 'no' })).body);
    const unsure = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, admin, 1, 'maybe.png', pngOf(10), { 'x-living': 'unsure' })).body);
    await call(h, admin, 'PUT', `/api/files/${f.file.id}/pages/1`, { text: 'Typed words' });
    await call(h, admin, 'POST', '/api/people', { name: 'Alive Person', born: '1990' });
    const prev = z.object({ files: z.number(), leftOut: z.number() }).parse((await call(h, admin, 'GET', '/api/export/preview')).body);
    assert.equal(prev.leftOut, 2, 'a.png and maybe.png might show someone alive');
    const res = await fetch(`${h.base}/api/export/all`, { headers: { cookie: admin.cookie } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/zip');
    const zip = readZip(Buffer.from(await res.arrayBuffer()));
    const names = [...zip.keys()];
    assert.ok(names.includes('README.txt') && names.includes('manifest.json') && names.includes('tree.ged'));
    assert.ok(
      names.some((n) => n.startsWith('files/big')),
      names.join(),
    );
    assert.ok(!names.some((n) => n.startsWith('files/maybe')), 'the file that might show someone alive is left out');
    assert.ok(!zip.get('tree.ged')?.toString().includes('Alive'));
    assert.ok([...zip.entries()].some(([n, d]) => n.startsWith('pages/') && d.toString().includes('Typed words')));
    const big = [...zip.entries()].find(([n]) => n.startsWith('files/big'));
    assert.equal(big?.[1].length, PNG.length + 300_000);
    const withAll = readZip(
      Buffer.from(await (await fetch(`${h.base}/api/export/all?living=1`, { headers: { cookie: admin.cookie } })).arrayBuffer()),
    );
    assert.ok([...withAll.keys()].some((n) => n.startsWith('files/maybe')));
    void unsure;
    const op = await person(h, space, 'Operator');
    assert.notEqual((await call(h, op, 'GET', '/api/export/all?living=1')).status, 200);
  });
});
