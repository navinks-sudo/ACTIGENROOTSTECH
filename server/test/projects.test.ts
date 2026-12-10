import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { projects, type ProjectSettings } from '../../shared/contract/projects.ts';
import { checkValue, patternWords } from '../../shared/projectRules.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string() }) });
const Err = z.object({ code: z.string(), error: z.string() });
const SETTINGS: ProjectSettings = {
  languages: ['en', 'ga'],
  target_language: 'en',
  doc_types: ['baptism', 'register'],
  tags: [
    { name: 'Name', type: 'person', required: true },
    { name: 'Date', type: 'date', required: true },
    { name: 'Entry', type: 'text', required: false },
    { name: 'Parish', type: 'place', required: false },
  ],
  rules: [
    { tag: 'Date', kind: 'not_after_today' },
    { tag: 'Date', kind: 'date_between', from: '1800', to: '1950' },
    {
      tag: 'Entry',
      kind: 'matches',
      parts: [
        { part: 'digits', min: 1, max: 4 },
        { part: 'text', text: '/' },
        { part: 'letters', min: 2, max: 2 },
      ],
    },
    { tag: 'Parish', kind: 'one_of', values: ['Galway', 'Cork'] },
  ],
  auto_start: false,
  workflow_id: null,
};

describe('Projects: versioned settings, tags with page evidence, runs started by themselves', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let operator: Person;
  let checker: Person;
  let viewer: Person;
  let outsider: Person;
  let project: string;
  let file: string;
  before(async () => {
    h = await start();
    space = newSpace(h);
    admin = await person(h, space, 'Admin', 'Helen');
    operator = await person(h, space, 'Operator', 'Marcus');
    checker = await person(h, space, 'Checker', 'Priya');
    viewer = await person(h, space, 'Viewer', 'Tom');
    outsider = await person(h, newSpace(h), 'Admin', 'Other');
  });
  after(() => h.close());

  it('makes a project with its first settings version; only an Admin may give settings', async () => {
    const bad = await call(h, admin, 'POST', '/api/projects', {
      name: 'Bad',
      settings: { ...SETTINGS, rules: [{ tag: 'Nope', kind: 'required' }] },
    });
    assert.equal(bad.status, 400);
    const op = await call(h, operator, 'POST', '/api/projects', { name: 'Marcus project', settings: SETTINGS });
    assert.equal(op.status, 403);
    assert.equal((await call(h, operator, 'POST', '/api/projects', { name: 'Marcus project' })).status, 200);
    assert.equal((await call(h, viewer, 'POST', '/api/projects', { name: 'Tom project' })).status, 403);
    const r = projects.create.out.parse(
      (await call(h, admin, 'POST', '/api/projects', { name: 'Parish registers', settings: SETTINGS })).body,
    );
    assert.equal(r.version, 1);
    project = r.project.id;
    assert.equal((await call(h, admin, 'POST', '/api/projects', { name: 'Parish registers' })).status, 409);
    const s = projects.settings.out.parse((await call(h, viewer, 'GET', `/api/projects/${project}/settings`)).body);
    assert.equal(s.version, 1);
    assert.deepEqual(s.settings.languages, ['en', 'ga']);
    assert.equal(s.may.edit, false);
    assert.match(s.may.reason, /Only an Admin/);
  });

  it('refuses rules that do not fit their tag', async () => {
    const date = await call(h, admin, 'PUT', `/api/projects/${project}/settings`, {
      base_version: 1,
      settings: { ...SETTINGS, rules: [{ tag: 'Name', kind: 'not_after_today' }] },
    });
    assert.equal(date.status, 400);
    const twice = await call(h, admin, 'PUT', `/api/projects/${project}/settings`, {
      base_version: 1,
      settings: { ...SETTINGS, tags: [...SETTINGS.tags, { name: 'name', type: 'text', required: false }] },
    });
    assert.equal(twice.status, 400);
  });

  it('saves a new version from the current base, refuses an old base with a conflict, and keeps the history', async () => {
    assert.equal(
      (await call(h, operator, 'PUT', `/api/projects/${project}/settings`, { base_version: 1, settings: SETTINGS })).status,
      403,
    );
    const ok = projects.saveSettings.out.parse(
      (
        await call(h, admin, 'PUT', `/api/projects/${project}/settings`, {
          base_version: 1,
          settings: { ...SETTINGS, doc_types: ['baptism'] },
        })
      ).body,
    );
    assert.equal(ok.version, 2);
    const stale = await call(h, admin, 'PUT', `/api/projects/${project}/settings`, { base_version: 1, settings: SETTINGS });
    assert.equal(stale.status, 409);
    assert.equal(Err.parse(stale.body).code, 'conflict');
    assert.match(Err.parse(stale.body).error, /Someone changed these settings since you opened them/);
    const hist = projects.history.out.parse((await call(h, checker, 'GET', `/api/projects/${project}/settings/history`)).body);
    assert.deepEqual(
      hist.versions.map((v) => [v.version, v.settings.doc_types.join(',')]),
      [
        [2, 'baptism'],
        [1, 'baptism,register'],
      ],
    );
    const log = h.app.db.all<{ action: string }>("SELECT action FROM audit WHERE space_id=? AND action='project.settings'", space);
    assert.equal(log.length, 1);
  });

  it('another space cannot see the project at all', async () => {
    for (const path of ['settings', 'settings/history', 'tags', 'tag-problems', 'runs'])
      assert.equal((await call(h, outsider, 'GET', `/api/projects/${project}/${path}`)).status, 404, path);
    assert.equal(
      (await call(h, outsider, 'PUT', `/api/projects/${project}/settings`, { base_version: 2, settings: SETTINGS })).status,
      404,
    );
  });

  it('lists the pages with missing required tags and puts them in the problem list', async () => {
    file = FileId.parse((await upload(h, admin, 1, 'page.png', PNG, { 'x-collection': project, 'x-living': 'no' })).body).file.id;
    const t = projects.tags.out.parse((await call(h, viewer, 'GET', `/api/projects/${project}/tags`)).body);
    assert.equal(t.may.edit, false);
    assert.equal(t.engine.connected, false);
    const pg = t.pages.find((p) => p.fileId === file);
    assert.deepEqual(
      pg?.missing.map((m) => m.tag),
      ['Name', 'Date'],
    );
    assert.match(pg?.missing[0]?.reason ?? '', /^Missing: /);
    const probs = projects.tagProblems.out.parse((await call(h, checker, 'GET', `/api/projects/${project}/tag-problems`)).body);
    assert.equal(probs.problems.filter((p) => p.fileId === file && p.kind === 'missing').length, 2);
  });

  it('checks rules on save, keeps the box and the settings version, and lets a Checker correct but not a Viewer', async () => {
    const save = (p: Person, tag: string, value: string, box: unknown = null) =>
      call(h, p, 'PUT', `/api/projects/${project}/tags`, { fileId: file, page: 1, tag, value, box });
    assert.equal((await save(viewer, 'Name', 'Mary')).status, 403);
    assert.equal((await save(checker, 'Nope', 'x')).status, 400);
    assert.equal((await save(checker, 'Name', 'Mary', { x: 0.9, y: 0.1, w: 0.2, h: 0.1 })).status, 400); // off the page
    const name = projects.saveTag.out.parse((await save(checker, 'Name', 'Mary Walsh', { x: 0.1, y: 0.2, w: 0.3, h: 0.05 })).body);
    assert.deepEqual(name.problems, []);
    assert.deepEqual(name.value?.box, { x: 0.1, y: 0.2, w: 0.3, h: 0.05 });
    assert.equal(name.value?.version, 2);
    const late = projects.saveTag.out.parse((await save(checker, 'Date', '2999-01-01')).body);
    assert.deepEqual(late.problems, ['This date is after today.', 'This date must be between 1800 and 1950.']);
    const entry = projects.saveTag.out.parse((await save(checker, 'Entry', '12-AB')).body);
    assert.deepEqual(entry.problems, ['This must look like 1 to 4 digits, then "/", then 2 letters.']);
    assert.deepEqual(projects.saveTag.out.parse((await save(checker, 'Entry', '12/AB')).body).problems, []);
    assert.deepEqual(projects.saveTag.out.parse((await save(checker, 'Parish', 'Dublin')).body).problems, [
      'This must be one of: Galway, Cork.',
    ]);
    const probs = projects.tagProblems.out.parse((await call(h, checker, 'GET', `/api/projects/${project}/tag-problems`)).body);
    assert.deepEqual(probs.problems.map((p) => `${p.kind}:${p.tag}`).sort(), ['rule:Date', 'rule:Date', 'rule:Parish']);
    // an empty value with no box takes it off again, and the required tag is missing once more
    assert.equal(projects.saveTag.out.parse((await save(checker, 'Name', '')).body).value, null);
    const t = projects.tags.out.parse((await call(h, checker, 'GET', `/api/projects/${project}/tags`)).body);
    assert.deepEqual(
      t.pages[0]?.missing.map((m) => m.tag),
      ['Name'],
    );
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='tag.saved' AND space_id=?", space));
  });

  it('starts the saved workflow by itself when a file arrives, with the settings version, and engine steps say Not connected', async () => {
    const wf = z.object({ workflow: z.object({ id: z.string() }) }).parse(
      (
        await call(h, admin, 'POST', '/api/studio/workflows', {
          name: 'Read and check',
          steps: [
            { id: 'up01', kind: 'upload' },
            { id: 'rd01', kind: 'read' },
            { id: 'rv01', kind: 'review' },
          ],
        })
      ).body,
    ).workflow.id;
    // off: nothing starts
    await upload(h, admin, 1, 'before.png', PNG, { 'x-collection': project, 'x-living': 'no' });
    assert.equal(projects.runs.out.parse((await call(h, viewer, 'GET', `/api/projects/${project}/runs`)).body).runs.length, 0);
    const other = '00000000-0000-4000-8000-000000000000';
    assert.equal(
      (
        await call(h, admin, 'PUT', `/api/projects/${project}/settings`, {
          base_version: 2,
          settings: { ...SETTINGS, auto_start: true, workflow_id: other },
        })
      ).status,
      400,
    );
    const on = projects.saveSettings.out.parse(
      (
        await call(h, admin, 'PUT', `/api/projects/${project}/settings`, {
          base_version: 2,
          settings: { ...SETTINGS, auto_start: true, workflow_id: wf },
        })
      ).body,
    );
    assert.equal(on.version, 3);
    assert.equal(on.workflowName, 'Read and check');
    await upload(h, operator, 1, 'arrived.png', PNG, { 'x-collection': project, 'x-living': 'no' });
    const runs = projects.runs.out.parse((await call(h, viewer, 'GET', `/api/projects/${project}/runs`)).body).runs;
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.status, 'queued');
    assert.equal(runs[0]?.trigger, 'auto');
    assert.equal(runs[0]?.settingsVersion, 3);
    assert.equal(runs[0]?.fileName, 'arrived.png');
    assert.deepEqual(
      runs[0]?.steps.map((s) => `${s.kind}:${s.state}`),
      ['upload:waiting', 'read:not_connected', 'review:waiting'],
    );
    // the same upload also put its page into the page run, waiting for the worker
    const pageRows = h.app.db.all<{ state: string }>(
      "SELECT d.state FROM doc_pages d JOIN files f ON f.id=d.file_id WHERE f.name='arrived.png'",
    );
    assert.deepEqual(
      pageRows.map((r) => r.state),
      ['uploaded'],
    );
    // an upload elsewhere starts nothing here
    await upload(h, admin, 1, 'loose.png', PNG, { 'x-living': 'no' });
    assert.equal(projects.runs.out.parse((await call(h, viewer, 'GET', `/api/projects/${project}/runs`)).body).runs.length, 1);
  });
});

describe('Project rules in plain words', () => {
  const date = { name: 'Date', type: 'date' as const, required: false };
  it('reads partial dates as the span they mean', () => {
    const rules = [{ tag: 'Date', kind: 'date_between' as const, from: '1900', to: '1900-06' }];
    assert.deepEqual(checkValue(date, rules, '1900', '2026-12-11'), []);
    assert.deepEqual(checkValue(date, rules, '1900-07-01', '2026-12-11'), ['This date must be between 1900 and 1900-06.']);
    assert.deepEqual(checkValue(date, [], '1900-02-30', '2026-12-11'), [
      'This is not a date. Write a year like 1901, or a full date like 1901-04-12.',
    ]);
    assert.deepEqual(checkValue(date, [{ tag: 'date', kind: 'required' }], ' ', '2026-12-11'), ['Missing: this tag must be filled in.']);
  });
  it('describes and checks a pattern, with fixed characters taken literally', () => {
    const parts = [
      { part: 'letters' as const, min: 1, max: 1 },
      { part: 'text' as const, text: '.*-' },
      { part: 'digits' as const, min: 3, max: 3 },
    ];
    assert.equal(patternWords(parts), '1 letter, then ".*-", then 3 digits');
    const def = { name: 'Ref', type: 'text' as const, required: false };
    assert.deepEqual(checkValue(def, [{ tag: 'Ref', kind: 'matches', parts }], 'B.*-123', '2026-12-11'), []);
    assert.equal(checkValue(def, [{ tag: 'Ref', kind: 'matches', parts }], 'Bxx123', '2026-12-11').length, 1);
    assert.deepEqual(checkValue({ name: 'N', type: 'number', required: false }, [], '12a', '2026-12-11'), ['This is not a number.']);
  });
});
