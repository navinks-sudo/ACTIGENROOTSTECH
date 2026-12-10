import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { research, type Evidence, type Project } from '../../shared/contract/research.ts';
import { verifyChain } from '../src/audit.ts';
import { newId, now } from '../src/db.ts';
import { seedSample } from '../src/seed/sample.ts';
import { call, login, newSpace, person, start, type Harness, type Person } from './harness.ts';

describe('the research desk: facts, proof reports, merging and projects', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let operator: Person;
  let checker: Person;
  let viewer: Person;
  const mk = (name: string, born: string, died: string, extra = ''): string => {
    const id = newId();
    h.app.db.run(
      `INSERT INTO people(id,space_id,name,born,died,deceased,minor,sample,created${extra ? ',opened' : ''}) VALUES(?,?,?,?,?,?,0,1,?${extra ? ',1' : ''})`,
      id,
      space,
      name,
      born,
      died,
      died ? 1 : 0,
      now(),
    );
    return id;
  };
  const link = (from: string, to: string, kind: 'parent' | 'partner'): void =>
    void h.app.db.run(
      "INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')",
      newId(),
      space,
      from,
      to,
      kind,
    );
  const ev = async (p: Person, id: string): Promise<Evidence> =>
    research.evidence.out.parse((await call(h, p, 'GET', `/api/research/people/${id}/evidence`)).body);
  const fact = (p: Person, id: string, field: string, value: string, kind: string, extra: Record<string, unknown> = {}) =>
    call(h, p, 'POST', `/api/research/people/${id}/facts`, { field, value, kind, ...extra });

  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin', 'Helen');
    operator = await person(h, space, 'Operator', 'Marcus');
    checker = await person(h, space, 'Checker', 'Priya');
    viewer = await person(h, space, 'Viewer', 'Tom');
  });
  after(() => h.close());

  it('lists the facts of a person and calls two different birth years a conflict, favouring the stronger source', async () => {
    const edith = mk('Edith Marlow', '1881', '1949');
    assert.equal((await fact(admin, edith, 'Birth year', '1881', 'original', { cite: 'line 14' })).status, 200);
    assert.equal((await fact(operator, edith, 'Birth year', '1882', 'told')).status, 200);
    assert.equal((await fact(admin, edith, 'Married', '1905', 'original')).status, 200);
    const e = await ev(viewer, edith);
    const birth = e.groups.find((g) => g.field === 'Birth year');
    assert.equal(birth?.status, 'conflict');
    assert.equal(birth?.rows.length, 2);
    assert.equal(birth?.rows.find((r) => r.id === birth.suggested)?.value, '1881', 'a record beats a memory');
    assert.equal(e.groups.find((g) => g.field === 'Married')?.status, 'single');
    assert.deepEqual(e.counts, { facts: 2, open: 1, settled: 0 });
    assert.equal(e.may.decide, false, 'a viewer only looks');
  });

  it('lets only Admin and Operator add facts; Checker and Viewer are refused on the server', async () => {
    const p = mk('Anne Marlow', '1900', '1970');
    assert.equal((await fact(checker, p, 'Birth year', '1900', 'original')).status, 403);
    assert.equal((await fact(viewer, p, 'Birth year', '1900', 'original')).status, 403);
    assert.equal((await fact(operator, p, 'Birth year', '1900', 'original')).status, 200);
    assert.equal(
      (await call(h, viewer, 'POST', `/api/research/people/${p}/facts`, { field: 'Nonsense', value: 'x', kind: 'original' })).status,
      403,
    );
    assert.equal(
      (await call(h, admin, 'POST', `/api/research/people/${p}/facts`, { field: 'Nonsense', value: 'x', kind: 'original' })).status,
      400,
    );
  });

  it('accepting a value is audited, writes it on the person, and can be reopened', async () => {
    const p = mk('Edward Marlow', '1880', '1950');
    const a = research.addFact.out.parse((await fact(admin, p, 'Birth year', '1880', 'original')).body).fact;
    await fact(admin, p, 'Birth year', '1881', 'caption');
    assert.equal(
      (await call(h, checker, 'POST', `/api/research/people/${p}/decisions`, { field: 'Birth year', evidenceId: a.id })).status,
      403,
      'a checker does not decide',
    );
    const done = research.evidence.out.parse(
      (await call(h, operator, 'POST', `/api/research/people/${p}/decisions`, { field: 'Birth year', evidenceId: a.id })).body,
    );
    assert.equal(done.groups[0]?.status, 'settled');
    assert.equal(done.person.born, '1880');
    assert.ok(done.history.some((x) => x.text.includes('accepted 1880')));
    const both = research.evidence.out.parse(
      (await call(h, admin, 'POST', `/api/research/people/${p}/decisions`, { field: 'Birth year', both: true })).body,
    );
    assert.equal(both.groups[0]?.status, 'both');
    const open = research.evidence.out.parse(
      (await call(h, admin, 'POST', `/api/research/people/${p}/decisions`, { field: 'Birth year' })).body,
    );
    assert.equal(open.groups[0]?.status, 'conflict');
    const row = h.app.db.one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action IN ('research.accepted','research.both','research.reopened')",
      space,
    );
    assert.equal(row?.n, 3);
    assert.equal(verifyChain(h.app.db, space), null);
  });

  it('closes research on a person who might be alive to the roles that must not see them', async () => {
    const living = mk('Nora Marlow', '2004', '');
    assert.equal((await call(h, admin, 'GET', `/api/research/people/${living}/proof?field=Birth%20year`)).status, 200);
    assert.equal((await call(h, checker, 'GET', `/api/research/people/${living}/proof?field=Birth%20year`)).status, 403);
    const e = await ev(viewer, living);
    assert.equal(e.person.name, 'Living person');
    assert.equal(e.groups.length, 0);
    assert.equal(
      (await call(h, operator, 'POST', `/api/research/people/${living}/facts`, { field: 'Birth year', value: '2004', kind: 'original' }))
        .status,
      403,
    );
  });

  it('keeps one workspace out of another', async () => {
    const other = newSpace(h);
    const stranger = await person(h, other, 'Admin', 'Else');
    const p = mk('Walter Marlow', '1870', '1930');
    assert.equal((await call(h, stranger, 'GET', `/api/research/people/${p}/evidence`)).status, 404);
  });

  describe('proof report', () => {
    let p: string;
    before(async () => {
      p = mk('Bridget Adams', '1892', '1975');
      await fact(admin, p, 'Birth year', '1892', 'original', { cite: 'page 118' });
      await fact(admin, p, 'Birth year', '1892', 'derived', { cite: 'age 8' });
      await fact(admin, p, 'Birth year', '1893', 'told', { cite: 'at 0:41' });
    });
    it('makes a template draft from the facts and says no AI wrote it', async () => {
      const r = research.proof.out.parse((await call(h, viewer, 'GET', `/api/research/people/${p}/proof?field=Birth%20year`)).body);
      assert.equal(r.question, 'In which year was Bridget Adams born?');
      assert.deepEqual(
        r.sources.map((s) => s.letter),
        ['A', 'B', 'C'],
      );
      assert.ok(r.analysis.includes('disagree'));
      assert.equal(r.edited.analysis, false);
      assert.equal(r.checklist.find((x) => x.id === 'checked')?.ok, false);
    });
    it('keeps a person’s own wording, clears the check on every edit, and needs a second person to check', async () => {
      const save = (who: Person, text: string) =>
        call(h, who, 'PUT', `/api/research/people/${p}/proof`, {
          field: 'Birth year',
          question: 'Q?',
          analysis: 'The sources disagree by one year.',
          conclusion: text,
        });
      assert.equal((await save(viewer, '1892')).status, 403);
      assert.equal((await save(checker, '1892')).status, 403);
      const saved = research.proof.out.parse((await save(operator, '1892 is the best supported year.')).body);
      assert.equal(saved.edited.conclusion, true);
      assert.equal(saved.editedBy, 'Marcus');
      const own = await call(h, operator, 'POST', `/api/research/people/${p}/proof/check`, { field: 'Birth year', checked: true });
      assert.equal(own.status, 403, 'an operator has no right to approve');
      const mine = await call(h, checker, 'POST', `/api/research/people/${p}/proof/check`, { field: 'Birth year', checked: true });
      assert.equal(mine.status, 200, JSON.stringify(mine.body));
      assert.equal(research.proof.out.parse(mine.body).checkedBy, 'Priya');
      const again = research.proof.out.parse((await save(operator, '1892 is the best year.')).body);
      assert.equal(again.checkedBy, null, 'an edit takes the check away');
      assert.ok(again.editedAt);
    });
    it('makes a real PDF and a real Word file in the server, for roles that may run it, and audits each', async () => {
      const get = (who: Person, format: string): Promise<Response> =>
        fetch(`${h.base}/api/research/people/${p}/proof/download?field=Birth%20year&format=${format}`, { headers: { cookie: who.cookie } });
      const pdf = await get(admin, 'pdf');
      assert.equal(pdf.status, 200);
      assert.equal(pdf.headers.get('content-type'), 'application/pdf');
      assert.equal(
        Buffer.from(await pdf.arrayBuffer())
          .subarray(0, 5)
          .toString('latin1'),
        '%PDF-',
      );
      const doc = await get(operator, 'docx');
      assert.equal(doc.status, 200);
      assert.equal(
        Buffer.from(await doc.arrayBuffer())
          .subarray(0, 2)
          .toString('latin1'),
        'PK',
      );
      assert.equal((await get(viewer, 'pdf')).status, 403);
      const n = h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action='export.proof'", space);
      assert.equal(n?.n, 2);
    });
  });

  describe('merging two profiles', () => {
    let keep: string;
    let gone: string;
    let child: string;
    let spouse: string;
    before(async () => {
      keep = mk('Bridget Adams', '1892', '1975');
      gone = mk('B. Adams', 'about 1892', '1975');
      child = mk('Mary Adams', '1920', '1999');
      spouse = mk('Patrick Walsh', '1890', '1960');
      link(keep, child, 'parent');
      link(gone, child, 'parent'); // the same parent twice: one link has to be dropped and brought back
      link(gone, spouse, 'partner');
      h.app.db.run(
        'INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,?,?,?)',
        newId(),
        space,
        gone,
        1900,
        'Census',
        'Adams County',
      );
      h.app.db.run('INSERT INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', gone, space, 'Brigid Adamms');
      await fact(admin, gone, 'Birth year', '1892', 'original');
    });
    const body = (confirmed: boolean) => ({
      keep,
      remove: gone,
      take: { name: 'keep', born: 'keep', died: 'keep', notes: 'keep' },
      confirmed,
    });

    it('suggests the pair with plain reasons and forgets a pair a person says is not the same', async () => {
      const r = research.pairs.out.parse((await call(h, checker, 'GET', '/api/research/duplicates')).body);
      const pair = r.pairs.find((x) => [x.a.id, x.b.id].includes(keep) && [x.a.id, x.b.id].includes(gone));
      assert.ok(pair, 'the pair is found');
      assert.ok(pair.reasons.includes('Same surname'));
      assert.equal((await call(h, viewer, 'POST', '/api/research/not-same', { a: keep, b: gone })).status, 403);
    });
    it('refuses a Checker and a Viewer, and asks for a confirmation first when the rule is on', async () => {
      assert.equal((await call(h, checker, 'POST', '/api/research/merge', body(true))).status, 403);
      assert.equal((await call(h, viewer, 'POST', '/api/research/merge', body(true))).status, 403);
      const r = await call(h, operator, 'POST', '/api/research/merge', body(false));
      assert.equal(r.status, 409);
      assert.equal((r.body as { code: string }).code, 'confirm_needed');
    });
    it('refuses to merge a parent into their own child', async () => {
      const r = await call(h, admin, 'POST', '/api/research/merge', {
        keep,
        remove: child,
        take: { name: 'keep', born: 'keep', died: 'keep', notes: 'keep' },
        confirmed: true,
      });
      assert.equal(r.status, 409);
      assert.equal((r.body as { code: string }).code, 'loop');
    });
    it('merges for real, keeps history, and an undo puts everything back', async () => {
      const before = (): { events: number; links: number } => ({
        events: h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM events WHERE person_id=?', gone)?.n ?? 0,
        links: h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM links WHERE from_id=? OR to_id=?', gone, gone)?.n ?? 0,
      });
      assert.deepEqual(before(), { events: 1, links: 2 });
      const m = await call(h, operator, 'POST', '/api/research/merge', body(true));
      assert.equal(m.status, 200, JSON.stringify(m.body));
      const mergeId = (m.body as { mergeId: string }).mergeId;
      // the merged-away profile is gone from the lists, its old address points to the merged person, and its facts and events moved
      assert.equal(h.app.db.one<{ merged_into: string }>('SELECT merged_into FROM people WHERE id=?', gone)?.merged_into, keep);
      assert.equal((await ev(admin, gone)).movedTo, keep);
      assert.equal((await ev(admin, keep)).groups[0]?.rows.length, 1, 'the fact moved to the kept profile');
      assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM events WHERE person_id=?', keep)?.n, 1);
      assert.ok(
        h.app.db.one('SELECT 1 AS x FROM spellings WHERE person_id=? AND variant=?', keep, 'B. Adams'),
        'the old name stays as a spelling',
      );
      assert.ok(
        h.app.db.one("SELECT 1 AS x FROM links WHERE from_id=? AND to_id=? AND kind='partner'", keep, spouse),
        'the partner link moved',
      );
      assert.equal(
        h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM links WHERE kind='parent' AND to_id=?", child)?.n,
        1,
        'the duplicate parent link was dropped',
      );
      const list = research.merges.out.parse((await call(h, viewer, 'GET', '/api/research/merges')).body);
      assert.equal(list.merges[0]?.id, mergeId);
      // undo: Viewer and Checker cannot, an Operator can
      assert.equal((await call(h, checker, 'POST', `/api/research/merges/${mergeId}/undo`)).status, 403);
      const u = await call(h, operator, 'POST', `/api/research/merges/${mergeId}/undo`);
      assert.equal(u.status, 200, JSON.stringify(u.body));
      assert.equal(h.app.db.one<{ merged_into: string | null }>('SELECT merged_into FROM people WHERE id=?', gone)?.merged_into, null);
      assert.deepEqual(before(), { events: 1, links: 2 });
      assert.equal(
        h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM links WHERE kind='parent' AND to_id=?", child)?.n,
        2,
        'the dropped link is back',
      );
      assert.equal((await ev(admin, gone)).groups[0]?.rows.length, 1, 'the fact is back on the old profile');
      assert.equal(
        h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM spellings WHERE person_id=? AND variant=?', keep, 'B. Adams')?.n,
        0,
      );
      assert.equal((await call(h, operator, 'POST', `/api/research/merges/${mergeId}/undo`)).status, 409, 'it cannot be undone twice');
      const a = h.app.db.all<{ action: string }>(
        "SELECT action FROM audit WHERE space_id=? AND action IN ('research.merged','research.merge_undone') ORDER BY seq",
        space,
      );
      assert.deepEqual(
        a.map((x) => x.action),
        ['research.merged', 'research.merge_undone'],
      );
      assert.equal(verifyChain(h.app.db, space), null);
    });
    it('chooses fields one by one', async () => {
      const m = await call(h, admin, 'POST', '/api/research/merge', {
        keep,
        remove: gone,
        take: { name: 'remove', born: 'keep', died: 'keep', notes: 'keep' },
        confirmed: true,
      });
      assert.equal(m.status, 200);
      assert.equal(h.app.db.one<{ name: string }>('SELECT name FROM people WHERE id=?', keep)?.name, 'B. Adams');
      assert.ok(h.app.db.one('SELECT 1 AS x FROM spellings WHERE person_id=? AND variant=?', keep, 'Bridget Adams'));
      await call(h, admin, 'POST', `/api/research/merges/${(m.body as { mergeId: string }).mergeId}/undo`);
      assert.equal(h.app.db.one<{ name: string }>('SELECT name FROM people WHERE id=?', keep)?.name, 'Bridget Adams');
    });
  });

  describe('research projects', () => {
    let id: string;
    let a: string;
    let b: string;
    before(async () => {
      a = mk('Thomas Adams', '1860', '1930');
      b = mk('Mary Adams', '1862', '1940');
      h.app.db.run(
        'INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,?,?,?)',
        newId(),
        space,
        a,
        1880,
        'Born',
        'Kingstown',
      );
      h.app.db.run(
        'INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,?,?,?)',
        newId(),
        space,
        a,
        1910,
        'Census',
        'Kingstown',
      );
      await fact(admin, a, 'Birth year', '1860', 'original');
      await fact(admin, a, 'Birth year', '1862', 'told');
    });
    it('is made by Admin or Operator and listed for everyone who may look', async () => {
      assert.equal((await call(h, checker, 'POST', '/api/research/projects', { name: 'Nope' })).status, 403);
      assert.equal((await call(h, viewer, 'POST', '/api/research/projects', { name: 'Nope' })).status, 403);
      const r = await call(h, operator, 'POST', '/api/research/projects', {
        name: 'Adams and Walsh',
        question: 'Who were the Adams parents?',
      });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      id = research.createProject.out.parse(r.body).project.id;
      assert.equal(
        (await call(h, admin, 'POST', '/api/research/projects', { name: 'Adams and Walsh' })).status,
        409,
        'a name is used once',
      );
      const list = research.projects.out.parse((await call(h, viewer, 'GET', '/api/research/projects')).body);
      assert.equal(list.projects.length, 1);
      assert.equal(list.may.create, false);
    });
    it('shows conflicts, gaps, places and what is missing, all worked out from the records', async () => {
      assert.equal((await call(h, operator, 'POST', `/api/research/projects/${id}/people`, { personId: a })).status, 200);
      assert.equal((await call(h, operator, 'POST', `/api/research/projects/${id}/people`, { personId: b })).status, 200);
      const p: Project = research.project.out.parse((await call(h, viewer, 'GET', `/api/research/projects/${id}?gap=20`)).body);
      assert.equal(p.project.people, 2);
      assert.equal(p.project.openConflicts, 1);
      assert.equal(p.conflicts[0]?.state, 'Open');
      assert.equal(p.conflicts[0]?.field, 'Birth year');
      assert.equal(p.gaps.length, 1);
      assert.equal(p.gaps[0]?.years, 30);
      assert.equal(p.places[0]?.place, 'Kingstown');
      assert.ok(p.missing.some((m) => m.items.includes('No parents are known')));
      const none = research.project.out.parse((await call(h, viewer, 'GET', `/api/research/projects/${id}?gap=40`)).body);
      assert.equal(none.gaps.length, 0, 'the gap size can be changed');
    });
    it('keeps an old-place-name list, notes and tasks; a task is ticked off by a person with the right', async () => {
      assert.equal(
        (await call(h, operator, 'PUT', `/api/research/projects/${id}/places`, { old: 'Kingstown', current: 'Dun Laoghaire' })).status,
        200,
      );
      const n = research.addNote.out.parse(
        (
          await call(h, operator, 'POST', `/api/research/projects/${id}/notes`, {
            kind: 'task',
            body: 'Check the 1910 census',
            personId: a,
          })
        ).body,
      ).note;
      assert.equal(n.personName, 'Thomas Adams');
      assert.equal((await call(h, viewer, 'POST', `/api/research/projects/${id}/notes`, { kind: 'note', body: 'x' })).status, 403);
      assert.equal((await call(h, checker, 'PATCH', `/api/research/notes/${n.id}`, { done: true })).status, 403);
      const done = research.setNote.out.parse((await call(h, admin, 'PATCH', `/api/research/notes/${n.id}`, { done: true })).body).note;
      assert.equal(done.done, true);
      assert.equal(done.doneBy, 'Helen');
      const p = research.project.out.parse((await call(h, viewer, 'GET', `/api/research/projects/${id}`)).body);
      assert.equal(p.places.find((x) => x.place === 'Kingstown')?.current, 'Dun Laoghaire');
      assert.equal(p.project.openTasks, 0);
      // only the writer or an Admin removes a note
      const mine = research.addNote.out.parse(
        (await call(h, operator, 'POST', `/api/research/projects/${id}/notes`, { kind: 'note', body: 'A line' })).body,
      ).note;
      const other = await person(h, space, 'Operator', 'Second');
      assert.equal((await call(h, other, 'DELETE', `/api/research/notes/${mine.id}`)).status, 403);
      assert.equal((await call(h, admin, 'DELETE', `/api/research/notes/${mine.id}`)).status, 200);
    });
    it('makes a "what is missing" report as a real PDF, and only an Admin deletes a project', async () => {
      const r = await fetch(`${h.base}/api/research/projects/${id}/report?format=pdf`, { headers: { cookie: operator.cookie } });
      assert.equal(r.status, 200);
      assert.equal(
        Buffer.from(await r.arrayBuffer())
          .subarray(0, 5)
          .toString('latin1'),
        '%PDF-',
      );
      assert.equal((await call(h, operator, 'DELETE', `/api/research/projects/${id}`)).status, 403);
      assert.equal((await call(h, admin, 'DELETE', `/api/research/projects/${id}`)).status, 200);
      assert.equal(
        h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM research_notes WHERE project_id=?', id)?.n,
        0,
        'its notes go with it',
      );
    });
  });

  it('keeps the research rules per workspace, and an Operator may change them but a Viewer may not', async () => {
    assert.equal(
      (
        await call(h, viewer, 'PUT', '/api/research/rules', {
          recordsBeatMemory: false,
          originalBeatsDerived: true,
          askBeforeMerging: true,
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await call(h, operator, 'PUT', '/api/research/rules', {
          recordsBeatMemory: false,
          originalBeatsDerived: true,
          askBeforeMerging: false,
        })
      ).status,
      200,
    );
    const r = research.rules.out.parse((await call(h, checker, 'GET', '/api/research/rules')).body);
    assert.equal(r.rules.askBeforeMerging, false);
    await call(h, admin, 'PUT', '/api/research/rules', { recordsBeatMemory: true, originalBeatsDerived: true, askBeforeMerging: true });
  });

  it('renames the workspace for an Admin only, and audits it', async () => {
    assert.equal((await call(h, operator, 'PATCH', '/api/workspace', { name: 'Nope' })).status, 403);
    const w = await call(h, admin, 'PATCH', '/api/workspace', { name: 'Harbour Lane Records' });
    assert.equal(w.status, 200);
    const got = research.workspace.out.parse((await call(h, viewer, 'GET', '/api/workspace')).body);
    assert.equal(got.name, 'Harbour Lane Records');
    assert.equal(got.may.rename, false);
    assert.equal(
      h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND action='workspace.renamed'", space)?.n,
      1,
    );
  });

  it('gives the Enterprise sample space files, people and a research project, all marked Sample, and never suggests a married couple as one person', async () => {
    const pw = 'Sample-Pass-2026-xyz!';
    await seedSample(h.app, resolve(import.meta.dirname, 'no-such-folder'), pw, null);
    const helen = await login(h, 'helen.ashford@harbourlane.example.test', pw);
    assert.ok(helen.p, JSON.stringify(helen.body));
    const files = h.app.db.one<{ n: number; s: number }>(
      "SELECT COUNT(*) AS n, SUM(sample) AS s FROM files WHERE space_id=(SELECT id FROM spaces WHERE name='Harbour Lane Archive (Sample)') AND status='active'",
    );
    assert.ok((files?.n ?? 0) >= 15, 'the workspace has files to show');
    assert.equal(files?.n, files?.s, 'every file is a sample');
    assert.ok(
      h.app.db.one("SELECT 1 AS x FROM files WHERE living='unsure' AND name LIKE 'Girls%'"),
      'one picture waits for a living decision',
    );
    assert.ok(
      h.app.db.one("SELECT 1 AS x FROM jobs WHERE status='not_connected' AND message LIKE 'Sample run%'"),
      'one run says no engine is connected',
    );
    const list = research.projects.out.parse((await call(h, helen.p, 'GET', '/api/research/projects')).body);
    assert.equal(list.projects[0]?.name, 'Marlow family origins');
    assert.equal(list.projects[0]?.openConflicts, 3);
    const pairs = research.pairs.out.parse((await call(h, helen.p, 'GET', '/api/research/duplicates')).body);
    const names = pairs.pairs.map((x) => [x.a.name, x.b.name].sort().join(' + '));
    assert.deepEqual(names, ['A. Marlow + Arthur Marlow']);
  });
});
