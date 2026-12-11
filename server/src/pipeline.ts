// The page worker (Module 1 Documents). Each page of a run moves one step at a time; only the steps that can really be done here
// do anything. Nothing is ever read by a model in this build, so no text is invented: a page with no text of its own waits for a person.
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { z } from 'zod';
import { DocPage, PAGE_STATE_WORDS, PageState, WORKING_STATES, type PageState as State } from '../../shared/contract/studio.ts';
import type { App } from './context.ts';
import { token } from './crypto.ts';
import { newId, now } from './db.ts';
import { filePath, type FileRow } from './files.ts';
import { pdfPageTexts } from './pdfText.ts';
import { currentSettings } from './projectSettings.ts';
import { checkValue } from '../../shared/projectRules.ts';
import { detect, isUtf8 } from './sniff.ts';
import { EngineBadOutput, EngineDown, keepResult, profileFor } from './restorer.ts';
import { RestoreOptions } from '../../shared/contract/restoration.ts';

export const LEASE_MS = 90_000;
/** Waits after a temporary problem: 10 seconds, 1 minute, 5 minutes. After the last one the page is failed. */
export const BACKOFF_MS = [10_000, 60_000, 300_000] as const;
export const RUN_FEATURE = 152; // Bulk processing

export interface DocPageRow {
  id: string;
  space_id: string;
  job_id: string;
  file_id: string;
  page: number;
  state: string;
  attempts: number;
  run_after: number;
  lease_until: number | null;
  lease_owner: string | null;
  reason: string;
  failed_step: string | null;
  not_cleaned: number;
  measured: string | null;
  source: string | null;
  blank: number;
  rule_failures: string;
  settings_version: string;
  created_by: string;
  updated: number;
}
interface Outcome {
  to: State;
  reason?: string;
  notCleaned?: boolean;
  measured?: 'engine' | 'browser' | 'not_measured';
  source?: 'person' | 'file_text';
  blank?: boolean;
  ruleFailures?: string[];
}
const WORKING = WORKING_STATES.map((s) => `'${s}'`).join(',');
/** States a person can still stop. */
export const CANCELLABLE: readonly State[] = [...WORKING_STATES, 'needs_review', 'ready', 'failed'];

const Strings = z.array(z.string()).catch([]);
const parseList = (raw: string): string[] => {
  try {
    return Strings.parse(JSON.parse(raw));
  } catch {
    return [];
  }
};
export function toDocPage(r: DocPageRow): DocPage {
  return {
    id: r.id,
    jobId: r.job_id,
    fileId: r.file_id,
    page: r.page,
    state: PageState.catch('failed').parse(r.state),
    reason: r.reason,
    attempts: r.attempts,
    retryAt: r.attempts > 0 && WORKING_STATES.some((s) => s === r.state) ? new Date(r.run_after).toISOString() : null,
    failedStep: PageState.nullable().catch(null).parse(r.failed_step),
    notCleaned: r.not_cleaned === 1,
    measured: r.measured === 'engine' || r.measured === 'browser' || r.measured === 'not_measured' ? r.measured : null,
    source: r.source === 'person' || r.source === 'file_text' ? r.source : null,
    blank: r.blank === 1,
    ruleFailures: parseList(r.rule_failures),
    settingsVersion: r.settings_version,
    updated: new Date(r.updated).toISOString(),
  };
}

// ---------------------------------------------------------------- project rules (from the per-project settings)

/**
 * What a page breaks of its project's rules, or null when the project has no tags or rules to check.
 * The same checks as the project's tag list: required tags that are empty, and tag values that break a rule.
 */
export function pageRuleFailures(app: App, collectionId: string | null, fileId: string, page: number): string[] | null {
  if (!collectionId) return null;
  const { settings: s } = currentSettings(app, collectionId);
  if (s.tags.length === 0) return null;
  const values = app.db.all<{ tag: string; value: string }>('SELECT tag,value FROM tag_values WHERE file_id=? AND page=?', fileId, page);
  const today = new Date(app.clock()).toISOString().slice(0, 10);
  const out: string[] = [];
  for (const t of s.tags) {
    const v = values.find((x) => x.tag.toLowerCase() === t.name.toLowerCase());
    const required = t.required || s.rules.some((r) => r.kind === 'required' && r.tag.toLowerCase() === t.name.toLowerCase());
    if (!v || v.value.trim() === '') {
      if (required) out.push(`${t.name}: missing`);
      continue;
    }
    for (const reason of checkValue(t, s.rules, v.value, today)) out.push(`${t.name}: ${reason}`);
  }
  return out;
}
/** The project's settings version a run uses ("none" outside a project or before anything is saved). */
export function settingsVersion(app: App, collectionId: string | null): string {
  if (!collectionId) return 'none';
  const v = currentSettings(app, collectionId).version;
  return v === 0 ? 'none' : String(v);
}

// ---------------------------------------------------------------- the steps

const NOT_READ =
  'Not connected: no reading engine is switched on, so nothing was read from this page. Type the text, then a second person approves it.';
const NOT_CLEANED = 'Not cleaned: the original was used. No restorer is connected.';
const RUN_OPTIONS = RestoreOptions.parse({});
let pdfCache: { id: string; texts: string[] } | null = null;

function readHead(path: string): Buffer {
  const fd = openSync(path, 'r');
  try {
    const b = Buffer.alloc(65536);
    return b.subarray(0, readSync(fd, b, 0, b.length, 0));
  } finally {
    closeSync(fd);
  }
}
const isMissing = (e: unknown): boolean => e instanceof Error && 'code' in e && e.code === 'ENOENT';

function transcriptOf(app: App, fileId: string, page: number): { text: string; state: string; by: string } | undefined {
  return app.db.one('SELECT text,state,by FROM transcripts WHERE file_id=? AND page=?', fileId, page);
}

function step(app: App, row: DocPageRow, f: FileRow | undefined): Outcome {
  const state = PageState.parse(row.state);
  if (state === 'uploaded') return { to: 'checking' };
  if (!f || f.status !== 'active') return { to: 'rejected', reason: 'The file was removed, so it was not opened.' };
  const path = filePath(app, f.space_id, f.id);
  switch (state) {
    case 'checking': {
      let head: Buffer;
      let size: number;
      try {
        head = readHead(path);
        size = statSync(path).size;
      } catch (e) {
        if (isMissing(e)) return { to: 'rejected', reason: 'The stored file cannot be found, so it was not opened.' };
        throw e; // anything else may pass: try again later
      }
      if (size !== f.size) return { to: 'rejected', reason: 'The stored file has changed since it was added, so it was not opened.' };
      const det = detect(head, (b) => isUtf8(b.length >= 65536 ? b.subarray(0, b.length - 4) : b));
      if (!det || det.mime !== f.mime) return { to: 'rejected', reason: 'The file is not what it says it is, so it was not opened.' };
      return { to: 'splitting' };
    }
    case 'splitting':
      return row.page >= 1 && row.page <= f.pages
        ? { to: 'evaluating' }
        : { to: 'rejected', reason: `The file has ${f.pages} ${f.pages === 1 ? 'page' : 'pages'}; this page is not in it.` };
    case 'reading': {
      const typed = transcriptOf(app, f.id, row.page);
      if (typed)
        return typed.text.trim() === ''
          ? { to: 'ready', blank: true, source: 'person', reason: 'Blank page: a person saved it with no words.' }
          : { to: 'extracting', source: 'person', reason: '' };
      let found: string | null = null;
      if (f.kind === 'text') found = readFileSync(path).toString('utf8');
      else if (f.ext === 'pdf') {
        if (pdfCache?.id !== f.id) pdfCache = { id: f.id, texts: pdfPageTexts(readFileSync(path)) };
        found = pdfCache.texts[row.page - 1] ?? '';
        if (found === '') found = null; // no text layer on this page: that says nothing about the page being blank
      }
      if (found === null) return { to: 'needs_review', reason: NOT_READ };
      if (found.trim() === '') return { to: 'ready', blank: true, reason: 'Blank page: the file has no words on it.' };
      const at = now();
      app.db.run(
        "INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,'draft',?,?) ON CONFLICT(file_id,page) DO NOTHING",
        f.id,
        row.page,
        f.space_id,
        found,
        row.created_by,
        at,
      );
      app.db.run(
        'INSERT INTO transcript_versions(file_id,page,space_id,text,by,at) VALUES(?,?,?,?,?,?)',
        f.id,
        row.page,
        f.space_id,
        found,
        row.created_by,
        at,
      );
      return { to: 'extracting', source: 'file_text', reason: '' };
    }
    case 'extracting':
      return { to: 'validating', reason: 'Names, dates and places: Not connected. No engine finds them yet.' };
    case 'validating': {
      const t = transcriptOf(app, f.id, row.page);
      const found = pageRuleFailures(app, f.collection_id, f.id, row.page);
      const failures = found ?? [];
      const noRules = found === null ? ' No project rules were checked: this project has no tags set.' : '';
      if (failures.length > 0)
        return { to: 'needs_review', ruleFailures: failures, reason: `Did not meet the project rules: ${failures.join(', ')}.` };
      if (t?.state === 'checked' && row.source === 'person')
        return { to: 'ready', ruleFailures: [], reason: `Checked by a person. Ready to approve.${noRules}` };
      return {
        to: 'needs_review',
        ruleFailures: [],
        reason:
          row.source === 'file_text'
            ? `Taken from the text inside the file. A person must check it.${noRules}`
            : `Typed by a person. A second person must check it.${noRules}`,
      };
    }
    default:
      throw new Error(`No step for ${state}`);
  }
}

/**
 * Evaluating and restoring call the Restorer interface (Module 3), which may be a service over the network, so they run outside the
 * database transaction. The original is never written to: a cleaned copy is kept beside it. An engine that is down keeps the original
 * and flags the page; it does not stop the run.
 */
async function engineStep(app: App, row: DocPageRow, f: FileRow | undefined): Promise<Outcome | null> {
  if ((row.state !== 'evaluating' && row.state !== 'restoring') || !f || f.status !== 'active') return null;
  const ref = { file_id: f.id, page: row.page, of: 'original' as const };
  const profile = profileFor(f.kind);
  if (row.state === 'evaluating') {
    try {
      const e = await app.restorer.evaluate(ref, profile, f.space_id);
      return { to: 'restoring', measured: e.score === null ? 'not_measured' : 'engine' };
    } catch (e) {
      if (e instanceof EngineDown || e instanceof EngineBadOutput) return { to: 'restoring', measured: 'not_measured' };
      throw e;
    }
  }
  let out;
  try {
    out = await app.restorer.restore(ref, profile, RUN_OPTIONS, f.space_id);
  } catch (e) {
    if (e instanceof EngineDown || e instanceof EngineBadOutput)
      return { to: 'reading', notCleaned: true, reason: `Not cleaned: ${e.message} The original was used.` };
    throw e;
  }
  if (app.restorer.engine.kind === 'stub') return { to: 'reading', notCleaned: true, reason: NOT_CLEANED };
  const { image, ...result } = out;
  await keepResult(app, {
    space: f.space_id,
    fileId: f.id,
    page: row.page,
    jobId: row.job_id,
    profile,
    source: 'pipeline',
    out: result,
    options: RUN_OPTIONS,
    image,
    review: null,
    by: row.created_by,
  });
  if (result.decision === 'enhanced')
    return {
      to: 'reading',
      notCleaned: false,
      reason: `${result.label}: a cleaned copy is kept beside the original. The original is unchanged.`,
    };
  if (result.decision === 'skipped') return { to: 'reading', notCleaned: false, reason: 'Good already: nothing was changed.' };
  return {
    to: 'reading',
    notCleaned: true,
    reason: `Not cleaned: ${result.report.reason || 'the copy was not better.'} The original was used.`,
  };
}

// ---------------------------------------------------------------- the loop

/** For tests: a problem to raise at a step instead of doing it (a stand-in for a disk or engine that is briefly away). */
export type Fault = (row: DocPageRow) => Error | null;

/**
 * Moves due pages one step each, until nothing is due or the limit is reached. A page is due when it is in a working state,
 * its wait is over and no live lease holds it. A lease left by a worker that stopped runs out after 90 seconds, then the page is taken over.
 * Returns how many steps were taken.
 */
export async function tick(app: App, o: { owner?: string; limit?: number; fault?: Fault } = {}): Promise<number> {
  const owner = o.owner ?? workerName;
  const limit = o.limit ?? 500;
  const jobs = new Set<string>();
  let done = 0;
  while (done < limit) {
    const t = app.clock();
    const row = app.db.one<DocPageRow>(
      `SELECT * FROM doc_pages WHERE state IN (${WORKING}) AND run_after<=? AND (lease_until IS NULL OR lease_until<=?) ORDER BY run_after, rowid LIMIT 1`,
      t,
      t,
    );
    if (!row) break;
    const took = app.db.run(
      'UPDATE doc_pages SET lease_until=?, lease_owner=? WHERE id=? AND state=? AND (lease_until IS NULL OR lease_until<=?)',
      t + LEASE_MS,
      owner,
      row.id,
      row.state,
      t,
    );
    done++;
    if (took === 0) continue;
    jobs.add(row.job_id);
    const f = app.db.one<FileRow>('SELECT * FROM files WHERE id=? AND space_id=?', row.file_id, row.space_id);
    try {
      const fault = o.fault?.(row);
      if (fault) throw fault;
      const early = await engineStep(app, row, f);
      app.db.tx(() => apply(app, row, owner, early ?? step(app, row, f)));
    } catch {
      // any problem at a step counts as temporary: wait and try again, and after the last wait stop the page
      const attempts = row.attempts + 1;
      const wait = BACKOFF_MS[attempts - 1];
      const words = PAGE_STATE_WORDS[PageState.parse(row.state)].toLowerCase();
      if (wait === undefined)
        app.db.run(
          "UPDATE doc_pages SET state='failed', failed_step=?, attempts=?, reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=? AND lease_owner=? AND state=?",
          row.state,
          attempts,
          `Stopped while ${words}: it went wrong ${attempts} times. Retry starts again at this step.`,
          app.clock(),
          row.id,
          owner,
          row.state,
        );
      else
        app.db.run(
          'UPDATE doc_pages SET attempts=?, run_after=?, reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=? AND lease_owner=? AND state=?',
          attempts,
          app.clock() + wait,
          `Something went wrong while ${words}. Trying again in ${wait >= 60_000 ? `${wait / 60_000} ${wait === 60_000 ? 'minute' : 'minutes'}` : `${wait / 1000} seconds`}.`,
          app.clock(),
          row.id,
          owner,
          row.state,
        );
    }
  }
  for (const j of jobs) refreshJob(app, j);
  return done;
}

function apply(app: App, row: DocPageRow, owner: string, r: Outcome): void {
  // the lease and the old state must still hold: a page cancelled meanwhile stays cancelled
  app.db.run(
    `UPDATE doc_pages SET state=?, reason=COALESCE(?,reason), attempts=0, run_after=?, lease_until=NULL, lease_owner=NULL, updated=?,
       not_cleaned=COALESCE(?,not_cleaned), measured=COALESCE(?,measured), source=COALESCE(?,source), blank=COALESCE(?,blank), rule_failures=COALESCE(?,rule_failures)
     WHERE id=? AND lease_owner=? AND state=?`,
    r.to,
    r.reason ?? null,
    app.clock(),
    app.clock(),
    r.notCleaned === undefined ? null : r.notCleaned ? 1 : 0,
    r.measured ?? null,
    r.source ?? null,
    r.blank === undefined ? null : r.blank ? 1 : 0,
    r.ruleFailures === undefined ? null : JSON.stringify(r.ruleFailures),
    row.id,
    owner,
    row.state,
  );
}

/** Keeps the batch's own status in step with its pages: running while any page is still being worked on, done after. */
export function refreshJob(app: App, jobId: string): void {
  const counts = app.db.all<{ state: string; n: number }>(
    'SELECT state, COUNT(*) AS n FROM doc_pages WHERE job_id=? GROUP BY state',
    jobId,
  );
  if (counts.length === 0) return;
  const working = counts.filter((c) => WORKING_STATES.some((s) => s === c.state)).reduce((n, c) => n + c.n, 0);
  const message = counts.map((c) => `${PAGE_STATE_WORDS[PageState.catch('failed').parse(c.state)]}: ${c.n}`).join(', ');
  app.db.run(
    "UPDATE jobs SET status=?, message=?, finished=CASE WHEN ?='done' THEN COALESCE(finished,?) ELSE NULL END WHERE id=?",
    working > 0 ? 'running' : 'done',
    message,
    working > 0 ? 'running' : 'done',
    now(),
    jobId,
  );
}

// ---------------------------------------------------------------- starting, stopping, retrying

/** Makes a batch with one row per page of each file. The worker picks them up on its next turn. */
export function startRun(app: App, o: { space: string; user: string; files: FileRow[] }): { jobId: string; pages: number } {
  const jobId = newId();
  const t = app.clock();
  let pages = 0;
  app.db.tx(() => {
    app.db.run(
      "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,?,?,'{}','running','',0,?,?)",
      jobId,
      o.space,
      RUN_FEATURE,
      JSON.stringify(o.files.map((f) => f.id)),
      o.user,
      now(),
    );
    const add = app.db.raw.prepare(
      "INSERT INTO doc_pages(id,space_id,job_id,file_id,page,state,run_after,settings_version,created_by,updated) VALUES(?,?,?,?,?,'uploaded',?,?,?,?)",
    );
    for (const f of o.files) {
      const version = settingsVersion(app, f.collection_id);
      for (let p = 1; p <= Math.max(1, f.pages); p++, pages++) add.run(newId(), o.space, jobId, f.id, p, t, version, o.user, t);
    }
    refreshJob(app, jobId);
  });
  return { jobId, pages };
}

export function cancelPages(app: App, space: string, jobId: string, pageIds: string[] | undefined, by: string): number {
  const states = CANCELLABLE.map((s) => `'${s}'`).join(',');
  const words = `Cancelled by ${app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', by)?.name ?? 'a person'}.`;
  const n = app.db.tx(() => {
    let changed = 0;
    const ids =
      pageIds ??
      app.db
        .all<{ id: string }>(`SELECT id FROM doc_pages WHERE job_id=? AND space_id=? AND state IN (${states})`, jobId, space)
        .map((r) => r.id);
    for (const id of ids)
      changed += app.db.run(
        `UPDATE doc_pages SET state='cancelled', reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=? AND job_id=? AND space_id=? AND state IN (${states})`,
        words,
        app.clock(),
        id,
        jobId,
        space,
      );
    return changed;
  });
  refreshJob(app, jobId);
  return n;
}

export function retryPages(app: App, space: string, jobId: string, pageIds: string[]): number {
  const n = app.db.tx(() =>
    pageIds.reduce(
      (changed, id) =>
        changed +
        app.db.run(
          "UPDATE doc_pages SET state=COALESCE(failed_step,'uploaded'), failed_step=NULL, attempts=0, run_after=?, reason='', updated=? WHERE id=? AND job_id=? AND space_id=? AND state='failed'",
          app.clock(),
          app.clock(),
          id,
          jobId,
          space,
        ),
      0,
    ),
  );
  refreshJob(app, jobId);
  return n;
}

/** The newest run of each page of a file. */
export function latestSteps(app: App, fileId: string): DocPage[] {
  return app.db
    .all<DocPageRow>(
      'SELECT d.* FROM doc_pages d WHERE d.file_id=? AND d.rowid=(SELECT x.rowid FROM doc_pages x WHERE x.file_id=d.file_id AND x.page=d.page ORDER BY x.rowid DESC LIMIT 1) ORDER BY d.page',
      fileId,
    )
    .map(toDocPage);
}
export function latestRow(app: App, space: string, fileId: string, page: number): DocPageRow | undefined {
  return app.db.one<DocPageRow>(
    'SELECT * FROM doc_pages WHERE space_id=? AND file_id=? AND page=? ORDER BY rowid DESC LIMIT 1',
    space,
    fileId,
    page,
  );
}

/** Approved pages of these files become exported. */
export function markExported(app: App, space: string, fileIds: Iterable<string>): void {
  const jobs = new Set<string>();
  for (const id of fileIds)
    for (const r of app.db.all<{ job_id: string }>(
      "UPDATE doc_pages SET state='exported', updated=? WHERE space_id=? AND file_id=? AND state='approved' RETURNING job_id",
      app.clock(),
      space,
      id,
    ))
      jobs.add(r.job_id);
  for (const j of jobs) refreshJob(app, j);
}

const workerName = `w-${process.pid}-${token(6)}`;
/** Runs the worker in the server every two seconds. Returns a stop function. */
export function startWorker(app: App, every = 2000): () => void {
  let busy = false; // a turn that waits on the restorer must finish before the next one starts
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    tick(app)
      .catch((e: unknown) =>
        console.error(JSON.stringify({ msg: 'page worker problem', error: e instanceof Error ? e.message : 'unknown' })),
      )
      .finally(() => (busy = false));
  }, every);
  timer.unref();
  return () => clearInterval(timer);
}
