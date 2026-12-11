import { Options, Price, ResultBody, features, type FeatureCard, type Job, type Result } from '../../../shared/contract/features.ts';
import { ACTIONS, Id, type Action } from '../../../shared/schema.ts';
import { audit } from '../audit.ts';
import { decideFeature, familyOff, featureLevel, outcomeFor, type Actor } from '../authz.ts';
import { FAMILY_FEATURES, FAMILY_KEY } from '../../../shared/familyFeatures.ts';
import type { App } from '../context.ts';
import { hold, personalLimit, release, settle } from '../credits.ts';
import { newId, now } from '../db.ts';
import type { FileRow } from '../files.ts';
import { HttpError } from '../http.ts';
import { limitFor } from '../limits.ts';
import { hidesLiving } from '../privacy.ts';
import type { Routes } from '../router.ts';
import { z } from 'zod';

interface FeatureRow {
  no: number;
  name: string;
  title: string;
  subtitle: string;
  module: string;
  area: string;
  tag: 'Ready' | 'Preview' | 'Later';
  class_key: string;
  class_label: string;
  route: string;
  s11: string;
  s12: string;
  s13: string;
  archetype: string;
  component: string;
  ai: number;
  status: 'built' | 'built_except_ai' | 'not_built';
  status_note: string;
}
const FEATURE_SQL =
  'SELECT f.no,f.name,f.title,f.subtitle,f.module,f.area,f.tag,f.class_key,c.label AS class_label,f.route,f.s11,f.s12,f.s13,f.archetype,f.component,f.ai,f.status,f.status_note FROM features f JOIN classes c ON c.key=f.class_key';

export function card(app: App, a: Actor, f: FeatureRow): FeatureCard {
  const { level, detail } = featureLevel(app, a, f.no);
  return {
    no: f.no,
    name: f.name,
    title: f.title,
    subtitle: f.subtitle,
    module: f.module,
    area: f.area,
    tag: f.tag,
    classKey: f.class_key,
    classLabel: f.class_label,
    route: f.route,
    s11: f.s11,
    s12: f.s12,
    s13: f.s13,
    archetype: f.archetype,
    component: f.component,
    ai: !!f.ai,
    status: f.status,
    statusNote: f.status_note,
    level,
    levelDetail: detail,
  };
}
export const featureRow = (app: App, no: number): FeatureRow => {
  const f = app.db.one<FeatureRow>(`${FEATURE_SQL} WHERE f.no=?`, no);
  if (!f) throw new HttpError(404, 'Not found.', 'not_found');
  return f;
};
/** Whether this role may see a file. Files that might show a living person stay hidden from the roles listed in the privacy setting until the Admin opens them. */
/**
 * Whether this person may see a file: not a file that might show a living person (unless the Admin opened it), and not in a collection that has a list of people unless they are on it.
 * Pass the collection id and the living flag of the file.
 */
export function fileVisible(app: App, a: Actor, f: { living: string; collection_id?: string | null }): boolean {
  if (hidesLiving(app, a) && f.living !== 'no' && f.living !== 'opened') return false;
  if (
    f.collection_id &&
    a.baseRole !== 'Admin' &&
    app.db.one('SELECT 1 AS x FROM collection_access WHERE collection_id=?', f.collection_id)
  ) {
    const mine = app.db.one<{ level: string }>(
      'SELECT level FROM collection_access WHERE collection_id=? AND user_id=?',
      f.collection_id,
      a.user.id,
    );
    return !!mine && mine.level !== 'Hidden';
  }
  return true;
}

interface JobRow {
  id: string;
  feature_no: number;
  status: string;
  message: string;
  file_ids: string;
  options: string;
  credits: number;
  created: string;
  finished: string | null;
}
const toJob = (row: JobRow): Job => ({
  id: row.id,
  featureNo: row.feature_no,
  status:
    row.status === 'not_connected' || row.status === 'queued' || row.status === 'running' || row.status === 'done' ? row.status : 'failed',
  message: row.message,
  fileIds: z.array(Id).parse(JSON.parse(row.file_ids)),
  options: Options.parse(JSON.parse(row.options)),
  credits: row.credits,
  limited: /^limited:/.test(row.message),
  created: row.created,
  finished: row.finished,
});
interface ResultRow {
  id: string;
  feature_no: number;
  file_id: string | null;
  page: number;
  body: string;
  source: 'engine' | 'person';
  state: 'draft' | 'accepted' | 'rejected';
  created_by: string;
  decided_by: string | null;
  created: string;
}
const toResult = (r: ResultRow): Result => ({
  id: r.id,
  featureNo: r.feature_no,
  fileId: r.file_id,
  page: r.page,
  body: ResultBody.parse(JSON.parse(r.body)),
  source: r.source,
  state: r.state,
  createdBy: r.created_by,
  decidedBy: r.decided_by,
  created: r.created,
});

/** Credits a piece of work would use, from the price table. Tapes and films are charged by the minute the engine measures, so they have no estimate. */
export function estimate(app: App, files: Pick<FileRow, 'kind' | 'pages'>[]): number {
  const price = (kind: string): number =>
    app.db.one<{ credits: number }>('SELECT credits FROM credit_prices WHERE kind=?', kind)?.credits ?? 0;
  return files.reduce((n, f) => n + (f.kind === 'paper' ? price('paper') * f.pages : f.kind === 'photo' ? price('photo') : 0), 0);
}

export function featureRoutes(r: Routes): void {
  r.add(features.list, { guard: { self: true } }, async (c) => {
    const rows = c.app.db.all<FeatureRow>(`${FEATURE_SQL} ORDER BY f.no`);
    const counts = { built: 0, built_except_ai: 0, not_built: 0, total: rows.length };
    for (const f of rows) counts[f.status]++;
    return { features: rows.map((f) => card(c.app, c.actor, f)), counts };
  });

  r.add(features.detail, { guard: { feature: 'n', action: 'view' } }, async (c) => {
    const { app } = c;
    const no = Number(c.params.n);
    const f = featureRow(app, no);
    const full = app.db.one<{ endpoints: string; spec: string; studio: string }>(
      'SELECT endpoints,spec,studio FROM features WHERE no=?',
      no,
    );
    const spec = z
      .object({ blocks: z.array(z.looseObject({ t: z.string() })), wrong: z.array(z.string()) })
      .parse(JSON.parse(full?.spec ?? '{}'));
    const studio = z
      .object({ title: z.string(), subtitle: z.string(), blocks: z.array(z.looseObject({ t: z.string() })) })
      .safeParse(JSON.parse(full?.studio ?? '{}'));
    const cls = app.db.one<{ label: string; approver: string; audited: string; private_rule: string }>(
      'SELECT label,approver,audited,private_rule FROM classes WHERE key=?',
      f.class_key,
    );
    const can: Record<Action, 'allow' | 'limited' | 'request' | 'deny'> = {
      view: 'allow',
      run: 'deny',
      correct: 'deny',
      approve: 'deny',
      export: 'deny',
      admin: 'deny',
    };
    const { level } = featureLevel(app, c.actor, no);
    for (const act of ACTIONS) can[act] = outcomeFor(app, c.actor, level, act);
    const pending = app.db.one<{ id: string; action: string }>(
      "SELECT id,action FROM requests WHERE kind='action' AND requester=? AND feature_no=? AND status='pending' LIMIT 1",
      c.user.id,
      no,
    );
    return {
      feature: card(app, c.actor, f),
      blocks: spec.blocks,
      wrong: spec.wrong,
      studio: studio.success && studio.data.title ? studio.data : null,
      cells: app.db
        .all<{ role: string; level: string; detail: string; src: string }>(
          'SELECT p.role,p.level,p.detail,p.src FROM feature_permissions p JOIN roles r ON r.key=p.role WHERE p.feature_no=? ORDER BY r.rank',
          no,
        )
        .map((x) => ({ ...x, level: featureLevelOf(x.level) })),
      cls: { label: cls?.label ?? '', approver: cls?.approver ?? '', audited: cls?.audited ?? '', privateRule: cls?.private_rule ?? '' },
      can,
      prices: Price.array().parse(app.db.all('SELECT kind,credits,per,label FROM credit_prices ORDER BY credits')),
      endpoints: z.array(z.string()).parse(JSON.parse(full?.endpoints ?? '[]')),
      engine: { connected: app.engine.connected },
      pending: pending ?? null,
    };
  });

  r.add(features.runJob, { guard: { feature: 'n', action: 'run' } }, async (c, i) => {
    const { app } = c;
    const no = Number(c.params.n);
    const files = i.fileIds.map((id) => {
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", id, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'One of those files is not here.', 'not_found');
      return f;
    });
    if (c.actor.kind === 'guest' && files.length > limitFor(app, null, 'guest.pages_at_a_time', 1))
      throw new HttpError(403, 'A guest pass works on one page at a time.', 'guest_limit');
    const { id, go } = startJob(app, {
      space: c.spaceId,
      user: c.user.id,
      role: c.actor.baseRole,
      no,
      files,
      options: i.options,
      limited: c.limited,
      rid: c.rid,
    });
    go();
    const row = app.db.one<JobRow>('SELECT * FROM jobs WHERE id=?', id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { job: toJob(row), approval: null };
  });

  r.add(features.jobs, { guard: { feature: 'n', action: 'view' } }, async (c) => ({
    jobs: c.app.db
      .all<JobRow>('SELECT * FROM jobs WHERE space_id=? AND feature_no=? ORDER BY created DESC LIMIT 50', c.spaceId, Number(c.params.n))
      .map(toJob),
  }));

  r.add(features.saveResult, { guard: { feature: 'n', action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const no = Number(c.params.n);
    if (i.fileId) {
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", i.fileId, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    }
    if (JSON.stringify(i.body).length > 200_000) throw new HttpError(413, 'That is too much text for one result.', 'too_large');
    const canApprove = decideFeature(app, c.actor, no, 'approve').outcome === 'allow';
    const state = c.limited === null && canApprove ? 'accepted' : 'draft';
    const id = newId();
    app.db.run(
      'INSERT INTO results(id,space_id,feature_no,file_id,page,body,source,state,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      no,
      i.fileId,
      i.page,
      JSON.stringify(i.body),
      'person',
      state,
      c.user.id,
      now(),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'result.typed',
      target: `feature ${no}`,
      detail: { state },
      rid: c.rid,
    });
    const row = app.db.one<ResultRow>('SELECT * FROM results WHERE id=?', id);
    return { result: row ? toResult(row) : null, approval: null };
  });

  r.add(features.fileResults, { guard: { feature: 156, action: 'view' } }, async (c) => {
    const f = c.app.db.one<{ living: string; collection_id: string | null }>(
      "SELECT living,collection_id FROM files WHERE id=? AND space_id=? AND status='active'",
      c.params.id ?? '',
      c.spaceId,
    );
    if (!f || !fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const rows = c.app.db.all<ResultRow>(
      'SELECT * FROM results WHERE space_id=? AND file_id=? ORDER BY created DESC LIMIT 200',
      c.spaceId,
      c.params.id ?? '',
    );
    // only results of tools this person may see
    return { results: rows.filter((x) => featureLevel(c.app, c.actor, x.feature_no).level !== 'Hidden').map(toResult) };
  });

  r.add(features.results, { guard: { feature: 'n', action: 'view' } }, async (c, i) => {
    const rows = c.app.db.all<ResultRow & { living: string | null; collection_id: string | null }>(
      `SELECT r.*, f.living, f.collection_id FROM results r LEFT JOIN files f ON f.id=r.file_id WHERE r.space_id=? AND r.feature_no=? ${i.file ? 'AND r.file_id=?' : ''} ORDER BY r.created DESC LIMIT 200`,
      ...(i.file ? [c.spaceId, Number(c.params.n), i.file] : [c.spaceId, Number(c.params.n)]),
    );
    return {
      results: rows
        .filter((x) => x.living === null || fileVisible(c.app, c.actor, { living: x.living, collection_id: x.collection_id }))
        .map(toResult),
    };
  });

  r.add(features.exportResults, { guard: { feature: 'n', action: 'export' } }, async (c) => {
    const rows = c.app.db.all<ResultRow & { living: string | null }>(
      "SELECT r.*, f.living FROM results r LEFT JOIN files f ON f.id=r.file_id WHERE r.space_id=? AND r.feature_no=? AND r.state='accepted' ORDER BY r.created",
      c.spaceId,
      Number(c.params.n),
    );
    // Anything about a file that might show a living person is left out unless the Admin has opened it.
    const shown = rows.filter((x) => x.living === null || x.living === 'no' || x.living === 'opened');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export',
      target: `feature ${c.params.n}`,
      detail: { count: shown.length, hidden: rows.length - shown.length },
      rid: c.rid,
    });
    return {
      manifest: { feature: Number(c.params.n), count: shown.length, hiddenFiles: rows.length - shown.length, exportedAt: now() },
      results: shown.map(toResult),
    };
  });

  // the family features, off for an organisation or archive until its Admin switches them on
  r.add(features.family, { guard: { platform: 'roles.manage', action: 'view' } }, async (c) => ({
    on: !familyOff(c.app, c.spaceId),
    count: FAMILY_FEATURES.size,
  }));
  r.add(features.setFamily, { guard: { platform: 'roles.manage', action: 'admin' } }, async (c, i) => {
    c.app.db.run(
      'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
      c.spaceId,
      FAMILY_KEY,
      i.on ? 'on' : 'off',
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'settings.changed',
      target: 'family features',
      detail: { on: i.on },
      rid: c.rid,
    });
    return { on: !familyOff(c.app, c.spaceId), count: FAMILY_FEATURES.size };
  });

  r.add(features.settings, { guard: { feature: 'n', action: 'view' } }, async (c) => {
    const v = c.app.db.one<{ value: string }>(
      'SELECT value FROM space_settings WHERE space_id=? AND key=?',
      c.spaceId,
      `feature.${c.params.n}`,
    )?.value;
    return { values: Options.parse(JSON.parse(v ?? '{}')) };
  });
  r.add(features.saveSettings, { guard: { feature: 'n', action: 'admin' } }, async (c, i) => {
    c.app.db.run(
      'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
      c.spaceId,
      `feature.${c.params.n}`,
      JSON.stringify(i.values),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'settings.changed',
      target: `feature ${c.params.n}`,
      rid: c.rid,
    });
    return { values: i.values };
  });

  r.add(features.decide, { guard: { feature: 'n', action: 'approve' } }, async (c, i) => {
    const { app } = c;
    const row = app.db.one<ResultRow>(
      'SELECT * FROM results WHERE id=? AND space_id=? AND feature_no=?',
      c.params.id ?? '',
      c.spaceId,
      Number(c.params.n),
    );
    if (!row) throw new HttpError(404, 'Not found.', 'not_found');
    if (row.created_by === c.user.id && row.source === 'person')
      throw new HttpError(403, 'A second person has to check this one.', 'self_approval');
    const state = i.decision === 'accept' ? 'accepted' : 'rejected';
    app.db.run('UPDATE results SET state=?, decided_by=? WHERE id=?', state, c.user.id, row.id);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: `result.${state}`,
      target: row.id,
      detail: { feature: row.feature_no, note: i.note },
      rid: c.rid,
    });
    return { result: toResult({ ...row, state, decided_by: c.user.id }) };
  });
}
const featureLevelOf = (v: string): 'Full' | 'Limited' | 'View only' | 'Request approval' | 'Hidden' =>
  v === 'Full' || v === 'Limited' || v === 'View only' || v === 'Request approval' ? v : 'Hidden';

/**
 * Records a feature job for these files (credits held when an engine is connected) and gives back `go`, which starts the engine.
 * Call `go` after the transaction that holds the job is committed, so the engine never works on a job that was undone.
 */
export function startJob(
  app: App,
  o: {
    space: string;
    user: string;
    role: string;
    no: number;
    files: FileRow[];
    options: Record<string, unknown>;
    limited: string | null;
    rid: string;
  },
): { id: string; go: () => void } {
  const credits = estimate(app, o.files);
  const id = newId();
  const NOT_CONNECTED =
    'Not connected. The engine that makes this result is not set up yet, so nothing ran and nothing was charged. You can type the result in yourself.';
  const message = [o.limited !== null ? `limited: ${o.limited}` : '', app.engine.connected ? '' : NOT_CONNECTED]
    .filter(Boolean)
    .join(' | ');
  app.db.run(
    'INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
    id,
    o.space,
    o.no,
    JSON.stringify(o.files.map((f) => f.id)),
    JSON.stringify(o.options),
    app.engine.connected ? 'queued' : 'not_connected',
    message,
    credits,
    o.user,
    now(),
  );
  audit(app.db, {
    space: o.space,
    actor: o.user,
    role: o.role,
    action: 'job.start',
    target: `feature ${o.no}`,
    detail: { files: o.files.length, engine: app.engine.connected },
    rid: o.rid,
  });
  let go = (): void => undefined;
  if (app.engine.connected) {
    const held = credits > 0 ? hold(app.db, o.space, o.user, id, credits, personalLimit(app.db, o.space, o.user, o.role)) : 'ok';
    if (held !== 'ok')
      app.db.run(
        "UPDATE jobs SET status='failed', message=?, finished=? WHERE id=?",
        held === 'over_limit' ? 'Your monthly credit limit would be passed.' : 'Not enough credits.',
        now(),
        id,
      );
    else go = () => void runEngine(app, o.space, o.user, o.no, id, o.files, o.options, credits);
  }
  return { id, go };
}

/** Runs the connected engine for a job and stores what comes back as drafts. Credits are held first and settled by what was really used. */
async function runEngine(
  app: App,
  space: string,
  user: string,
  no: number,
  jobId: string,
  files: FileRow[],
  options: Record<string, unknown>,
  credits: number,
): Promise<void> {
  try {
    app.db.run("UPDATE jobs SET status='running' WHERE id=?", jobId);
    const items = await app.engine.run({
      featureNo: no,
      spaceId: space,
      files: files.map((f) => ({ id: f.id, name: f.name, kind: f.kind, path: '', pages: f.pages })),
      options,
    });
    app.db.tx(() => {
      for (const it of items)
        app.db.run(
          'INSERT INTO results(id,space_id,job_id,feature_no,file_id,page,body,source,state,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
          newId(),
          space,
          jobId,
          no,
          it.fileId,
          it.page,
          JSON.stringify(it.body),
          'engine',
          'draft',
          user,
          now(),
        );
      app.db.run("UPDATE jobs SET status='done', finished=? WHERE id=?", now(), jobId);
    });
    if (credits > 0) settle(app.db, space, user, jobId, credits);
  } catch {
    app.db.run(
      "UPDATE jobs SET status='failed', message='The engine could not finish. Nothing was charged.', finished=? WHERE id=?",
      now(),
      jobId,
    );
    if (credits > 0) release(app.db, space, user, jobId);
  }
}
