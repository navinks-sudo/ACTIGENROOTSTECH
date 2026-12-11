// The run worker: moves saved Studio workflows along, one step at a time per run. Each step's state is written in the same transaction as
// what the step did (a notice, a request, a job, a page run), so a server that stops part way never does a step twice: the next turn starts
// at the step that was not written yet. A lease marks the run a worker holds; one left by a stopped worker runs out and is taken over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { RunStep, type RunOut } from '../../shared/contract/projects.ts';
import { StepWhen } from '../../shared/contract/studio2.ts';
import { audit } from './audit.ts';
import type { App } from './context.ts';
import { token } from './crypto.ts';
import { newId, now } from './db.ts';
import type { FileRow } from './files.ts';
import { notify } from './notices.ts';
import { latestSteps, markExported, startRun } from './pipeline.ts';
import { startJob } from './routes/features.ts';
import { typedPagesPdf } from './studioExport.ts';

export const RUN_LEASE_MS = 60_000;
/** A condition may send a run back to an earlier step; after this many steps the run is stopped instead of going round for ever. */
const MAX_HOPS = 200;
const ACTIVE = "('queued','running','waiting')";
/** The feature job each engine step makes: Page cleaner, Handwriting reader, Facts finder, Face finder. */
export const ENGINE_FEATURE: Record<string, number> = { restore: 14, read: 37, tags: 53, faces: 77 };
const DONE_WORDS: Record<string, string> = { restore: 'cleaned', read: 'read', tags: 'found', faces: 'found' };
const PERSON_KINDS = new Set(['review', 'approval']);
const REVIEW_PATH = '/studio/review';
const APPROVAL_FEATURE = 152; // Bulk processing: an approval step asks under it
const APPROVAL_ACTION = 'workflow.approve'; // not an action any guard checks, so a yes here opens nothing else

export const StoredStep = RunStep.extend({
  memo: z.string().default(''),
  when: StepWhen.nullable().default(null),
  ref: z.string().nullable().default(null),
});
type Step = z.infer<typeof StoredStep>;
export const parseSteps = (raw: string): Step[] => {
  try {
    return z.array(StoredStep).catch([]).parse(JSON.parse(raw));
  } catch {
    return [];
  }
};

export interface RunRow {
  id: string;
  space_id: string;
  collection_id: string;
  workflow_id: string | null;
  workflow_name: string;
  settings_version: number;
  status: string;
  trigger: string;
  file_id: string | null;
  steps: string;
  created_by: string;
  created: string;
  cursor: number;
  hops: number;
  reason: string;
  lease_until: number | null;
  lease_owner: string | null;
}

type Status = RunOut['status'];
interface Outcome {
  state: Step['state'];
  note: string;
  to?: string;
  ref?: string | null;
  /** Go on to the next step (or to `jump`); otherwise the run stays at this step with `status`. */
  next: boolean;
  jump?: number;
  status?: Status;
}

const nameOf = (app: App, id: string | null): string =>
  (id ? app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name : undefined) ?? 'Someone';
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** How sure the reading of a file was, 0 to 100, from the engine's reading results; null when nothing was read by an engine. */
function confidenceOf(app: App, fileId: string): number | null {
  const found = app.db
    .all<{ body: string }>("SELECT body FROM results WHERE file_id=? AND feature_no=37 AND source='engine'", fileId)
    .map((r) => z.object({ confidence: z.number().min(0).max(100) }).safeParse(JSON.parse(r.body)))
    .flatMap((p) => (p.success ? [p.data.confidence <= 1 ? p.data.confidence * 100 : p.data.confidence] : []));
  return found.length === 0 ? null : Math.min(...found);
}

/** Steps from `from` until a person is asked (review or approval), or Infinity when that way never reaches one. */
function toPerson(steps: Step[], from: number): number {
  for (let i = from; i < steps.length; i++) if (PERSON_KINDS.has(steps[i]?.kind ?? '')) return i - from;
  return Infinity;
}

/** The person who added most files to the project (its lead), or the space's Admins when there is none. */
function leadOrAdmins(app: App, space: string, project: string): { id: string; name: string }[] {
  const lead = app.db.one<{ id: string; name: string }>(
    "SELECT u.id,u.name FROM files f JOIN users u ON u.id=f.uploaded_by WHERE f.collection_id=? AND f.space_id=? AND f.status='active' AND u.space_id=? AND u.status='active' GROUP BY u.id ORDER BY COUNT(*) DESC, MIN(f.created) LIMIT 1",
    project,
    space,
    space,
  );
  if (lead) return [lead];
  return app.db.all("SELECT id,name FROM users WHERE space_id=? AND role='Admin' AND status='active' ORDER BY name", space);
}

/** Does (or checks on) one step. Runs inside the transaction that records its outcome. `after` collects what may only start once that is committed. */
function doStep(app: App, run: RunRow, steps: Step[], i: number, f: FileRow | undefined, after: (() => void)[]): Outcome {
  const s = steps[i];
  if (!s) return { state: 'failed', note: 'This step is missing.', next: false, status: 'failed' };
  const gone: Outcome = { state: 'stopped', note: 'The file was removed, so the run stopped here.', next: false, status: 'stopped' };
  switch (s.kind) {
    case 'upload':
      return f ? { state: 'done', note: 'The file is in the project.', next: true } : gone;

    case 'restore':
    case 'read':
    case 'tags':
    case 'faces': {
      if (!f) return gone;
      if (s.ref) {
        const job = app.db.one<{ status: string; message: string }>('SELECT status,message FROM jobs WHERE id=?', s.ref);
        if (!job) return { state: 'failed', note: 'Its job is missing.', next: false, status: 'failed' };
        if (job.status === 'queued' || job.status === 'running')
          return { state: 'working', note: 'Working: the engine is on it.', ref: s.ref, next: false, status: 'running' };
        if (job.status === 'done') {
          const n = app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM results WHERE job_id=?', s.ref)?.n ?? 0;
          return {
            state: 'done',
            note: `Done: ${plural(n, 'result')} made, kept as drafts for a person to check.`,
            ref: s.ref,
            next: true,
          };
        }
        if (job.status === 'not_connected')
          return { state: 'not_connected', note: 'Not connected: the engine went away, so nothing was made.', ref: s.ref, next: true };
        return { state: 'failed', note: job.message || 'The engine could not finish.', ref: s.ref, next: false, status: 'failed' };
      }
      if (!app.engine.connected)
        return {
          state: 'not_connected',
          note: `Not connected: no engine is switched on, so nothing was ${DONE_WORDS[s.kind] ?? 'done'}. Nothing was made up; the run carried on.`,
          next: true,
        };
      const role = app.db.one<{ role: string }>('SELECT role FROM users WHERE id=?', run.created_by)?.role ?? 'Operator';
      const job = startJob(app, {
        space: run.space_id,
        user: run.created_by,
        role,
        no: ENGINE_FEATURE[s.kind] ?? 37,
        files: [f],
        options: {},
        limited: null,
        rid: `run:${run.id}`,
      });
      after.push(job.go);
      return { state: 'working', note: 'Sent to the engine.', ref: job.id, next: false, status: 'running' };
    }

    case 'review': {
      if (!f) return gone;
      let pages = latestSteps(app, f.id);
      if (pages.length === 0) {
        // the file's pages have not been through a page run yet (a run started by hand): put them in one, so they reach the Review queue
        startRun(app, { space: run.space_id, user: run.created_by, files: [f] });
        pages = latestSteps(app, f.id);
      }
      const ended = pages.find((p) => p.state === 'cancelled' || p.state === 'rejected');
      if (ended)
        return {
          state: 'stopped',
          note: `Page ${ended.page} was ${ended.state}${ended.reason ? `: ${ended.reason}` : '.'}`,
          next: false,
          status: 'stopped',
        };
      const approved = pages.filter((p) => p.state === 'approved' || p.state === 'exported').length;
      if (approved === pages.length) return { state: 'done', note: `Approved by a person (${plural(approved, 'page')}).`, next: true };
      const failed = pages.find((p) => p.state === 'failed');
      return {
        state: 'person',
        note: failed
          ? `Page ${failed.page} stopped in its page run. Retry it, then it waits in the Review queue.`
          : `Waiting in the Review queue: ${approved} of ${plural(pages.length, 'page')} approved.`,
        to: REVIEW_PATH,
        next: false,
        status: 'waiting',
      };
    }

    case 'approval': {
      if (s.ref) {
        const q = app.db.one<{ status: string; decided_by: string | null }>('SELECT status,decided_by FROM requests WHERE id=?', s.ref);
        const st = q?.status ?? 'cancelled';
        if (st === 'pending') return { state: 'person', note: s.note, to: REVIEW_PATH, ref: s.ref, next: false, status: 'waiting' };
        if (st === 'approved') return { state: 'done', note: `Approved by ${nameOf(app, q?.decided_by ?? null)}.`, ref: s.ref, next: true };
        if (st === 'declined')
          return {
            state: 'sent_back',
            note: `Declined by ${nameOf(app, q?.decided_by ?? null)}.`,
            ref: s.ref,
            next: false,
            status: 'sent_back',
          };
        return { state: 'stopped', note: `The request was ${st}.`, ref: s.ref, next: false, status: 'stopped' };
      }
      const id = newId();
      app.db.run(
        "INSERT INTO requests(id,space_id,kind,requester,feature_no,action,reason,status,created) VALUES(?,?,'action',?,?,?,?,'pending',?)",
        id,
        run.space_id,
        run.created_by,
        APPROVAL_FEATURE,
        APPROVAL_ACTION,
        `Workflow "${run.workflow_name}"${f ? ` for ${f.name}` : ''} asks for a yes before it goes on.${s.memo ? ` ${s.memo}` : ''}`.slice(
          0,
          500,
        ),
        now(),
      );
      return {
        state: 'person',
        note: 'Waiting for an Admin to say yes in the Review queue.',
        to: REVIEW_PATH,
        ref: id,
        next: false,
        status: 'waiting',
      };
    }

    case 'condition': {
      const w = s.when;
      if (!w) return { state: 'done', note: 'No condition was set, so it carried on.', next: true };
      const target = w.yesTo ? steps.findIndex((x) => x.id === w.yesTo) : -1;
      const yes = target >= 0 ? target : i + 1;
      const where = (k: number): string => (k >= steps.length ? 'the end' : `step ${k + 1}`);
      const value = w.field === 'pages' ? (f?.pages ?? null) : f ? confidenceOf(app, f.id) : null;
      const words = w.field === 'pages' ? 'The number of pages' : 'How sure the reading was';
      if (value === null) {
        // unknown: take whichever way reaches a person sooner (the yes way when both do)
        const toYes = toPerson(steps, yes);
        const toNo = toPerson(steps, i + 1);
        const pick = toYes <= toNo ? yes : i + 1;
        const why = w.field === 'confidence' ? 'is not known (nothing was read by an engine)' : 'is not known (the file was removed)';
        return {
          state: 'done',
          note:
            toYes === Infinity && toNo === Infinity
              ? `${words} ${why}, and neither way goes to a person, so it carried on.`
              : `${words} ${why}, so it took the safe way, which goes to a person: ${where(pick)}.`,
          next: true,
          jump: pick,
        };
      }
      const holds = w.op === 'below' ? value < w.value : value > w.value;
      const shown = Math.round(value * 10) / 10;
      return {
        state: 'done',
        note: holds
          ? `${words} (${shown}) is ${w.op} ${w.value}, so it went to ${where(yes)}.`
          : `${words} (${shown}) is not ${w.op} ${w.value}, so it carried on.`,
        next: true,
        jump: holds ? yes : i + 1,
      };
    }

    case 'export': {
      if (!f) return gone;
      if (f.living !== 'no' && f.living !== 'opened')
        return {
          state: 'skipped',
          note: 'Left out: this file might show someone alive. An Admin can export it from the project.',
          next: true,
        };
      const pages = app.db
        .all<{ page: number; text: string; state: string }>('SELECT page,text,state FROM transcripts WHERE file_id=? ORDER BY page', f.id)
        .map((t) => ({ page: t.page, text: t.text, state: t.state === 'checked' ? ('checked' as const) : ('draft' as const) }));
      const project = app.db.one<{ name: string }>('SELECT name FROM collections WHERE id=?', run.collection_id)?.name ?? 'Project';
      const space = app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', run.space_id)?.name ?? 'your space';
      const bytes = typedPagesPdf({
        title: project,
        space,
        madeOn: now(),
        files: [{ name: f.name, pages }],
        withoutWords: pages.length === 0 ? 1 : 0,
      });
      // written again in full if the step is retried, so a retry leaves one copy
      mkdirSync(runExportDir(app), { recursive: true });
      writeFileSync(runExportPath(app, run.id, s.id), bytes);
      markExported(app, run.space_id, [f.id]);
      audit(app.db, {
        space: run.space_id,
        actor: null,
        role: null,
        action: 'export.run',
        target: f.name,
        detail: { run: run.id, pages: pages.length },
      });
      return {
        state: 'done',
        note: `A PDF of the typed pages was made (${plural(pages.length, 'page')}). Approved pages are marked exported.`,
        to: `/api/projects/${run.collection_id}/runs/${run.id}/export/${s.id}`,
        next: true,
      };
    }

    case 'notify': {
      const who = leadOrAdmins(app, run.space_id, run.collection_id);
      for (const u of who)
        notify(app, {
          space: run.space_id,
          user: u.id,
          kind: 'info',
          title: `Workflow "${run.workflow_name}" reached Tell someone${f ? ` for ${f.name}` : ''}`,
          body: s.memo,
          to: `/studio/projects/${run.collection_id}`,
          action: 'Open the project',
        });
      return {
        state: 'done',
        note:
          who.length === 0
            ? 'Nobody to tell: the project has no lead and the space no Admin.'
            : `Told ${who.map((u) => u.name).join(', ')}.`,
        next: true,
      };
    }
    default:
      return { state: 'skipped', note: 'This kind of step is not known here, so it was passed over.', next: true };
  }
}

export const runExportDir = (app: App): string => join(app.cfg.dataDir, 'run-exports');
export const runExportPath = (app: App, runId: string, stepId: string): string =>
  join(runExportDir(app), `${runId}-${stepId.replace(/[^a-z0-9]/g, '')}.pdf`);

/** For tests: a problem to raise after a step did its work but before it is recorded (a stand-in for the server stopping there). */
export type RunFault = (run: RunRow, step: Step) => Error | null;

/** Takes one step of a run the worker holds. True when the run can go straight on to its next step. */
function advance(app: App, runId: string, owner: string, fault?: RunFault): boolean {
  const after: (() => void)[] = [];
  const more = app.db.tx(() => {
    const run = app.db.one<RunRow>(`SELECT * FROM runs WHERE id=? AND lease_owner=? AND status IN ${ACTIVE}`, runId, owner);
    if (!run) return false;
    const steps = parseSteps(run.steps);
    const finish = (status: Status, reason: string, list: Step[], cursor: number): void => {
      app.db.run(
        'UPDATE runs SET status=?, reason=?, steps=?, cursor=?, hops=hops+1, updated=? WHERE id=? AND lease_owner=?',
        status,
        reason,
        JSON.stringify(list),
        cursor,
        now(),
        run.id,
        owner,
      );
      audit(app.db, {
        space: run.space_id,
        actor: null,
        role: null,
        action: `run.${status}`,
        target: run.workflow_name,
        detail: { run: run.id, at: cursor },
      });
    };
    if (run.cursor >= steps.length) {
      finish('done', 'Every step is finished.', steps, run.cursor);
      return false;
    }
    if (run.hops >= MAX_HOPS) {
      finish('stopped', `Stopped after ${MAX_HOPS} steps: a condition kept sending it round.`, steps, run.cursor);
      return false;
    }
    const f = run.file_id
      ? app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", run.file_id, run.space_id)
      : undefined;
    const i = run.cursor;
    const was = steps[i];
    const o = doStep(app, run, steps, i, f, after);
    const problem = was ? fault?.(run, was) : null;
    if (problem) throw problem;
    const list = steps.map((x, k) => (k === i ? { ...x, state: o.state, note: o.note, to: o.to ?? '', ref: o.ref ?? x.ref } : x));
    if (!o.next) {
      const status = o.status ?? 'running';
      const same = was?.state === o.state && was.note === o.note && run.status === status;
      if (same) return false; // still waiting, nothing new: nothing is written
      finish(status, o.note, list, i);
      return false;
    }
    let to = o.jump ?? i + 1;
    if (to < 0) to = i + 1;
    // steps a condition went past are marked so; a jump back starts those steps again
    const marked =
      to > i + 1
        ? list.map((x, k) => (k > i && k < to ? { ...x, state: 'skipped' as const, note: 'Passed over by the condition.', to: '' } : x))
        : to <= i
          ? list.map((x, k) => (k >= to && k <= i && k !== i ? { ...x, state: 'waiting' as const, note: '', to: '', ref: null } : x))
          : list;
    if (to >= steps.length) {
      finish('done', 'Every step is finished.', marked, to);
      return false;
    }
    finish('running', o.note, marked, to);
    return true;
  });
  for (const go of after) go();
  return more;
}

const workerName = `r-${process.pid}-${token(6)}`;

/**
 * Moves every run that is going, as far as it can go now: queued, running, or waiting for a person (checked again each turn).
 * `limit` caps the steps taken in one turn. Returns how many steps were written.
 */
export function tickRuns(app: App, o: { owner?: string; limit?: number; fault?: RunFault } = {}): number {
  const owner = o.owner ?? workerName;
  let budget = o.limit ?? 500;
  let steps = 0;
  const t = app.clock();
  // shortcut: runs waiting for a person are looked at again every turn (200 at most); wake them from the approve and decide routes when there are thousands.
  const due = app.db.all<{ id: string; hops: number }>(
    `SELECT id,hops FROM runs WHERE status IN ${ACTIVE} AND (lease_until IS NULL OR lease_until<=?) ORDER BY created LIMIT 200`,
    t,
  );
  for (const r of due) {
    if (budget <= 0) break;
    const took = app.db.run(
      `UPDATE runs SET lease_until=?, lease_owner=? WHERE id=? AND status IN ${ACTIVE} AND (lease_until IS NULL OR lease_until<=?)`,
      t + RUN_LEASE_MS,
      owner,
      r.id,
      t,
    );
    if (took === 0) continue;
    try {
      while (budget-- > 0 && advance(app, r.id, owner, o.fault));
    } catch (e) {
      // a problem at a step leaves the run where it was; the next turn tries the same step again
      console.error(JSON.stringify({ msg: 'run worker problem', run: r.id, error: e instanceof Error ? e.message : 'unknown' }));
    } finally {
      app.db.run('UPDATE runs SET lease_until=NULL, lease_owner=NULL WHERE id=? AND lease_owner=?', r.id, owner);
    }
    steps += (app.db.one<{ hops: number }>('SELECT hops FROM runs WHERE id=?', r.id)?.hops ?? r.hops) - r.hops;
  }
  return steps;
}

/** Runs the run worker in the server every two seconds. Returns a stop function. */
export function startRunWorker(app: App, every = 2000): () => void {
  const timer = setInterval(() => {
    try {
      tickRuns(app);
    } catch (e) {
      console.error(JSON.stringify({ msg: 'run worker problem', error: e instanceof Error ? e.message : 'unknown' }));
    }
  }, every);
  timer.unref();
  return () => clearInterval(timer);
}

/** A checker sent a page of this file back: a run waiting on it in Review stops there as sent back. Called inside the send-back transaction. */
export function sendBackRuns(app: App, space: string, fileId: string, page: number, note: string, by: string): void {
  for (const run of app.db.all<RunRow>("SELECT * FROM runs WHERE space_id=? AND file_id=? AND status='waiting'", space, fileId)) {
    const steps = parseSteps(run.steps);
    const s = steps[run.cursor];
    if (s?.kind !== 'review') continue;
    const words = `Page ${page} was sent back by ${nameOf(app, by)}: ${note}`;
    app.db.run(
      "UPDATE runs SET status='sent_back', reason=?, steps=?, updated=? WHERE id=? AND status='waiting'",
      words,
      JSON.stringify(steps.map((x, k) => (k === run.cursor ? { ...x, state: 'sent_back' as const, note: words } : x))),
      now(),
      run.id,
    );
    audit(app.db, { space, actor: by, role: null, action: 'run.sent_back', target: run.workflow_name, detail: { run: run.id, page } });
  }
}

/** An Admin stops a run that is still going. A request it was waiting on is cancelled. False when it had already ended. */
export function stopRun(app: App, space: string, runId: string, by: string, role: string, rid: string): boolean {
  return app.db.tx(() => {
    const run = app.db.one<RunRow>(`SELECT * FROM runs WHERE id=? AND space_id=? AND status IN ${ACTIVE}`, runId, space);
    if (!run) return false;
    const steps = parseSteps(run.steps);
    const s = steps[run.cursor];
    const words = `Stopped by ${nameOf(app, by)}.`;
    if (s?.kind === 'approval' && s.ref) app.db.run("UPDATE requests SET status='cancelled' WHERE id=? AND status='pending'", s.ref);
    app.db.run(
      "UPDATE runs SET status='stopped', reason=?, steps=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=?",
      words,
      JSON.stringify(steps.map((x, k) => (k === run.cursor ? { ...x, state: 'stopped' as const, note: words } : x))),
      now(),
      run.id,
    );
    audit(app.db, {
      space,
      actor: by,
      role,
      action: 'run.stopped',
      target: run.workflow_name,
      detail: { run: run.id, at: run.cursor },
      rid,
    });
    return true;
  });
}
