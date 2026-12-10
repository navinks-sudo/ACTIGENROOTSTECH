import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { splitLines, replaceLine, pieces, sourceNote, unsureCount } from '../../shared/recordText.ts';
import { csv, docx, gedWithNote, glyph, pdf, plainText, WIDTHS, type RecordDoc } from '../src/recordExport.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const doc: RecordDoc = {
  name: 'Postcard to Mil.png',
  kind: 'Paper',
  added: '2026-12-08T10:00:00.000Z',
  space: 'The Walsh Family',
  pages: [
    { page: 1, text: 'Dear [?Mil?],\n\nThis is another one\n=cmd|"x"!A1 & <b>', state: 'draft' },
    { page: 2, text: 'Hello (to) everybody \\ Ed.', state: 'checked' },
  ],
  source: 'Postcard to Mil.png. A paper added on 8 December 2026 to The Walsh Family (ACTIGEN).',
};

/** Reads a stored (not compressed) zip: the names and bytes of its parts. Enough to prove a Word file is a real zip. */
function unzip(b: Buffer): Map<string, Buffer> {
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, 'has an end record');
  const count = b.readUInt16LE(end + 10);
  let at = b.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    assert.equal(b.readUInt32LE(at), 0x02014b50);
    const size = b.readUInt32LE(at + 24);
    const nameLen = b.readUInt16LE(at + 28);
    const extra = b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
    const local = b.readUInt32LE(at + 42);
    const name = b.subarray(at + 46, at + 46 + nameLen).toString('utf8');
    assert.equal(b.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    out.set(name, b.subarray(start, start + size));
    at += 46 + nameLen + extra;
  }
  return out;
}

describe('record text helpers', () => {
  it('numbers lines from the raw text, hides blank ones, replaces one line without moving the others', () => {
    const t = 'one\n\nthree\nfour';
    assert.deepEqual(
      splitLines(t).map((l) => l.n),
      [1, 3, 4],
    );
    assert.equal(replaceLine(t, 3, 'THREE\nmore'), 'one\n\nTHREE more\nfour');
    assert.equal(replaceLine(t, 9, 'x'), t, 'a line that is not there changes nothing');
  });
  it('cuts marked words out of a line', () => {
    assert.deepEqual(pieces('Dear [?Mil?], hello [?x?]'), [
      { text: 'Dear ', unsure: false },
      { text: 'Mil', unsure: true },
      { text: ', hello ', unsure: false },
      { text: 'x', unsure: true },
    ]);
    assert.equal(unsureCount('a [?b?] c [?d?]'), 2);
  });
  it('writes the source note only from real details', () => {
    const s = sourceNote({ name: 'a.png', kind: 'paper', created: '2026-12-08T10:00:00Z', note: '' }, 'My space');
    assert.equal(s, 'a.png. A paper added on 8 December 2026 to My space (ACTIGEN). The original file is kept unchanged.');
  });
});

describe('record export files', () => {
  it('the spreadsheet quotes cells, guards formulas and starts with a byte order mark', () => {
    const c = csv(doc);
    assert.ok(c.startsWith(`${String.fromCharCode(0xfeff)}Page,Line,Text,State`));
    assert.ok(c.includes(`"'=cmd|""x""!A1 & <b>"`), c);
    assert.ok(c.includes('Source,,'));
    assert.equal(c.split('\r\n').filter((l) => l.startsWith('1,')).length, 3, 'blank lines are left out');
  });
  it('the Word file is a real zip with the words in it, escaped', async () => {
    const parts = unzip(await docx(doc));
    assert.deepEqual([...parts.keys()].sort(), [
      '[Content_Types].xml',
      '_rels/.rels',
      'word/_rels/document.xml.rels',
      'word/document.xml',
      'word/styles.xml',
    ]);
    const body = parts.get('word/document.xml')?.toString('utf8') ?? '';
    assert.ok(body.includes('Dear [?Mil?],'));
    assert.ok(body.includes('&lt;b&gt;') && body.includes('&amp;'), 'special characters are escaped');
    assert.ok(!body.includes('<b>'), 'no raw markup from the words');
    assert.ok(body.includes('Page 2 (checked by a second person)'));
  });
  it('the Word file is the same bytes for the same words', async () => {
    assert.ok((await docx(doc)).equals(await docx(doc)));
  });
  it('the PDF has a valid table of objects, and its text is in it', () => {
    const b = pdf(doc);
    const s = b.toString('latin1');
    assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
    const sx = Number(/startxref\n(\d+)\n%%EOF/.exec(s)?.[1]);
    assert.equal(s.slice(sx, sx + 4), 'xref');
    const entries = s.slice(sx).split('\n').slice(3);
    entries.forEach((line, i) => {
      const m = /^(\d{10}) 00000 n $/.exec(line);
      if (m) assert.ok(s.startsWith(`${i + 1} 0 obj`, Number(m[1])), `object ${i + 1} is where the table says`);
    });
    assert.ok(s.includes('(1. Dear [?Mil?],)'));
    assert.ok(s.includes('Hello \\(to\\) everybody \\\\ Ed.'), 'brackets and backslashes are escaped');
  });
  it('the PDF breaks long text over lines and many lines over pages', () => {
    const long: RecordDoc = {
      ...doc,
      pages: [{ page: 1, text: Array.from({ length: 120 }, (_v, i) => `line ${i} ${'word '.repeat(30)}`).join('\n'), state: 'draft' }],
    };
    const s = pdf(long).toString('latin1');
    assert.ok((s.match(/\/Type \/Page /g) ?? []).length > 3, 'more than one page');
    assert.ok(!/BT[^\n]*\((?:[^)\\]|\\.){400,}\) Tj/.test(s), 'no line is longer than a page is wide');
  });
  it('knows the width of every printable letter, and shows letters it cannot print as a question mark', () => {
    assert.equal(WIDTHS.length, 95);
    assert.deepEqual(glyph('A'), [65, 667]);
    assert.deepEqual(glyph('’'), [0x92, 222]);
    assert.equal(glyph('中')[0], 63);
  });
  it('the preview text matches the plain order of the words', () => {
    const t = plainText(doc);
    assert.ok(t.startsWith('Postcard to Mil.png\nPaper added 8 December 2026 to The Walsh Family'));
    assert.ok(t.includes('1. Dear [?Mil?],\n3. This is another one'));
    assert.ok(t.trimEnd().endsWith(doc.source ?? ''));
  });
  it('a note is added to the tree file header, and nothing when it is not asked for', () => {
    const ged = '0 HEAD\n1 SOUR ACTIGEN\n0 @I1@ INDI\n1 NAME A /B/\n0 TRLR\n';
    assert.equal(gedWithNote(ged, null), ged);
    assert.equal(gedWithNote(ged, 'From a@b').split('\n')[2], '1 NOTE From a@b'.replace('a@b', 'a b'));
  });
});

const Preview = z.object({
  format: z.string(),
  filename: z.string(),
  text: z.string(),
  truncated: z.boolean(),
  pages: z.number(),
  people: z.number().nullable(),
  leftOut: z.number().nullable(),
});
const FileOne = z.object({ file: z.object({ id: z.string() }) });

describe('record export endpoint', () => {
  let h: Harness;
  let space: string;
  let owner: Person;
  let member: Person;
  let viewer: Person;
  let fileId: string;
  let aliveId: string;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    owner = await person(h, space, 'Admin', 'Maeve Walsh');
    member = await person(h, space, 'Operator', 'Tom Walsh');
    viewer = await person(h, space, 'Viewer', 'Aunt Mary');
    fileId = FileOne.parse((await upload(h, owner, 1, 'postcard.png', PNG, { 'x-living': 'no' })).body).file.id;
    aliveId = FileOne.parse((await upload(h, owner, 1, 'party.png', PNG, { 'x-living': 'unsure' })).body).file.id;
    for (const id of [fileId, aliveId]) {
      assert.equal((await call(h, owner, 'PUT', `/api/files/${id}/pages/1`, { text: 'Dear [?Mil?],\n=1+1' })).status, 200);
    }
    // The upload may have set the Admin's own living choice; the Admin opens the first file for everyone.
    h.app.db.run("UPDATE files SET living='no' WHERE id=?", fileId);
    h.app.db.run("UPDATE files SET living='unsure' WHERE id=?", aliveId);
    for (const [name, born, died] of [
      ['Nora Walsh', '1880', '1960'],
      ['Zed Alive', '2001', ''],
    ] as const)
      assert.equal((await call(h, owner, 'POST', '/api/people', { name, born, died })).status, 200);
  });
  after(() => h.close());

  it('an Owner previews and downloads every format', async () => {
    for (const format of ['csv', 'docx', 'pdf', 'ged'] as const) {
      const p = await call(h, owner, 'GET', `/api/files/${fileId}/export/preview?format=${format}&notes=1`);
      assert.equal(p.status, 200, JSON.stringify(p.body));
      const pv = Preview.parse(p.body);
      assert.equal(pv.filename, `postcard.${format}`);
      assert.ok(pv.text.includes(format === 'ged' ? '1 NOTE postcard.png.' : 'Source'), format);
      const res = await fetch(`${h.base}/api/files/${fileId}/export?format=${format}`, { headers: { cookie: owner.cookie } });
      assert.equal(res.status, 200, format);
      assert.match(res.headers.get('content-disposition') ?? '', new RegExp(`filename="postcard\\.${format}"`));
      const bytes = Buffer.from(await res.arrayBuffer());
      assert.ok(bytes.length > 100, format);
      if (format === 'docx') assert.ok(unzip(bytes).has('word/document.xml'));
      if (format === 'pdf') assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
    }
    const row = h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action='export.record'", space);
    assert.equal(row?.n, 4, 'every download is in the audit trail');
  });
  it('the note is left out when it is not asked for', async () => {
    const pv = Preview.parse((await call(h, owner, 'GET', `/api/files/${fileId}/export/preview?format=csv&notes=0`)).body);
    assert.ok(!pv.text.includes('Source,'));
    assert.ok(pv.text.includes("'=1+1"), 'a formula in the words is made safe');
  });
  it('the tree file never holds a person who might be alive, and says how many were left out', async () => {
    const pv = Preview.parse((await call(h, owner, 'GET', `/api/files/${fileId}/export/preview?format=ged&living=1`)).body);
    assert.ok(pv.text.includes('Nora'));
    assert.ok(!pv.text.includes('Zed'), 'living=1 does not put a living person in the tree file');
    assert.ok((pv.leftOut ?? 0) >= 1 && (pv.people ?? 0) >= 1);
  });
  it('a file that might show someone alive is refused to an Owner until they say so, and always to a Member', async () => {
    const r = await call(h, owner, 'GET', `/api/files/${aliveId}/export/preview?format=pdf`);
    assert.equal(r.status, 403);
    assert.equal((r.body as { code?: string }).code, 'living');
    assert.equal((await call(h, owner, 'GET', `/api/files/${aliveId}/export/preview?format=pdf&living=1`)).status, 200);
    assert.equal(
      (await call(h, member, 'GET', `/api/files/${aliveId}/export/preview?format=pdf&living=1`)).status,
      404,
      'hidden from a Member',
    );
  });
  it('a Viewer is refused; a Member may preview but the file waits for the Owner to approve it', async () => {
    assert.equal((await call(h, viewer, 'GET', `/api/files/${fileId}/export/preview?format=csv`)).status, 403);
    assert.equal((await call(h, viewer, 'GET', `/api/files/${fileId}/export?format=csv`)).status, 403);
    assert.equal((await call(h, member, 'GET', `/api/files/${fileId}/export/preview?format=csv`)).status, 200);
    const ask = await call(h, member, 'GET', `/api/files/${fileId}/export?format=csv`);
    assert.equal(ask.status, 202, 'the request goes to the Owner, nothing is sent');
  });
  it('the export gate shuts a Member out, but not the Owner', async () => {
    h.app.db.run("INSERT INTO space_settings(space_id,key,value) VALUES(?, 'export.gate', 'admin_only')", space);
    assert.equal((await call(h, member, 'GET', `/api/files/${fileId}/export?format=docx`)).status, 403);
    const ok = await fetch(`${h.base}/api/files/${fileId}/export?format=docx`, { headers: { cookie: owner.cookie } });
    assert.equal(ok.status, 200);
    h.app.db.run("DELETE FROM space_settings WHERE space_id=? AND key='export.gate'", space);
  });
  it('another space cannot reach the file, and a bad format is refused', async () => {
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/files/${fileId}/export/preview?format=csv`)).status, 404);
    assert.equal((await call(h, owner, 'GET', `/api/files/${fileId}/export?format=exe`)).status, 400);
  });
});
