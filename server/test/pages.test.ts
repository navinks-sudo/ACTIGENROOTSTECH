import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { deflateSync } from 'node:zlib';
import { z } from 'zod';
import { library } from '../../shared/contract/library.ts';
import { studio } from '../../shared/contract/studio.ts';
import { newId, now } from '../src/db.ts';
import { filePath } from '../src/files.ts';
import { pdfPageTexts } from '../src/pdfText.ts';
import { BACKOFF_MS, LEASE_MS, tick, type DocPageRow } from '../src/pipeline.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string() }) });

/** A small PDF with a text layer: one plain page, one packed (Flate) page, and one with no text. Plus any number of extra plain pages. */
function pdf(extra: string[] = []): Buffer {
  const pages = ['BT /F1 12 Tf 72 700 Td (Hello Galway) Tj ET', '', ...extra];
  const packed = deflateSync(Buffer.from('BT 72 700 Td [(Mary) -300 (Walsh)] TJ ET', 'latin1'));
  let body = '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n';
  const kids: string[] = [];
  let n = 3;
  const objs: string[] = [];
  const add = (content: Buffer | string, filter: boolean): void => {
    kids.push(`${n} 0 R`);
    const c = typeof content === 'string' ? Buffer.from(content, 'latin1') : content;
    objs.push(`${n} 0 obj << /Type /Page /Parent 2 0 R /Contents ${n + 1} 0 R >> endobj\n`);
    objs.push(
      `${n + 1} 0 obj << /Length ${c.length}${filter ? ' /Filter /FlateDecode' : ''} >> stream\n${c.toString('latin1')}\nendstream endobj\n`,
    );
    n += 2;
  };
  add(pages[0] ?? '', false);
  add(packed, true);
  for (const p of pages.slice(1)) add(p, false);
  body += `2 0 obj << /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >> endobj\n${objs.join('')}trailer << /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

describe('Page runs: page states, the worker, retry, cancel, review', () => {
  let h: Harness;
  let T = Date.parse('2026-12-01T09:00:00Z');
  let engineCalls = 0;
  let space: string;
  let other: string;
  let admin: Person;
  let operator: Person;
  let checker: Person;
  let viewer: Person;
  let stranger: Person;
  let project: string;
  const rows = (job: string): DocPageRow[] =>
    h.app.db.all<DocPageRow>('SELECT * FROM doc_pages WHERE job_id=? ORDER BY file_id, page', job);
  const drain = async (fault?: (r: DocPageRow) => Error | null): Promise<void> => {
    while ((await tick(h.app, { fault })) > 0);
  };
  const add = async (name: string, bytes: Buffer, by: Person = admin): Promise<string> =>
    FileId.parse((await upload(h, by, 1, name, bytes, { 'x-collection': project, 'x-living': 'no' })).body).file.id;
  const run = async (
    fileIds: string[],
    by: Person = admin,
    headers: Record<string, string> = {},
  ): Promise<{ id: string; reused: boolean }> => {
    const r = await call(h, by, 'POST', '/api/studio/runs', { fileIds }, headers);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const o = studio.startRun.out.parse(r.body);
    return { id: o.batch.id, reused: o.reused };
  };
  const batch = async (id: string, by: Person = admin): Promise<z.infer<typeof studio.batch.out>> =>
    studio.batch.out.parse((await call(h, by, 'GET', `/api/studio/batches/${id}`)).body);

  before(async () => {
    h = await start(
      {},
      {
        clock: () => T,
        engine: {
          name: 'spy',
          connected: true,
          run: () => {
            engineCalls++;
            return Promise.resolve([]);
          },
        },
      },
    );
    space = newSpace(h);
    other = newSpace(h);
    admin = await person(h, space, 'Admin', 'Helen');
    operator = await person(h, space, 'Operator', 'Marcus');
    checker = await person(h, space, 'Checker', 'Priya');
    viewer = await person(h, space, 'Viewer', 'Tom');
    stranger = await person(h, other, 'Admin', 'Olga');
    project = newId();
    h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', project, space, 'Parish registers', now());
  });
  after(() => h.close());

  it('reads a PDF text layer page by page with no model call; a page without text waits for a person', async () => {
    const texts = pdfPageTexts(pdf());
    assert.deepEqual(texts, ['Hello Galway', 'Mary Walsh', '']);
    const f = await add('register.pdf', pdf());
    const { id } = await run([f]);
    assert.ok(rows(id).every((r) => r.state === 'uploaded'));
    await drain();
    const [p1, p2, p3] = rows(id);
    assert.equal(p1?.state, 'needs_review');
    assert.equal(p1?.source, 'file_text');
    assert.equal(p2?.source, 'file_text');
    assert.equal(p3?.state, 'needs_review');
    assert.equal(p3?.source, null);
    assert.match(p3?.reason ?? '', /Not connected/);
    assert.equal(engineCalls, 0, 'no model was called');
    const t = h.app.db
      .all<{ page: number; text: string; state: string }>('SELECT page,text,state FROM transcripts WHERE file_id=? ORDER BY page', f)
      .map((x) => ({ ...x }));
    assert.deepEqual(t, [
      { page: 1, text: 'Hello Galway', state: 'draft' },
      { page: 2, text: 'Mary Walsh', state: 'draft' },
    ]);
    // the restorer is down: every page used the original and says so; quality was not measured
    assert.ok(rows(id).every((r) => r.not_cleaned === 1 && r.measured === 'not_measured'));
    const b = await batch(id);
    assert.equal(b.batch.status, 'done');
    assert.equal(b.pages.length, 3);
    assert.equal(b.may.run, true);
    const file = library.file.out.parse((await call(h, admin, 'GET', `/api/files/${f}`)).body);
    assert.deepEqual(
      file.steps.map((s) => [s.page, s.state, s.notCleaned]),
      [
        [1, 'needs_review', true],
        [2, 'needs_review', true],
        [3, 'needs_review', true],
      ],
    );
  });

  it('the Studio overview counts pages in each state from the newest run, only in the person’s own workspace', async () => {
    const o = studio.overview.out.parse((await call(h, admin, 'GET', '/api/studio/overview')).body);
    assert.equal(o.pageStates.needs_review, 3);
    const elsewhere = studio.overview.out.parse((await call(h, stranger, 'GET', '/api/studio/overview')).body);
    assert.deepEqual(elsewhere.pageStates, {});
  });

  it('marks a blank page blank only where the records say so, and invents no text', async () => {
    const typedBlank = await add('blank.png', PNG);
    const nothing = await add('photo.png', PNG);
    assert.equal((await call(h, admin, 'PUT', `/api/files/${typedBlank}/pages/1`, { text: '  ' })).status, 200);
    const { id } = await run([typedBlank, nothing]);
    await drain();
    const blank = rows(id).find((r) => r.file_id === typedBlank);
    const none = rows(id).find((r) => r.file_id === nothing);
    assert.equal(blank?.state, 'ready');
    assert.equal(blank?.blank, 1);
    assert.equal(none?.state, 'needs_review');
    assert.equal(none?.blank, 0);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM transcripts WHERE file_id=?', nothing), undefined, 'no text was made up');
    // a blank page is approved without text
    const ok = await call(h, checker, 'POST', `/api/studio/files/${typedBlank}/pages/1/approve`, {});
    assert.equal(ok.status, 200);
    assert.equal(studio.approvePage.out.parse(ok.body).page?.state, 'approved');
    // a page with nothing read cannot be approved before someone types it
    assert.equal((await call(h, checker, 'POST', `/api/studio/files/${nothing}/pages/1/approve`, {})).status, 409);
    // the queue lists it so a person can type it
    const q = z
      .object({ items: z.array(z.object({ kind: z.string(), id: z.string(), title: z.string() })) })
      .parse((await call(h, admin, 'GET', '/api/admin/approvals')).body);
    assert.ok(q.items.some((i) => i.id === `${nothing}#1` && /nothing read yet/.test(i.title)));
  });

  it('checking rejects a file that is not what it says or has changed on disk', async () => {
    const changed = await add('changed.png', PNG);
    const fake = await add('fake.png', PNG);
    writeFileSync(filePath(h.app, space, changed), Buffer.concat([PNG, Buffer.from('more')]));
    writeFileSync(filePath(h.app, space, fake), Buffer.alloc(PNG.length));
    const { id } = await run([changed, fake]);
    await drain();
    for (const r of rows(id)) {
      assert.equal(r.state, 'rejected');
      assert.match(r.reason, /not opened/);
    }
  });

  it('a temporary problem waits 10 s, 1 min, 5 min, then fails; Retry starts again at that step', async () => {
    const f = await add('slow.png', PNG);
    const { id } = await run([f]);
    const fault = (r: DocPageRow): Error | null => (r.state === 'reading' ? new Error('disk away') : null);
    await drain(fault);
    let r = rows(id)[0];
    assert.equal(r?.state, 'reading');
    assert.equal(r?.attempts, 1);
    assert.equal(r?.run_after, T + BACKOFF_MS[0]);
    assert.equal(await tick(h.app, { fault }), 0, 'nothing is due before the wait is over');
    T += BACKOFF_MS[0];
    await drain(fault);
    r = rows(id)[0];
    assert.equal(r?.attempts, 2);
    assert.equal(r?.run_after, T + BACKOFF_MS[1]);
    T += BACKOFF_MS[1];
    await drain(fault);
    assert.equal(rows(id)[0]?.run_after, T + BACKOFF_MS[2]);
    assert.match(rows(id)[0]?.reason ?? '', /5 minutes/);
    T += BACKOFF_MS[2];
    await drain(fault);
    r = rows(id)[0];
    assert.equal(r?.state, 'failed');
    assert.equal(r?.failed_step, 'reading');
    assert.equal((await batch(id)).batch.status, 'done');
    const again = await call(h, operator, 'POST', `/api/studio/batches/${id}/retry`, { pageIds: [r?.id] });
    assert.equal(studio.retryPages.out.parse(again.body).changed, 1);
    assert.equal(rows(id)[0]?.state, 'reading');
    assert.equal(rows(id)[0]?.attempts, 0);
    await drain();
    assert.equal(rows(id)[0]?.state, 'needs_review');
  });

  it('one page of 200 fails: the others finish, and that page can be retried', async () => {
    const many = Array.from({ length: 197 }, (_x, i) => `BT (Entry ${i + 4}) Tj ET`);
    const f = await add('book.pdf', pdf(many));
    const { id } = await run([f]);
    assert.equal(rows(id).length, 200);
    const fault = (r: DocPageRow): Error | null => (r.page === 57 && r.state === 'reading' ? new Error('stuck') : null);
    for (const wait of [0, ...BACKOFF_MS]) {
      T += wait;
      await drain(fault);
    }
    const all = rows(id);
    assert.equal(all.filter((r) => r.state === 'failed').length, 1);
    assert.equal(all.find((r) => r.state === 'failed')?.page, 57);
    assert.equal(all.filter((r) => r.state === 'needs_review').length, 199);
    const failed = all.find((r) => r.page === 57);
    await call(h, admin, 'POST', `/api/studio/batches/${id}/retry`, { pageIds: [failed?.id] });
    await drain();
    assert.equal(rows(id).find((r) => r.page === 57)?.state, 'needs_review');
    assert.equal(h.app.db.one<{ text: string }>('SELECT text FROM transcripts WHERE file_id=? AND page=57', f)?.text, 'Entry 57');
  });

  it('a page held by a worker that stopped is taken over once its 90 s lease runs out', async () => {
    const f = await add('lease.txt', Buffer.from('Baptised at Galway, 1901'));
    const g = await add('lease2.txt', Buffer.from('Married at Cork'));
    const { id } = await run([f, g]);
    const held = rows(id).find((r) => r.file_id === f);
    h.app.db.run(
      "UPDATE doc_pages SET state='checking', lease_until=?, lease_owner='dead-worker' WHERE id=?",
      T + LEASE_MS,
      held?.id ?? '',
    );
    await drain();
    assert.equal(rows(id).find((r) => r.file_id === f)?.state, 'checking', 'still held');
    assert.equal(rows(id).find((r) => r.file_id === g)?.state, 'needs_review');
    assert.equal((await batch(id)).batch.status, 'running');
    T += LEASE_MS;
    await drain();
    const r = rows(id).find((x) => x.file_id === f);
    assert.equal(r?.state, 'needs_review');
    assert.equal(r?.lease_owner, null);
    assert.equal((await batch(id)).batch.status, 'done');
  });

  it('cancel stops a page or every page, and the worker leaves cancelled pages alone', async () => {
    const f = await add('cancel.pdf', pdf());
    const { id } = await run([f]);
    const [first] = rows(id);
    const one = await call(h, admin, 'POST', `/api/studio/batches/${id}/cancel`, { pageIds: [first?.id] });
    assert.equal(studio.cancelPages.out.parse(one.body).changed, 1);
    await tick(h.app, { limit: 1 });
    const all = await call(h, admin, 'POST', `/api/studio/batches/${id}/cancel`, {});
    assert.equal(studio.cancelPages.out.parse(all.body).changed, 2);
    await drain();
    assert.ok(rows(id).every((r) => r.state === 'cancelled'));
    assert.match(rows(id)[0]?.reason ?? '', /Cancelled by Helen/);
    assert.equal((await batch(id)).batch.status, 'done');
    assert.equal(studio.cancelPages.out.parse((await call(h, admin, 'POST', `/api/studio/batches/${id}/cancel`, {})).body).changed, 0);
  });

  it('the same run asked twice with one Idempotency-Key gives one batch; the same upload twice gives one file', async () => {
    const f = await add('twice.txt', Buffer.from('Once only'));
    const key = { 'idempotency-key': `run-${newId()}` };
    const a = await run([f], admin, key);
    const b = await run([f], admin, key);
    assert.equal(a.id, b.id);
    assert.equal(b.reused, true);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM doc_pages WHERE file_id=?', f)?.n, 1);
    const g = await add('other.txt', Buffer.from('Other'));
    assert.equal((await call(h, admin, 'POST', '/api/studio/runs', { fileIds: [g] }, key)).status, 409, 'a key used for another request');
    const upKey = { 'x-collection': project, 'x-living': 'no', 'idempotency-key': `up-${newId()}` };
    const u1 = FileId.parse((await upload(h, admin, 1, 'scan.png', PNG, upKey)).body).file.id;
    const u2 = FileId.parse((await upload(h, admin, 1, 'scan.png', PNG, upKey)).body).file.id;
    assert.equal(u1, u2);
    assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM files WHERE name='scan.png'")?.n, 1);
  });

  it('review: approve, send back with a note, export; and a new run with changed settings keeps the old results', async () => {
    const f = await add('review.txt', Buffer.from('John Walsh, farmer'));
    const { id } = await run([f], operator);
    await drain();
    assert.equal((await call(h, checker, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: '' })).status, 400);
    const back = await call(h, checker, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: 'The surname is Welsh' });
    assert.equal(back.status, 200, JSON.stringify(back.body));
    const sent = studio.sendBack.out.parse(back.body).page;
    assert.equal(sent.state, 'needs_review');
    assert.match(sent.reason, /Sent back by Priya: The surname is Welsh/);
    assert.equal(
      h.app.db.one<{ assignee: string }>("SELECT assignee FROM review_assignments WHERE kind='page' AND item_id=?", `${f}#1`)?.assignee,
      operator.id,
      'goes back to the person before',
    );
    assert.ok(h.app.db.one("SELECT 1 AS x FROM notices WHERE user_id=? AND title LIKE '%sent back%'", operator.id));
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='page.sent_back' AND target=?", `${f}#1`));
    // the operator corrects the text; now they typed it, so a second person approves
    assert.equal((await call(h, operator, 'PUT', `/api/files/${f}/pages/1`, { text: 'John Welsh, farmer' })).status, 200);
    assert.equal((await call(h, operator, 'POST', `/api/studio/files/${f}/pages/1/approve`, {})).status, 403);
    assert.equal((await call(h, viewer, 'POST', `/api/studio/files/${f}/pages/1/approve`, {})).status, 403);
    const ok = await call(h, checker, 'POST', `/api/studio/files/${f}/pages/1/approve`, {});
    assert.equal(studio.approvePage.out.parse(ok.body).page?.state, 'approved');
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='page.approved' AND target=?", `${f}#1`));
    assert.equal(h.app.db.one<{ state: string }>('SELECT state FROM transcripts WHERE file_id=?', f)?.state, 'checked');
    assert.equal((await call(h, checker, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: 'late' })).status, 409);
    // export marks approved pages exported
    const ex = await fetch(`${h.base}/api/files/${f}/export?format=csv`, { headers: { cookie: admin.cookie, 'x-csrf-token': admin.csrf } });
    assert.equal(ex.status, 200);
    await ex.arrayBuffer();
    assert.equal(rows(id)[0]?.state, 'exported');
    // the project's settings change and it is run again: a new batch, and the old one keeps its results
    h.app.db.run(
      'INSERT INTO project_settings(collection_id,version,space_id,body,by,at) VALUES(?,1,?,?,?,?)',
      project,
      space,
      JSON.stringify({ tags: [{ name: 'Parish', type: 'text', required: true }] }),
      admin.id,
      now(),
    );
    const second = await run([f], operator);
    assert.notEqual(second.id, id);
    await drain();
    assert.equal(rows(id)[0]?.state, 'exported');
    const now2 = rows(second.id)[0];
    assert.equal(now2?.settings_version, '1');
    assert.equal(rows(id)[0]?.settings_version, 'none');
    assert.equal(now2?.state, 'needs_review');
    assert.deepEqual(JSON.parse(now2?.rule_failures ?? '[]'), ['Parish: missing']);
    assert.equal(h.app.db.one<{ text: string }>('SELECT text FROM transcripts WHERE file_id=?', f)?.text, 'John Welsh, farmer');
    h.app.db.run('DELETE FROM project_settings WHERE collection_id=?', project);
  });

  it('a page checked by a person goes straight to ready', async () => {
    const f = await add('checked.png', PNG);
    await call(h, operator, 'PUT', `/api/files/${f}/pages/1`, { text: 'Typed by Marcus' });
    await call(h, checker, 'POST', `/api/files/${f}/pages/1/check`, {});
    const { id } = await run([f]);
    await drain();
    assert.equal(rows(id)[0]?.state, 'ready');
    assert.equal(rows(id)[0]?.source, 'person');
  });

  it('another space cannot see, stop, retry or decide anything of these runs', async () => {
    const f = await add('private.txt', Buffer.from('Private words'));
    const { id } = await run([f]);
    await drain();
    const page = rows(id)[0]?.id;
    assert.equal((await call(h, stranger, 'GET', `/api/studio/batches/${id}`)).status, 404);
    assert.equal((await call(h, stranger, 'POST', `/api/studio/batches/${id}/cancel`, {})).status, 404);
    assert.equal((await call(h, stranger, 'POST', `/api/studio/batches/${id}/retry`, { pageIds: [page] })).status, 404);
    assert.equal((await call(h, stranger, 'POST', `/api/studio/files/${f}/pages/1/approve`, {})).status, 404);
    assert.equal((await call(h, stranger, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: 'no' })).status, 404);
    assert.equal((await call(h, stranger, 'POST', '/api/studio/runs', { fileIds: [f] })).status, 404);
    assert.equal(rows(id)[0]?.state, 'needs_review');
  });

  it('roles: an Admin or Operator starts runs; a Checker or Viewer cannot; a Viewer cannot send back', async () => {
    const f = await add('roles.txt', Buffer.from('Role words'));
    assert.equal((await call(h, operator, 'POST', '/api/studio/runs', { fileIds: [f] })).status, 200);
    assert.equal((await call(h, checker, 'POST', '/api/studio/runs', { fileIds: [f] })).status, 403);
    assert.equal((await call(h, viewer, 'POST', '/api/studio/runs', { fileIds: [f] })).status, 403);
    await drain();
    assert.equal((await call(h, viewer, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: 'no' })).status, 403);
    assert.equal((await call(h, checker, 'POST', `/api/studio/files/${f}/pages/1/send-back`, { note: 'Please look again' })).status, 200);
    const job = h.app.db.one<{ job_id: string }>('SELECT job_id FROM doc_pages WHERE file_id=?', f)?.job_id ?? '';
    assert.equal(studio.batch.out.parse((await call(h, checker, 'GET', `/api/studio/batches/${job}`)).body).may.run, false);
  });
});
