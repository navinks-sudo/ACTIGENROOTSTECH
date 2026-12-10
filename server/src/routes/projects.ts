import { z } from 'zod';
import {
  ProjectSettings,
  projects,
  RunOut,
  RunStep,
  type SettingsOut,
  type TagPage,
  type TagValue,
} from '../../../shared/contract/projects.ts';
import { checkValue } from '../../../shared/projectRules.ts';
import { audit } from '../audit.ts';
import { decideFeature, decidePlatform, refuse } from '../authz.ts';
import type { App } from '../context.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import { currentSettings } from '../projectSettings.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';

const BROWSE = 156; // the Studio's project view
const READER = 37; // typing and correcting what is on a page
const SETTINGS_KEY = 'approvals.configure'; // the role matrix gives this to the Admin (the Owner of a personal account) only
const MAX_PAGES = 1000;
const NO_ENGINE = 'Finding tags by itself needs the reading engine, which is not connected. Tags are filled in by hand.';
const MISSING = 'Missing: nobody has filled this in yet, and finding it by itself needs the reading engine, which is not connected.';

/** The project, if it is in this space and this person may see it. Anything else is "not here", so another space learns nothing. */
function projectIn(c: Ctx): { id: string; name: string } {
  const p = c.app.db.one<{ id: string; name: string }>(
    'SELECT id,name FROM collections WHERE id=? AND space_id=?',
    c.params.id ?? '',
    c.spaceId,
  );
  if (!p) throw new HttpError(404, 'That project is not here.', 'not_found');
  if (c.actor.baseRole !== 'Admin' && c.app.db.one('SELECT 1 AS x FROM collection_access WHERE collection_id=?', p.id)) {
    const mine = c.app.db.one<{ level: string }>(
      'SELECT level FROM collection_access WHERE collection_id=? AND user_id=?',
      p.id,
      c.user.id,
    );
    if (!mine || mine.level === 'Hidden') throw new HttpError(404, 'That project is not here.', 'not_found');
  }
  return p;
}
const mayEdit = (c: Ctx): boolean => decidePlatform(c.app, c.actor, SETTINGS_KEY, 'admin').outcome === 'allow';
const nameOf = (app: App, id: string | null): string =>
  (id ? app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name : undefined) ?? 'Someone';
const today = (app: App): string => new Date(app.clock()).toISOString().slice(0, 10);

function checkWorkflow(app: App, space: string, s: ProjectSettings): void {
  if (s.workflow_id && !app.db.one('SELECT 1 AS x FROM workflows WHERE id=? AND space_id=?', s.workflow_id, space))
    throw new HttpError(400, 'That workflow is not in this workspace.', 'bad_workflow');
}
function insertVersion(c: Ctx, project: string, version: number, s: ProjectSettings): void {
  try {
    c.app.db.run(
      'INSERT INTO project_settings(collection_id,version,space_id,body,by,at) VALUES(?,?,?,?,?,?)',
      project,
      version,
      c.spaceId,
      JSON.stringify(s),
      c.user.id,
      now(),
    );
  } catch {
    // two saves from the same base: the second finds the number taken
    throw new HttpError(409, 'Someone changed these settings since you opened them. Reload to see their version.', 'conflict');
  }
}
function settingsOut(c: Ctx, project: string): SettingsOut {
  const cur = currentSettings(c.app, project);
  const edit = mayEdit(c);
  const workflows = edit
    ? c.app.db.all<{ id: string; name: string }>('SELECT id,name FROM workflows WHERE space_id=? ORDER BY name', c.spaceId)
    : [];
  const wf = cur.settings.workflow_id
    ? c.app.db.one<{ name: string }>('SELECT name FROM workflows WHERE id=? AND space_id=?', cur.settings.workflow_id, c.spaceId)
    : undefined;
  return {
    version: cur.version,
    settings: cur.settings,
    by: cur.by ? nameOf(c.app, cur.by) : null,
    at: cur.at,
    may: { edit, reason: edit ? '' : 'Only an Admin of this workspace can change these settings.' },
    workflows,
    workflowName: wf?.name ?? null,
  };
}

interface ValueRow {
  file_id: string;
  page: number;
  tag: string;
  value: string;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  settings_version: number;
  by: string;
  at: string;
}
interface FileLine {
  id: string;
  name: string;
  mime: string;
  pages: number;
  living: string;
  collection_id: string | null;
}
function valueOut(app: App, s: ProjectSettings, r: ValueRow): TagValue {
  const def = s.tags.find((t) => t.name.toLowerCase() === r.tag.toLowerCase());
  return {
    tag: def?.name ?? r.tag,
    value: r.value,
    box: r.x !== null && r.y !== null && r.w !== null && r.h !== null ? { x: r.x, y: r.y, w: r.w, h: r.h } : null,
    by: nameOf(app, r.by),
    at: r.at,
    version: r.settings_version,
    problems: def ? checkValue(def, s.rules, r.value, today(app)) : [],
  };
}
/** Every page of every file of the project this person may see, with its tag values and what is missing. */
function pagesOf(c: Ctx, project: string, s: ProjectSettings): { pages: TagPage[]; total: number } {
  const files = c.app.db
    .all<FileLine>(
      "SELECT id,name,mime,pages,living,collection_id FROM files WHERE space_id=? AND collection_id=? AND status='active' ORDER BY created",
      c.spaceId,
      project,
    )
    .filter((f) => fileVisible(c.app, c.actor, f));
  const byPage = new Map<string, ValueRow[]>();
  for (const v of c.app.db.all<ValueRow>('SELECT * FROM tag_values WHERE collection_id=? AND space_id=?', project, c.spaceId)) {
    const k = `${v.file_id}#${v.page}`;
    byPage.set(k, [...(byPage.get(k) ?? []), v]);
  }
  const pages: TagPage[] = [];
  let total = 0;
  for (const f of files)
    for (let page = 1; page <= Math.max(1, f.pages); page++) {
      total++;
      if (pages.length >= MAX_PAGES) continue;
      const rows = byPage.get(`${f.id}#${page}`) ?? [];
      const values = rows.map((r) => valueOut(c.app, s, r)).filter((v) => s.tags.some((t) => t.name === v.tag));
      const filled = new Set(values.filter((v) => v.value.trim()).map((v) => v.tag.toLowerCase()));
      const required = s.tags.filter(
        (t) => t.required || s.rules.some((r) => r.kind === 'required' && r.tag.toLowerCase() === t.name.toLowerCase()),
      );
      pages.push({
        fileId: f.id,
        fileName: f.name,
        picture: f.mime.startsWith('image/'),
        page,
        values,
        missing: required.filter((t) => !filled.has(t.name.toLowerCase())).map((t) => ({ tag: t.name, reason: MISSING })),
      });
    }
  return { pages, total };
}

/** Module 1, per project: settings kept as numbered versions, tag values with the box on the page they came from, and runs started by themselves. */
export function projectRoutes(r: Routes): void {
  r.add(projects.create, { guard: { feature: 1, action: 'run' } }, async (c, i) => {
    if (i.settings) {
      const v = decidePlatform(c.app, c.actor, SETTINGS_KEY, 'admin');
      if (v.outcome !== 'allow') refuse(c.app, c.actor, v);
      checkWorkflow(c.app, c.spaceId, i.settings);
    }
    const id = newId();
    c.app.db.tx(() => {
      try {
        c.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', id, c.spaceId, i.name, now());
      } catch {
        throw new HttpError(409, 'A project with that name already exists.', 'duplicate');
      }
      if (i.settings) insertVersion(c, id, 1, i.settings);
      audit(c.app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'collection.add',
        target: i.name,
        detail: { settings: i.settings ? 1 : 0 },
        rid: c.rid,
      });
    });
    return { project: { id, name: i.name }, version: i.settings ? 1 : 0 };
  });

  r.add(projects.settings, { guard: { feature: BROWSE, action: 'view' } }, async (c) => settingsOut(c, projectIn(c).id));

  r.add(projects.saveSettings, { guard: { platform: SETTINGS_KEY, action: 'admin' } }, async (c, i) => {
    const p = projectIn(c);
    checkWorkflow(c.app, c.spaceId, i.settings);
    c.app.db.tx(() => {
      const cur = currentSettings(c.app, p.id).version;
      if (i.base_version !== cur)
        throw new HttpError(409, 'Someone changed these settings since you opened them. Reload to see their version.', 'conflict', {
          version: cur,
        });
      insertVersion(c, p.id, cur + 1, i.settings);
      audit(c.app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'project.settings',
        target: p.name,
        detail: { version: cur + 1, tags: i.settings.tags.length, rules: i.settings.rules.length, auto_start: i.settings.auto_start },
        rid: c.rid,
      });
    });
    return settingsOut(c, p.id);
  });

  r.add(projects.history, { guard: { feature: BROWSE, action: 'view' } }, async (c) => {
    const p = projectIn(c);
    const versions = c.app.db
      .all<{ version: number; body: string; by: string; at: string }>(
        'SELECT version,body,by,at FROM project_settings WHERE collection_id=? ORDER BY version DESC LIMIT 100',
        p.id,
      )
      .flatMap((v) => {
        const s = ProjectSettings.safeParse(JSON.parse(v.body));
        return s.success ? [{ version: v.version, by: nameOf(c.app, v.by), at: v.at, settings: s.data }] : [];
      });
    return { versions };
  });

  r.add(projects.tags, { guard: { feature: BROWSE, action: 'view' } }, async (c) => {
    const p = projectIn(c);
    const cur = currentSettings(c.app, p.id);
    const { pages, total } = pagesOf(c, p.id, cur.settings);
    const v = decideFeature(c.app, c.actor, READER, 'correct');
    return {
      version: cur.version,
      tags: cur.settings.tags,
      pages,
      more: total - pages.length,
      may: { edit: v.outcome === 'allow' || v.outcome === 'limited' },
      engine: { connected: false, reason: NO_ENGINE },
    };
  });

  r.add(projects.saveTag, { guard: { feature: READER, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const p = projectIn(c);
    const f = app.db.one<FileLine>(
      "SELECT id,name,mime,pages,living,collection_id FROM files WHERE id=? AND space_id=? AND collection_id=? AND status='active'",
      i.fileId,
      c.spaceId,
      p.id,
    );
    if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not in this project.', 'not_found');
    if (i.page > Math.max(1, f.pages)) throw new HttpError(404, 'That page is not here.', 'not_found');
    const cur = currentSettings(app, p.id);
    const def = cur.settings.tags.find((t) => t.name.toLowerCase() === i.tag.toLowerCase());
    if (!def) throw new HttpError(400, `This project has no tag called "${i.tag}". Add it in Settings first.`, 'no_tag');
    if (!i.value.trim() && !i.box) {
      app.db.run('DELETE FROM tag_values WHERE file_id=? AND page=? AND tag=?', f.id, i.page, def.name);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'tag.removed',
        target: `${f.name} p${i.page} ${def.name}`,
        rid: c.rid,
      });
      return { value: null, problems: checkValue(def, cur.settings.rules, '', today(app)) };
    }
    const b = i.box;
    app.db.run(
      `INSERT INTO tag_values(file_id,page,tag,space_id,collection_id,value,x,y,w,h,settings_version,by,at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(file_id,page,tag) DO UPDATE SET value=excluded.value,x=excluded.x,y=excluded.y,w=excluded.w,h=excluded.h,settings_version=excluded.settings_version,by=excluded.by,at=excluded.at`,
      f.id,
      i.page,
      def.name,
      c.spaceId,
      p.id,
      i.value.trim(),
      b?.x ?? null,
      b?.y ?? null,
      b?.w ?? null,
      b?.h ?? null,
      cur.version,
      c.user.id,
      now(),
    );
    const row = app.db.one<ValueRow>('SELECT * FROM tag_values WHERE file_id=? AND page=? AND tag=?', f.id, i.page, def.name);
    if (!row) throw new HttpError(500, 'The value could not be saved. Try again.', 'not_saved');
    const value = valueOut(app, cur.settings, row);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'tag.saved',
      target: `${f.name} p${i.page} ${def.name}`,
      detail: { version: cur.version, box: b !== null, problems: value.problems.length },
      rid: c.rid,
    });
    return { value, problems: value.problems };
  });

  // For the review queue: pages that need a person because a required tag is missing or a value breaks a rule.
  r.add(projects.tagProblems, { guard: { feature: BROWSE, action: 'view' } }, async (c) => {
    const p = projectIn(c);
    const cur = currentSettings(c.app, p.id);
    const problems: z.infer<typeof projects.tagProblems.out>['problems'] = [];
    for (const pg of pagesOf(c, p.id, cur.settings).pages) {
      for (const m of pg.missing)
        problems.push({ fileId: pg.fileId, fileName: pg.fileName, page: pg.page, tag: m.tag, kind: 'missing', reason: m.reason });
      for (const v of pg.values)
        for (const reason of v.problems)
          problems.push({ fileId: pg.fileId, fileName: pg.fileName, page: pg.page, tag: v.tag, kind: 'rule', reason });
    }
    return { version: cur.version, problems: problems.slice(0, 500), total: problems.length };
  });

  r.add(projects.runs, { guard: { feature: BROWSE, action: 'view' } }, async (c) => {
    const p = projectIn(c);
    const rows = c.app.db.all<{
      id: string;
      workflow_name: string;
      settings_version: number;
      status: string;
      trigger: string;
      file_id: string | null;
      steps: string;
      created_by: string;
      created: string;
      name: string | null;
      living: string | null;
    }>(
      'SELECT r.id,r.workflow_name,r.settings_version,r.status,r.trigger,r.file_id,r.steps,r.created_by,r.created,f.name,f.living FROM runs r LEFT JOIN files f ON f.id=r.file_id WHERE r.collection_id=? AND r.space_id=? ORDER BY r.created DESC LIMIT 50',
      p.id,
      c.spaceId,
    );
    return {
      runs: rows.map((x) => ({
        id: x.id,
        workflowName: x.workflow_name,
        settingsVersion: x.settings_version,
        status: RunOut.shape.status.catch('failed').parse(x.status),
        trigger: x.trigger === 'manual' ? ('manual' as const) : ('auto' as const),
        // the name of a file this person may not see is not shown
        fileName: x.name !== null && fileVisible(c.app, c.actor, { living: x.living ?? 'unsure', collection_id: p.id }) ? x.name : null,
        steps: z.array(RunStep).catch([]).parse(JSON.parse(x.steps)),
        by: nameOf(c.app, x.created_by),
        created: x.created,
      })),
    };
  });
}
