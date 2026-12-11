import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { projects, type ProjectSettings, type RunOut } from '../../shared/contract/projects.ts';
import type { Engine } from '../src/engine.ts';
import { tick } from '../src/pipeline.ts';
import { tickRuns } from '../src/runner.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string() }) });
const IdOut = z.object({ workflow: z.object({ id: z.string() }) });
const BASE: ProjectSettings = {
  languages: ['en'],
  target_language: 'en',
  doc_types: [],
  tags: [],
  rules: [],
  auto_start: true,
  workflow_id: null,
};
type StepIn = { id: string; kind: string; note?: string; when?: unknown };

/** A project in its own space whose workflow starts by itself when a file arrives. */
async function setup(h: Harness, steps: StepIn[]) {
  const space = newSpace(h);
  const admin = await person(h, space, 'Admin', 'Helen');
  const operator = await person(h, space, 'Operator', 'Marcus');
  const checker = await person(h, space, 'Checker', 'Priya');
  const wf = IdOut.parse((await call(h, admin, 'POST', '/api/studio/workflows', { name: 'Flow', steps })).body).workflow.id;
  const project = projects.create.out.parse(
    (await call(h, admin, 'POST', '/api/projects', { name: 'Letters', settings: { ...BASE, workflow_id: wf } })).body,
  ).project.id;
  return { space, admin, operator, checker, project };
}
const add = async (h: Harness, p: Person, project: string, name: string): Promise<string> =>
  FileId.parse((await upload(h, p, 1, name, PNG, { 'x-collection': project, 'x-living': 'no' })).body).file.id;
const runsOf = async (h: Harness, p: Person, project: string): Promise<RunOut[]> =>
  projects.runs.out.parse((await call(h, p, 'GET', `/api/projects/${project}/runs`)).body).runs;
const shape = (r: RunOut | undefined): string[] => (r?.steps ?? []).map((s) => `${s.kind}:${s.state}`);
/** One turn of both workers: the page run, then the workflow runs. */
async function turn(h: Harness): Promise<void> {
  while ((await tick(h.app)) > 0);
  tickRuns(h.app);
}
const notices = (h: Harness, user: string): number =>
  h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM notices WHERE user_id=? AND title LIKE 'Workflow%'", user)?.n ?? 0;

describe('Workflow runs move files through their steps', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());

  it('an upload starts a run; engine steps with no engine say Not connected; review waits; approve carries on to notify; done', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'rd01', kind: 'read' },
      { id: 'rv01', kind: 'review' },
      { id: 'nt01', kind: 'notify', note: 'Letters are ready' },
    ]);
    const file = await add(h, s.operator, s.project, 'letter.png');
    assert.equal((await runsOf(h, s.admin, s.project))[0]?.status, 'queued');
    await turn(h);
    let run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'waiting');
    assert.deepEqual(shape(run), ['upload:done', 'read:not_connected', 'review:person', 'notify:waiting']);
    assert.match(run?.steps[1]?.note ?? '', /Not connected: no engine is switched on, so nothing was read/);
    assert.equal(run?.steps[2]?.to, '/studio/review');
    assert.equal(notices(h, s.operator.id), 0);
    // waiting again does not write anything new
    assert.equal(tickRuns(h.app), 0);
    // one person types the page, a second approves it in the Review queue
    assert.equal((await call(h, s.operator, 'PUT', `/api/files/${file}/pages/1`, { text: 'Dear Mary' })).status, 200);
    assert.equal((await call(h, s.admin, 'POST', `/api/studio/files/${file}/pages/1/approve`, {})).status, 200);
    await turn(h);
    run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'done');
    assert.deepEqual(shape(run), ['upload:done', 'read:not_connected', 'review:done', 'notify:done']);
    // the lead (who added the files) is told, once
    assert.equal(notices(h, s.operator.id), 1);
    assert.match(run?.steps[3]?.note ?? '', /Told Marcus/);
    await turn(h);
    assert.equal(notices(h, s.operator.id), 1);
  });

  it('send back in Review stops the run as sent back', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'rv01', kind: 'review' },
      { id: 'nt01', kind: 'notify' },
    ]);
    const file = await add(h, s.operator, s.project, 'back.png');
    await turn(h);
    assert.equal((await runsOf(h, s.admin, s.project))[0]?.status, 'waiting');
    const back = await call(h, s.checker, 'POST', `/api/studio/files/${file}/pages/1/send-back`, { note: 'Too dark to read' });
    assert.equal(back.status, 200);
    await turn(h);
    const run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'sent_back');
    assert.deepEqual(shape(run), ['upload:done', 'review:sent_back', 'notify:waiting']);
    assert.match(run?.reason ?? '', /sent back by Priya: Too dark to read/);
    assert.equal(notices(h, s.operator.id), 0);
  });

  it('a condition on an unknown confidence takes the way that goes to a person, and says why', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'rd01', kind: 'read' },
      // when the reading is sure, skip straight to the export; otherwise a person checks it
      { id: 'cd01', kind: 'condition', when: { field: 'confidence', op: 'above', value: 80, yesTo: 'ex01' } },
      { id: 'rv01', kind: 'review' },
      { id: 'ex01', kind: 'export' },
    ]);
    await add(h, s.operator, s.project, 'unsure.png');
    await turn(h);
    const run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'waiting');
    assert.deepEqual(shape(run), ['upload:done', 'read:not_connected', 'condition:done', 'review:person', 'export:waiting']);
    assert.match(run?.steps[2]?.note ?? '', /is not known .* so it took the safe way, which goes to a person: step 4/);
  });

  it('an approval step asks in the requests list and goes on after a yes; Admins can stop a run; Run now starts files already there', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'ap01', kind: 'approval' },
      { id: 'ex01', kind: 'export' },
    ]);
    await add(h, s.operator, s.project, 'ask.png');
    await turn(h);
    let run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'waiting');
    const q = h.app.db.one<{ id: string; requester: string }>("SELECT id,requester FROM requests WHERE action='workflow.approve'");
    assert.equal(q?.requester, s.operator.id);
    assert.equal((await call(h, s.admin, 'POST', `/api/admin/requests/${q?.id}/decision`, { decision: 'approve' })).status, 200);
    await turn(h);
    run = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(run?.status, 'done');
    assert.deepEqual(shape(run), ['upload:done', 'approval:done', 'export:done']);
    assert.match(run?.steps[1]?.note ?? '', /Approved by Helen/);
    // the export step's PDF can be downloaded
    const pdf = await fetch(`${h.base}${run?.steps[2]?.to}`, { headers: { cookie: s.admin.cookie } });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='export.run' AND target='ask.png'"));

    // Run now: the file already there has no run going any more, so one more starts; a second press starts nothing
    const now1 = projects.runNow.out.parse((await call(h, s.operator, 'POST', `/api/projects/${s.project}/runs`, {})).body);
    assert.deepEqual(now1, { started: 1, going: 0 });
    const now2 = projects.runNow.out.parse((await call(h, s.operator, 'POST', `/api/projects/${s.project}/runs`, {})).body);
    assert.deepEqual(now2, { started: 0, going: 1 });
    const viewer = await person(h, s.space, 'Viewer', 'Tom');
    assert.equal((await call(h, viewer, 'POST', `/api/projects/${s.project}/runs`, {})).status, 403);
    await turn(h);
    const manual = (await runsOf(h, s.admin, s.project))[0];
    assert.equal(manual?.trigger, 'manual');
    assert.equal(manual?.status, 'waiting');
    // only an Admin stops it; the request it waited on is cancelled
    assert.equal((await call(h, s.operator, 'POST', `/api/projects/${s.project}/runs/${manual?.id}/stop`, {})).status, 403);
    const stopped = projects.stopRun.out.parse(
      (await call(h, s.admin, 'POST', `/api/projects/${s.project}/runs/${manual?.id}/stop`, {})).body,
    ).run;
    assert.equal(stopped.status, 'stopped');
    assert.deepEqual(shape(stopped), ['upload:done', 'approval:stopped', 'export:waiting']);
    assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM requests WHERE status='pending'")?.n, 0);
    assert.equal((await call(h, s.admin, 'POST', `/api/projects/${s.project}/runs/${manual?.id}/stop`, {})).status, 409);
    await turn(h);
    assert.equal((await runsOf(h, s.admin, s.project))[0]?.status, 'stopped');
  });

  it('a server that stops part way resumes at the step not yet recorded and never does a step twice', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'nt01', kind: 'notify' },
      { id: 'nt02', kind: 'notify' },
    ]);
    await add(h, s.operator, s.project, 'crash.png');
    const id = (await runsOf(h, s.admin, s.project))[0]?.id ?? '';
    // the server stops after the first notice is made but before the step is recorded: nothing of that step is kept
    tickRuns(h.app, { fault: (_r, step) => (step.id === 'nt01' ? new Error('power cut') : null) });
    let row = h.app.db.one<{ cursor: number; status: string }>('SELECT cursor,status FROM runs WHERE id=?', id);
    assert.deepEqual({ ...row }, { cursor: 1, status: 'running' });
    assert.equal(notices(h, s.operator.id), 0);
    // a worker that died holding the run: its lease must run out first
    h.app.db.run("UPDATE runs SET lease_owner='dead', lease_until=? WHERE id=?", h.app.clock() + 60_000, id);
    assert.equal(tickRuns(h.app), 0);
    h.app.db.run('UPDATE runs SET lease_until=? WHERE id=?', h.app.clock() - 1, id);
    assert.equal(tickRuns(h.app), 2);
    row = h.app.db.one<{ cursor: number; status: string }>('SELECT cursor,status FROM runs WHERE id=?', id);
    assert.equal(row?.status, 'done');
    // each notify step told the lead once; upload was recorded once
    assert.equal(notices(h, s.operator.id), 2);
    assert.equal(
      h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='run.running' AND detail LIKE ?", `%${id}%`)?.n,
      2,
    );
    tickRuns(h.app);
    assert.equal(notices(h, s.operator.id), 2);
  });
});

describe('Workflow runs with an engine connected', () => {
  let h: Harness;
  const engine: Engine = {
    name: 'test',
    connected: true,
    run: (req) => Promise.resolve(req.files[0] ? [{ fileId: req.files[0].id, page: 1, body: { text: 'Dear Mary', confidence: 0.5 } }] : []),
  };
  before(async () => {
    h = await start({}, { engine });
  });
  after(() => h.close());

  it('makes the feature job for the step, finishes with it, and a condition reads the confidence', async () => {
    const s = await setup(h, [
      { id: 'up01', kind: 'upload' },
      { id: 'rd01', kind: 'read' },
      { id: 'cd01', kind: 'condition', when: { field: 'confidence', op: 'below', value: 80, yesTo: 'rv01' } },
      { id: 'nt01', kind: 'notify' },
      { id: 'rv01', kind: 'review' },
    ]);
    await add(h, s.operator, s.project, 'read.png');
    tickRuns(h.app);
    let run = (await runsOf(h, s.admin, s.project))[0];
    assert.deepEqual(shape(run).slice(0, 2), ['upload:done', 'read:working']);
    const job = h.app.db.one<{ feature_no: number }>('SELECT feature_no FROM jobs WHERE feature_no=37');
    assert.equal(job?.feature_no, 37);
    await new Promise((r) => setTimeout(r, 20)); // the engine answers
    tickRuns(h.app);
    run = (await runsOf(h, s.admin, s.project))[0];
    assert.deepEqual(shape(run), ['upload:done', 'read:done', 'condition:done', 'notify:skipped', 'review:person']);
    assert.match(run?.steps[2]?.note ?? '', /\(50\) is below 80, so it went to step 5/);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM jobs WHERE feature_no=37')?.n, 1);
  });
});
