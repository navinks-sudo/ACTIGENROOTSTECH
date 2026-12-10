import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { studio2 } from '../../shared/contract/studio2.ts';
import { sha256 } from '../src/crypto.ts';
import { newId, now } from '../src/db.ts';
import { csvTable } from '../src/studioExport.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string() }) });
const bytes = async (h: Harness, p: Person, path: string): Promise<{ status: number; body: Buffer; type: string }> => {
  const res = await fetch(h.base + path, { headers: { cookie: p.cookie, 'x-csrf-token': p.csrf } });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') ?? '' };
};

describe('Studio, second pass: review assignments, workflows, project exports, credits by kind, guest passes', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let operator: Person;
  let checker: Person;
  let viewer: Person;
  let project: string;
  let fileA: string;
  let fileB: string;
  let result: string;
  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin', 'Helen');
    operator = await person(h, space, 'Operator', 'Marcus');
    checker = await person(h, space, 'Checker', 'Priya');
    viewer = await person(h, space, 'Viewer', 'Tom');
    project = newId();
    h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', project, space, '=Parish registers', now());
    fileA = FileId.parse((await upload(h, admin, 1, 'register-a.png', PNG, { 'x-collection': project, 'x-living': 'no' })).body).file.id;
    fileB = FileId.parse((await upload(h, admin, 1, 'register-b.png', PNG, { 'x-collection': project, 'x-living': 'unsure' })).body).file
      .id;
    const page = h.app.db.raw.prepare('INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)');
    page.run(fileA, 1, space, 'Mary Walsh born at Galway\n=SUM(1+1) was typed here', 'draft', admin.id, now());
    page.run(fileA, 2, space, 'Second page words', 'checked', admin.id, now());
    page.run(fileB, 1, space, 'Words on the file that might show someone alive', 'draft', admin.id, now());
    result = newId();
    h.app.db.run(
      'INSERT INTO results(id,space_id,feature_no,file_id,page,body,source,state,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
      result,
      space,
      37,
      fileA,
      1,
      '{}',
      'person',
      'draft',
      admin.id,
      now(),
    );
    // a person linked to the file by a dated event, and one who might be alive
    const walsh = newId();
    const living = newId();
    const addPerson = h.app.db.raw.prepare('INSERT INTO people(id,space_id,name,born,died,deceased,created) VALUES(?,?,?,?,?,?,?)');
    addPerson.run(walsh, space, 'Mary Walsh', '1880', '1951', 1, now());
    addPerson.run(living, space, 'Ann Reilly', '1990', '', 0, now());
    const addEvent = h.app.db.raw.prepare('INSERT INTO events(id,space_id,person_id,year,title,place,file_id) VALUES(?,?,?,?,?,?,?)');
    addEvent.run(newId(), space, walsh, 1901, 'Baptised', 'Galway', fileA);
    addEvent.run(newId(), space, living, 1999, 'Married', 'Cork', fileA);
  });
  after(() => h.close());

  describe('review queue: assigning', () => {
    it('lists who can be given work: people who can open the queue, never a Viewer', async () => {
      const r = studio2.assignments.out.parse((await call(h, admin, 'GET', '/api/studio/review/assignments')).body);
      assert.deepEqual(r.people.map((p) => p.name).sort(), ['Helen', 'Marcus', 'Priya']);
      assert.equal(r.may.anyone, true);
      assert.equal(r.assignments.length, 0);
    });

    it('gives pages and results to a person, tells them, audits it, and does nothing twice', async () => {
      const items = [
        { kind: 'page', id: `${fileA}#1` },
        { kind: 'result', id: result },
      ];
      const r = await call(h, admin, 'POST', '/api/studio/review/assign', { items, assignee: checker.id });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.deepEqual(r.body, { changed: 2, unchanged: 0 });
      const list = studio2.assignments.out.parse((await call(h, checker, 'GET', '/api/studio/review/assignments')).body);
      assert.equal(list.assignments.length, 2);
      assert.ok(list.assignments.every((a) => a.assigneeName === 'Priya' && a.by === 'Helen'));
      const n = h.app.db.all<{ title: string; to_path: string }>('SELECT title,to_path FROM notices WHERE user_id=?', checker.id);
      assert.equal(n.length, 1);
      assert.match(n[0]?.title ?? '', /Helen gave you 2 things to check/);
      assert.equal(n[0]?.to_path, '/studio/review?tab=mine');
      const row = h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action='review.assign'", space);
      assert.equal(row?.n, 1);
      const again = await call(h, admin, 'POST', '/api/studio/review/assign', { items, assignee: checker.id });
      assert.deepEqual(again.body, { changed: 0, unchanged: 2 });
      assert.equal(h.app.db.all('SELECT id FROM notices WHERE user_id=?', checker.id).length, 1, 'no second notice');
    });

    it('lets a Checker take work for themselves but not give it to someone else or take what another person holds', async () => {
      h.app.db.raw
        .prepare('INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)')
        .run(fileA, 3, space, 'A third page', 'draft', admin.id, now());
      const mine = { items: [{ kind: 'page', id: `${fileA}#3` }] };
      const giving = await call(h, checker, 'POST', '/api/studio/review/assign', { ...mine, assignee: operator.id });
      assert.equal(giving.status, 403);
      assert.match(JSON.stringify(giving.body), /self_only/);
      const takes = await call(h, checker, 'POST', '/api/studio/review/assign', { ...mine, assignee: checker.id });
      assert.equal(takes.status, 200, JSON.stringify(takes.body));
      // an Admin hands the page to Marcus; Priya may not take it back from him
      assert.equal((await call(h, admin, 'POST', '/api/studio/review/assign', { ...mine, assignee: operator.id })).status, 200);
      const steal = await call(h, checker, 'POST', '/api/studio/review/assign', { ...mine, assignee: checker.id });
      assert.equal(steal.status, 403);
      const gone = await call(h, checker, 'POST', '/api/studio/review/assign', { ...mine, assignee: null });
      assert.equal(gone.status, 403, 'and may not put back what Marcus holds');
      const list = studio2.assignments.out.parse((await call(h, checker, 'GET', '/api/studio/review/assignments')).body);
      assert.deepEqual(
        list.people.map((p) => p.name),
        ['Priya'],
      );
      assert.equal(list.may.anyone, false);
    });

    it('refuses a Viewer on the list and on the change, and refuses what is not waiting or not visible to the person it is given to', async () => {
      assert.equal((await call(h, viewer, 'GET', '/api/studio/review/assignments')).status, 403);
      const body = { items: [{ kind: 'page', id: `${fileA}#1` }], assignee: operator.id };
      assert.equal((await call(h, viewer, 'POST', '/api/studio/review/assign', body)).status, 403);
      assert.equal((await call(h, viewer, 'POST', '/api/studio/review/assign', { ...body, assignee: viewer.id })).status, 403);
      // page 2 was checked, so nothing is waiting there
      const gone = await call(h, admin, 'POST', '/api/studio/review/assign', {
        items: [{ kind: 'page', id: `${fileA}#2` }],
        assignee: operator.id,
      });
      assert.equal(gone.status, 404);
      // a person who may not open the project cannot be given its pages
      h.app.db.run(
        'INSERT INTO collection_access(space_id,collection_id,user_id,level) VALUES(?,?,?,?)',
        space,
        project,
        operator.id,
        'Hidden',
      );
      const hidden = await call(h, admin, 'POST', '/api/studio/review/assign', { ...body, assignee: operator.id });
      assert.equal(hidden.status, 403);
      assert.match(JSON.stringify(hidden.body), /assignee_cannot_see/);
      h.app.db.run('DELETE FROM collection_access WHERE collection_id=?', project);
      // not a person of the space, and not a person who can open the queue
      assert.equal((await call(h, admin, 'POST', '/api/studio/review/assign', { ...body, assignee: viewer.id })).status, 400);
      assert.equal((await call(h, admin, 'POST', '/api/studio/review/assign', { ...body, assignee: newId() })).status, 400);
    });

    it('another space cannot give out or see this space’s items', async () => {
      const other = await person(h, newSpace(h), 'Admin', 'Olive');
      const out = await call(h, other, 'POST', '/api/studio/review/assign', {
        items: [{ kind: 'page', id: `${fileA}#1` }],
        assignee: other.id,
      });
      assert.equal(out.status, 404);
      const list = studio2.assignments.out.parse((await call(h, other, 'GET', '/api/studio/review/assignments')).body);
      assert.equal(list.assignments.length, 0);
    });

    it('takes work back, and says how many items changed', async () => {
      const r = await call(h, admin, 'POST', '/api/studio/review/assign', {
        items: [
          { kind: 'page', id: `${fileA}#1` },
          { kind: 'result', id: result },
        ],
        assignee: null,
      });
      assert.deepEqual(r.body, { changed: 2, unchanged: 0 });
      assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='review.unassign'")?.n, 1);
    });
  });

  describe('workflows', () => {
    const steps = [
      { id: 'up01', kind: 'upload', note: 'Files from a folder', when: null },
      { id: 'read', kind: 'read', note: '', when: null },
      { id: 'cond', kind: 'condition', note: '', when: { field: 'confidence', op: 'below', value: 80, yesTo: 'rev1' } },
      { id: 'rev1', kind: 'review', note: 'A checker confirms', when: null },
      { id: 'exp1', kind: 'export', note: '', when: null },
    ];
    let id = '';
    it('stores a workflow with steps and a condition, and shows it back in the same order', async () => {
      const r = await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Parish registers v3', steps });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const w = studio2.addWorkflow.out.parse(r.body).workflow;
      id = w.id;
      assert.deepEqual(
        w.steps.map((s) => s.id),
        steps.map((s) => s.id),
      );
      const list = studio2.workflows.out.parse((await call(h, admin, 'GET', '/api/studio/workflows')).body);
      assert.equal(list.workflows.length, 1);
      assert.equal(list.workflows[0]?.by, 'Helen');
      assert.equal(list.may.edit, true);
    });

    it('moves and removes steps by saving the new list, and audits each change', async () => {
      const moved = [steps[1], steps[0], ...steps.slice(2)];
      const r = await call(h, admin, 'PUT', `/api/studio/workflows/${id}`, { name: 'Parish registers v4', steps: moved });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(studio2.saveWorkflow.out.parse(r.body).workflow.steps[0]?.id, 'read');
      const fewer = await call(h, admin, 'PUT', `/api/studio/workflows/${id}`, {
        name: 'Parish registers v4',
        steps: steps.filter((s) => s.id !== 'exp1'),
      });
      assert.equal(studio2.saveWorkflow.out.parse(fewer.body).workflow.steps.length, 4);
      const kinds = h.app.db.all<{ action: string }>(
        "SELECT action FROM audit WHERE space_id=? AND action LIKE 'workflow.%' ORDER BY seq",
        space,
      );
      assert.deepEqual(
        kinds.map((k) => k.action),
        ['workflow.created', 'workflow.updated', 'workflow.updated'],
      );
    });

    it('refuses a bad condition, a repeated name, an empty list and a step id used twice', async () => {
      const bad = steps.map((s) => (s.kind === 'condition' ? { ...s, when: { ...s.when, yesTo: 'nowhere' } } : s));
      assert.equal((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Bad', steps: bad })).status, 400);
      assert.equal((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Parish registers v4', steps })).status, 409);
      assert.equal((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Empty', steps: [] })).status, 400);
      assert.equal((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Twice', steps: [steps[0], steps[0]] })).status, 400);
      const plainWithWhen = { id: 'abcd', kind: 'review', note: '', when: { field: 'pages', op: 'above', value: 3, yesTo: null } };
      assert.equal((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Odd', steps: [plainWithWhen] })).status, 400);
    });

    it('is for an Admin only: others cannot read, add, change or remove', async () => {
      for (const p of [operator, checker, viewer]) {
        assert.equal((await call(h, p, 'GET', '/api/studio/workflows')).status, 403);
        assert.equal((await call(h, p, 'POST', '/api/studio/workflows', { name: 'Mine', steps })).status, 403);
        assert.equal((await call(h, p, 'PUT', `/api/studio/workflows/${id}`, { name: 'Mine', steps })).status, 403);
        assert.equal((await call(h, p, 'DELETE', `/api/studio/workflows/${id}`)).status, 403);
      }
      const other = await person(h, newSpace(h), 'Admin', 'Olive');
      assert.equal((await call(h, other, 'DELETE', `/api/studio/workflows/${id}`)).status, 404, 'not this space’s workflow');
      assert.equal((await call(h, other, 'PUT', `/api/studio/workflows/${id}`, { name: 'Mine', steps })).status, 404);
    });

    it('removes a workflow', async () => {
      assert.equal((await call(h, admin, 'DELETE', `/api/studio/workflows/${id}`)).status, 200);
      assert.equal(studio2.workflows.out.parse((await call(h, admin, 'GET', '/api/studio/workflows')).body).workflows.length, 0);
      assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='workflow.removed'")?.n, 1);
    });
  });

  describe('exports of one project', () => {
    const q = (format: string, living = '0'): string => `/api/studio/export?format=${format}&project=${project}&living=${living}`;

    it('makes a spreadsheet with one row per file, leaves out a file that might show someone alive, and makes formulas safe', async () => {
      const r = await bytes(h, admin, q('csv'));
      assert.equal(r.status, 200);
      const text = r.body.toString('utf8');
      assert.match(text, /^﻿File,Kind,Project,Pages,Pages typed,Pages checked/);
      assert.match(text, /register-a\.png,photo,'=Parish registers,/, 'a project name that starts with = is made safe');
      assert.ok(!text.includes('register-b.png'), 'the file that might show someone alive is left out');
      assert.ok(!text.includes('SUM('), 'the typed words are not in the tags sheet');
      assert.match(text, /Mary Walsh/);
      assert.ok(!text.includes('Ann Reilly'), 'a living person is left out');
      assert.match(text, /Galway/);
      assert.equal(
        csvTable(['A'], [['=1+1'], ['+x'], ['-y'], ['@z'], ['plain, with comma']]),
        "﻿A\r\n'=1+1\r\n'+x\r\n'-y\r\n'@z\r\n\"plain, with comma\"\r\n",
      );
    });

    it('includes the file that might show someone alive only when an Admin asks', async () => {
      const text = (await bytes(h, admin, q('csv', '1'))).body.toString('utf8');
      assert.match(text, /register-b\.png/);
      assert.match(text, /Ann Reilly/);
    });

    it('makes a PDF of the typed pages and a zip of the project, and audits both', async () => {
      const pdf = await bytes(h, admin, q('pdf'));
      assert.equal(pdf.status, 200);
      assert.equal(pdf.type, 'application/pdf');
      const head = pdf.body.toString('latin1');
      assert.ok(head.startsWith('%PDF-1.4'));
      assert.ok(head.includes('Mary Walsh born at Galway'));
      assert.ok(head.includes('does not hold the picture of any page'));
      assert.ok(head.trimEnd().endsWith('%%EOF'));
      const zip = await bytes(h, admin, q('zip'));
      assert.equal(zip.status, 200);
      assert.equal(zip.type, 'application/zip');
      const z = zip.body.toString('latin1');
      assert.ok(z.startsWith('PK'));
      assert.ok(z.includes('manifest.json') && z.includes('files/register-a.png') && z.includes('pages/register-a.png.page-1.txt'));
      assert.ok(!z.includes('files/register-b.png'));
      const rows = h.app.db.all<{ detail: string }>(
        "SELECT detail FROM audit WHERE space_id=? AND action='export.project' ORDER BY seq",
        space,
      );
      assert.ok(rows.length >= 4);
      assert.ok(rows.some((x) => x.detail.includes('"format":"pdf"')));
    });

    it('counts what an export would hold', async () => {
      const r = studio2.exportPreview.out.parse((await call(h, admin, 'GET', `/api/studio/export/preview?project=${project}`)).body);
      assert.equal(r.files, 1);
      assert.equal(r.leftOut, 1);
      assert.equal(r.pages, 3); // pages 1 and 3 are drafts, page 2 is checked
      assert.equal(r.withWords, 1);
    });

    it('follows the role matrix: an Operator’s export waits for approval, a Checker and a Viewer are refused, another space finds nothing', async () => {
      const op = await call(h, operator, 'GET', q('csv'));
      assert.equal(op.status, 202, 'request approval');
      assert.equal((await call(h, checker, 'GET', q('csv'))).status, 403);
      assert.equal((await call(h, viewer, 'GET', q('pdf'))).status, 403);
      const other = await person(h, newSpace(h), 'Admin', 'Olive');
      assert.equal((await call(h, other, 'GET', q('csv'))).status, 404);
      assert.equal((await call(h, other, 'GET', `/api/studio/export/preview?project=${project}`)).status, 404);
      assert.equal((await call(h, admin, 'GET', `/api/studio/export?format=docx&project=${project}`)).status, 400);
      assert.equal((await call(h, admin, 'GET', `/api/studio/export?format=csv&project=${newId()}`)).status, 404);
    });

    it('keeps a project closed to a person who is not on its list', async () => {
      const marcus = await person(h, space, 'Operator', 'Marcus Two');
      h.app.db.run('INSERT INTO collection_access(space_id,collection_id,user_id,level) VALUES(?,?,?,?)', space, project, admin.id, 'Full');
      // an Admin approves Marcus's earlier ask: the export itself is still refused because he is not on the project's list
      h.app.db.run(
        "INSERT INTO requests(id,space_id,kind,requester,feature_no,action,status,expires,created) VALUES(?,?,'action',?,151,'export','approved',?,?)",
        newId(),
        space,
        marcus.id,
        Date.now() + 86_400_000,
        now(),
      );
      assert.equal((await call(h, marcus, 'GET', q('csv'))).status, 404);
      h.app.db.run('DELETE FROM collection_access WHERE collection_id=?', project);
    });
  });

  describe('credits spent this month, by kind', () => {
    it('splits each piece of work over the kinds of file in it, counts finished and running work, and leaves out given-back credits', async () => {
      const col = newId();
      h.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', col, space, 'Mixed', now());
      const mkFile = async (name: string, kind: string, pages: number): Promise<string> => {
        const id = FileId.parse((await upload(h, admin, 1, name, PNG, { 'x-collection': col, 'x-living': 'no' })).body).file.id;
        h.app.db.run('UPDATE files SET kind=?, pages=? WHERE id=?', kind, pages, id);
        return id;
      };
      const paper = await mkFile('book.png', 'paper', 3);
      const photo = await mkFile('face.png', 'photo', 1);
      const job = (ids: string[]): string => {
        const id = newId();
        h.app.db.run(
          "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,37,?,'{}','done','',0,?,?)",
          id,
          space,
          JSON.stringify(ids),
          admin.id,
          now(),
        );
        return id;
      };
      const ledger = (ref: string, kind: string, credits: number, spaceId = space): void =>
        void h.app.db.run(
          'INSERT INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,?,?,?)',
          spaceId,
          admin.id,
          ref,
          kind,
          credits,
          now(),
        );
      const mixed = job([paper, photo]); // 3 + 1 credits of work
      ledger(mixed, 'hold', 4);
      ledger(mixed, 'settle', 4);
      const onlyPhoto = job([photo]);
      ledger(onlyPhoto, 'hold', 1); // still running: counts
      const backed = job([paper]);
      ledger(backed, 'hold', 3);
      ledger(backed, 'release', 3); // given back: does not count
      ledger('open:xyz', 'grant', 100); // a grant is not spending
      ledger('no-such-job', 'hold', 2); // unknown work is "other"
      ledger(newId(), 'settle', 50, newSpace(h)); // another space's spending is not counted

      const r = studio2.creditsByKind.out.parse((await call(h, admin, 'GET', '/api/credits/by-kind')).body);
      const by = Object.fromEntries(r.kinds.map((k) => [k.kind, k.credits]));
      assert.deepEqual(by, { paper: 3, photo: 2, other: 2 });
      assert.equal(r.total, 7);
      assert.match(r.month, /^[A-Z][a-z]+ \d{4}$/);
      assert.equal(r.kinds[0]?.label, 'Printed pages');
      // an Operator may look (view only); a Checker and a Viewer may not
      assert.equal((await call(h, operator, 'GET', '/api/credits/by-kind')).status, 200);
      assert.equal((await call(h, checker, 'GET', '/api/credits/by-kind')).status, 403);
      assert.equal((await call(h, viewer, 'GET', '/api/credits/by-kind')).status, 403);
    });
  });

  describe('guest passes', () => {
    let pass: { id: string; code: string; path: string };
    const join = (code: string): Promise<Response> =>
      fetch(`${h.base}/api/auth/guest`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });

    it('makes a pass with a code that works at the guest page, keeps only a one-way copy, and never writes the code to the audit log', async () => {
      const r = await call(h, admin, 'POST', '/api/guest-passes', { label: 'Open day', guests: 2, days: 3 });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      pass = studio2.addGuestPass.out.parse(r.body);
      assert.match(pass.code, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      assert.equal(pass.path, `/guest#code=${pass.code}`);
      const row = h.app.db.one<{ code_hash: string; created_by: string }>('SELECT code_hash,created_by FROM passes WHERE id=?', pass.id);
      assert.equal(row?.code_hash, sha256(pass.code));
      assert.equal(row?.created_by, admin.id);
      const log = JSON.stringify(h.app.db.all('SELECT target,detail FROM audit WHERE space_id=?', space));
      assert.ok(!log.includes(pass.code));
      assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='guestpass.created'")?.n, 1);
      const first = await join(pass.code);
      assert.equal(first.status, 200);
      const list = studio2.guestPasses.out.parse((await call(h, admin, 'GET', '/api/guest-passes')).body);
      const mine = list.passes.find((p) => p.id === pass.id);
      assert.equal(mine?.joined, 1);
      assert.equal(mine?.state, 'open');
      assert.equal(list.guest.hours, 24);
    });

    it('can be stopped, and a stopped pass lets no one in', async () => {
      assert.equal((await call(h, admin, 'DELETE', `/api/guest-passes/${pass.id}`)).status, 200);
      assert.equal((await join(pass.code)).status, 404);
      const list = studio2.guestPasses.out.parse((await call(h, admin, 'GET', '/api/guest-passes')).body);
      assert.equal(list.passes.find((p) => p.id === pass.id)?.state, 'stopped');
      assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='guestpass.stopped'")?.n, 1);
    });

    it('is for an Owner only, only in its own space, and limited to 20 open passes', async () => {
      for (const p of [operator, checker, viewer]) {
        assert.equal((await call(h, p, 'GET', '/api/guest-passes')).status, 403);
        assert.equal((await call(h, p, 'POST', '/api/guest-passes', { label: 'x', guests: 1, days: 1 })).status, 403);
        assert.equal((await call(h, p, 'DELETE', `/api/guest-passes/${pass.id}`)).status, 403);
      }
      const other = await person(h, newSpace(h), 'Admin', 'Olive');
      assert.equal((await call(h, other, 'DELETE', `/api/guest-passes/${pass.id}`)).status, 404);
      assert.equal(studio2.guestPasses.out.parse((await call(h, other, 'GET', '/api/guest-passes')).body).passes.length, 0);
      assert.equal((await call(h, admin, 'POST', '/api/guest-passes', { label: '', guests: 1, days: 1 })).status, 400);
      assert.equal((await call(h, admin, 'POST', '/api/guest-passes', { label: 'x', guests: 0, days: 1 })).status, 400);
      assert.equal((await call(h, admin, 'POST', '/api/guest-passes', { label: 'x', guests: 1, days: 31 })).status, 400);
      for (let k = 0; k < 20; k++)
        assert.equal((await call(h, other, 'POST', '/api/guest-passes', { label: `p${k}`, guests: 1, days: 1 })).status, 200);
      assert.equal((await call(h, other, 'POST', '/api/guest-passes', { label: 'one more', guests: 1, days: 1 })).status, 409);
    });
  });
});
