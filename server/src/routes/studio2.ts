import { randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { z } from 'zod';
import { studio2, WorkflowStep, type WorkflowIn } from '../../../shared/contract/studio2.ts';
import { audit } from '../audit.ts';
import { markExported } from '../pipeline.ts';
import { actorOf, decideFeature, decidePlatform, featureLevel, type Actor } from '../authz.ts';
import type { Ctx, Routes } from '../router.ts';
import type { App } from '../context.ts';
import { sha256, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { filePath, type FileRow } from '../files.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { limitFor } from '../limits.ts';
import { notify } from '../notices.ts';
import { isPrivate } from '../privacy.ts';
import { picturePdf, readJpeg, type Jpeg } from '../recordExport.ts';
import { stripJpegExif } from '../sniff.ts';
import { csvTable, typedPagesPdf, type BookFile } from '../studioExport.ts';
import { splitLines } from '../../../shared/recordText.ts';
import type { UserRow } from '../session.ts';
import { ZipWriter } from '../zip.ts';
import { roleLabel } from './admin.ts';
import { fileVisible } from './features.ts';

const REVIEW = 153;
const SHARE = 142;
const EXPORT = 151;

interface UserLine {
  id: string;
  name: string;
  role: string;
  status: string;
}
const safeName = (s: string): string => s.replace(/[^A-Za-z0-9._ -]/g, '_') || 'project';
const iso = (ms: number): string => new Date(ms).toISOString();

/** Studio and platform parts of the second Studio pass: review assignments, saved workflows, exports of one project, credits by kind, guest passes. */
export function studio2Routes(r: Routes): void {
  reviewRoutes(r);
  workflowRoutes(r);
  exportRoutes(r);
  creditRoutes(r);
  guestRoutes(r);
}

// ---------------------------------------------------------------- review queue: assigning
/** The people in this space who can open the review queue, so work can be given to them. */
function reviewers(app: App, space: string): { user: UserLine; actor: Actor }[] {
  const out: { user: UserLine; actor: Actor }[] = [];
  for (const u of app.db.all<UserLine>("SELECT id,name,role,status FROM users WHERE space_id=? AND status='active' ORDER BY name", space)) {
    const row = app.db.one<UserRow>('SELECT * FROM users WHERE id=?', u.id);
    if (!row) continue;
    const a = actorOf(app, row, undefined);
    if (a.kind === 'customer' && featureLevel(app, a, REVIEW).level !== 'Hidden') out.push({ user: u, actor: a });
  }
  return out;
}
const keyOf = (kind: string, id: string): string => `${kind}:${id}`;

/** What is waiting right now, as keys: a result waiting to be accepted, or a typed page waiting for a second look. */
function waitingKeys(app: App, space: string): Set<string> {
  const keys = new Set<string>();
  for (const x of app.db.all<{ id: string }>("SELECT id FROM results WHERE space_id=? AND state='draft'", space))
    keys.add(keyOf('result', x.id));
  for (const t of app.db.all<{ file_id: string; page: number }>(
    "SELECT t.file_id,t.page FROM transcripts t JOIN files f ON f.id=t.file_id WHERE t.space_id=? AND t.state='draft' AND f.status='active'",
    space,
  ))
    keys.add(keyOf('page', `${t.file_id}#${t.page}`));
  return keys;
}

function reviewRoutes(r: Routes): void {
  r.add(studio2.assignments, { guard: { feature: REVIEW, action: 'view' } }, async (c) => {
    const { app } = c;
    const waiting = waitingKeys(app, c.spaceId);
    const rows = app.db.all<{ kind: 'result' | 'page'; item_id: string; assignee: string; aname: string; by: string; at: string }>(
      "SELECT a.kind,a.item_id,a.assignee,u.name AS aname,COALESCE(b.name,'Someone') AS by,a.at FROM review_assignments a JOIN users u ON u.id=a.assignee LEFT JOIN users b ON b.id=a.assigned_by WHERE a.space_id=? ORDER BY a.at",
      c.spaceId,
    );
    const verdict = decideFeature(app, c.actor, REVIEW, 'correct');
    const may = verdict.outcome === 'allow' || verdict.outcome === 'limited';
    const anyone = verdict.outcome === 'allow';
    return {
      assignments: rows
        .filter((x) => waiting.has(keyOf(x.kind, x.item_id)))
        .map((x) => ({ kind: x.kind, id: x.item_id, assignee: x.assignee, assigneeName: x.aname, by: x.by, at: x.at })),
      people: may
        ? reviewers(app, c.spaceId)
            .filter((p) => anyone || p.user.id === c.user.id)
            .map((p) => ({
              id: p.user.id,
              name: p.user.name,
              roleLabel: roleLabel(app, c.spaceId, p.user.role),
              me: p.user.id === c.user.id,
            }))
        : [],
      may: { assign: may, anyone },
    };
  });

  r.add(studio2.assign, { guard: { feature: REVIEW, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const anyone = c.limited === null;
    // A Checker works with Limited rights: they can take work for themselves and put back what they took, never give it to someone else.
    if (!anyone && i.assignee !== null && i.assignee !== c.user.id)
      throw new HttpError(403, 'Your role can take work for yourself, not give it to someone else.', 'self_only');
    const target = i.assignee === null ? null : reviewers(app, c.spaceId).find((p) => p.user.id === i.assignee);
    if (i.assignee !== null && !target) throw new HttpError(400, 'That person cannot open the review queue.', 'bad_assignee');
    const waiting = waitingKeys(app, c.spaceId);
    const seen = new Set<string>();
    const wanted = i.items.filter((x) => (seen.has(keyOf(x.kind, x.id)) ? false : (seen.add(keyOf(x.kind, x.id)), true)));
    for (const x of wanted) {
      if (!waiting.has(keyOf(x.kind, x.id))) throw new HttpError(404, 'One of those is not waiting any more.', 'not_found');
      // the file must be one both people may open: giving someone a page they cannot see would send them nowhere
      const fileId =
        x.kind === 'page'
          ? x.id.split('#')[0]
          : app.db.one<{ file_id: string | null }>('SELECT file_id FROM results WHERE id=? AND space_id=?', x.id, c.spaceId)?.file_id;
      if (!fileId) continue;
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", fileId, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'One of those is not here.', 'not_found');
      if (target && !fileVisible(app, target.actor, f))
        throw new HttpError(403, `${target.user.name} cannot open ${f.name}, so it cannot be given to them.`, 'assignee_cannot_see');
    }
    let changed = 0;
    let unchanged = 0;
    app.db.tx(() => {
      for (const x of wanted) {
        const have = app.db.one<{ assignee: string }>(
          'SELECT assignee FROM review_assignments WHERE space_id=? AND kind=? AND item_id=?',
          c.spaceId,
          x.kind,
          x.id,
        );
        if (i.assignee === null) {
          // putting work back: a Limited person can only put back what they took themselves
          if (!have) unchanged++;
          else if (!anyone && have.assignee !== c.user.id) throw new HttpError(403, 'That was given to someone else.', 'self_only');
          else {
            app.db.run('DELETE FROM review_assignments WHERE space_id=? AND kind=? AND item_id=?', c.spaceId, x.kind, x.id);
            changed++;
          }
        } else if (have?.assignee === i.assignee) unchanged++;
        else if (have && !anyone && have.assignee !== c.user.id) throw new HttpError(403, 'That was given to someone else.', 'self_only');
        else {
          app.db.run(
            'INSERT INTO review_assignments(space_id,kind,item_id,assignee,assigned_by,at) VALUES(?,?,?,?,?,?) ON CONFLICT(space_id,kind,item_id) DO UPDATE SET assignee=excluded.assignee, assigned_by=excluded.assigned_by, at=excluded.at',
            c.spaceId,
            x.kind,
            x.id,
            i.assignee,
            c.user.id,
            now(),
          );
          changed++;
        }
      }
      if (changed > 0)
        audit(app.db, {
          space: c.spaceId,
          actor: c.user.id,
          role: c.actor.baseRole,
          action: i.assignee === null ? 'review.unassign' : 'review.assign',
          target: target?.user.name ?? `${changed} item${changed === 1 ? '' : 's'}`,
          detail: { assignee: i.assignee, items: changed, first: wanted.slice(0, 5).map((x) => keyOf(x.kind, x.id)) },
          rid: c.rid,
        });
    });
    // The person it is given to finds it in the bell and under "Mine" in the queue.
    if (changed > 0 && i.assignee !== null && i.assignee !== c.user.id)
      notify(app, {
        space: c.spaceId,
        user: i.assignee,
        kind: 'info',
        title: `${c.user.name} gave you ${changed} ${changed === 1 ? 'thing' : 'things'} to check`,
        to: '/studio/review?tab=mine',
        action: 'Open the review queue',
      });
    return { changed, unchanged };
  });
}

// ---------------------------------------------------------------- workflows
interface WfRow {
  id: string;
  name: string;
  steps: string;
  created: string;
  updated: string;
  by: string | null;
}
const toWorkflow = (x: WfRow): z.infer<typeof studio2.addWorkflow.out>['workflow'] => {
  let steps: z.infer<typeof WorkflowStep>[] = [];
  try {
    const p = z.array(WorkflowStep).safeParse(JSON.parse(x.steps));
    if (p.success) steps = p.data;
  } catch {
    // a broken list counts as no steps
  }
  return { id: x.id, name: x.name, steps, by: x.by ?? 'Someone', created: x.created, updated: x.updated };
};
const WF_SQL =
  'SELECT w.id,w.name,w.steps,w.created,w.updated,u.name AS by FROM workflows w LEFT JOIN users u ON u.id=w.created_by WHERE w.space_id=?';

function workflowRoutes(r: Routes): void {
  const one = (app: App, space: string, id: string): WfRow => {
    const x = app.db.one<WfRow>(`${WF_SQL} AND w.id=?`, space, id);
    if (!x) throw new HttpError(404, 'That workflow is not here.', 'not_found');
    return x;
  };
  r.add(studio2.workflows, { guard: { platform: 'approvals.configure', action: 'view' } }, async (c) => ({
    workflows: c.app.db.all<WfRow>(`${WF_SQL} ORDER BY w.name`, c.spaceId).map(toWorkflow),
    may: { edit: decidePlatform(c.app, c.actor, 'approvals.configure', 'admin').outcome === 'allow' },
  }));

  const write = (c: Ctx, id: string | null, i: z.infer<typeof WorkflowIn>): WfRow => {
    const { app } = c;
    const t = now();
    try {
      if (id === null) {
        if ((app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM workflows WHERE space_id=?', c.spaceId)?.n ?? 0) >= 50)
          throw new HttpError(409, 'A workspace can keep 50 workflows. Remove one first.', 'too_many');
        id = newId();
        app.db.run(
          'INSERT INTO workflows(id,space_id,name,steps,created_by,created,updated) VALUES(?,?,?,?,?,?,?)',
          id,
          c.spaceId,
          i.name,
          JSON.stringify(i.steps),
          c.user.id,
          t,
          t,
        );
      } else {
        one(app, c.spaceId, id);
        app.db.run(
          'UPDATE workflows SET name=?, steps=?, updated=? WHERE id=? AND space_id=?',
          i.name,
          JSON.stringify(i.steps),
          t,
          id,
          c.spaceId,
        );
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(409, 'A workflow with that name already exists.', 'duplicate');
    }
    return one(app, c.spaceId, id);
  };
  r.add(studio2.addWorkflow, { guard: { platform: 'approvals.configure', action: 'admin' } }, async (c, i) => {
    const row = write(c, null, i);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'workflow.created',
      target: i.name,
      detail: { steps: i.steps.length },
      rid: c.rid,
    });
    return { workflow: toWorkflow(row) };
  });
  r.add(studio2.saveWorkflow, { guard: { platform: 'approvals.configure', action: 'admin' } }, async (c, i) => {
    const row = write(c, c.params.id ?? '', i);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'workflow.updated',
      target: i.name,
      detail: { steps: i.steps.length },
      rid: c.rid,
    });
    return { workflow: toWorkflow(row) };
  });
  r.add(studio2.removeWorkflow, { guard: { platform: 'approvals.configure', action: 'admin' } }, async (c) => {
    const x = one(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run('DELETE FROM workflows WHERE id=? AND space_id=?', x.id, c.spaceId);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'workflow.removed', target: x.name, rid: c.rid });
    return { ok: true as const };
  });
}

// ---------------------------------------------------------------- exports of one project
interface Plan {
  project: string;
  space: string;
  files: FileRow[];
  leftOut: number;
}
function planOf(c: Ctx, projectId: string, withLiving: boolean): Plan {
  const { app } = c;
  if (withLiving && c.actor.baseRole !== 'Admin')
    throw new HttpError(403, 'Only an Admin can include people who might be alive.', 'living');
  const col = app.db.one<{ id: string; name: string }>('SELECT id,name FROM collections WHERE id=? AND space_id=?', projectId, c.spaceId);
  if (!col) throw new HttpError(404, 'That project is not here.', 'not_found');
  // a project with a list of people on it is hidden from everyone who is not on the list
  if (c.actor.baseRole !== 'Admin' && app.db.one('SELECT 1 AS x FROM collection_access WHERE collection_id=?', col.id)) {
    const mine = app.db.one<{ level: string }>(
      'SELECT level FROM collection_access WHERE collection_id=? AND user_id=?',
      col.id,
      c.user.id,
    );
    if (!mine || mine.level === 'Hidden') throw new HttpError(404, 'That project is not here.', 'not_found');
  }
  const all = app.db
    .all<FileRow>("SELECT * FROM files WHERE space_id=? AND collection_id=? AND status='active' ORDER BY name,created", c.spaceId, col.id)
    .filter((f) => fileVisible(app, c.actor, f));
  const files = all.filter((f) => withLiving || f.living === 'no' || f.living === 'opened');
  const space = app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? 'your space';
  return { project: col.name, space, files, leftOut: all.length - files.length };
}
const pagesOf = (app: App, space: string, ids: Set<string>): Map<string, BookFile['pages']> => {
  const out = new Map<string, BookFile['pages']>();
  for (const t of app.db.all<{ file_id: string; page: number; text: string; state: string }>(
    'SELECT file_id,page,text,state FROM transcripts WHERE space_id=? ORDER BY file_id,page',
    space,
  )) {
    if (!ids.has(t.file_id)) continue;
    const list = out.get(t.file_id) ?? [];
    list.push({ page: t.page, text: t.text, state: t.state === 'checked' ? 'checked' : 'draft' });
    out.set(t.file_id, list);
  }
  return out;
};

function exportRoutes(r: Routes): void {
  r.add(studio2.exportPreview, { guard: { feature: EXPORT, action: 'view' } }, async (c, i) => {
    const p = planOf(c, i.project, i.living === '1');
    const pages = pagesOf(c.app, c.spaceId, new Set(p.files.map((f) => f.id)));
    return {
      files: p.files.length,
      pages: [...pages.values()].reduce((n, x) => n + x.length, 0),
      withWords: pages.size,
      leftOut: p.leftOut,
      bytes: p.files.reduce((n, f) => n + f.size, 0),
      pictures: p.files.filter((f) => f.mime === 'image/jpeg' && pages.has(f.id)).length,
    };
  });

  r.add(studio2.exportProject, { guard: { feature: EXPORT, action: 'export' }, raw: true }, async (c, i) => {
    const { app } = c;
    const withLiving = i.living === '1';
    const p = planOf(c, i.project, withLiving);
    const ids = new Set(p.files.map((f) => f.id));
    const pages = pagesOf(app, c.spaceId, ids);
    const typed = [...pages.values()].reduce((n, x) => n + x.length, 0);
    const done = (): void => {
      markExported(app, c.spaceId, ids);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'export.project',
        target: p.project,
        detail: { format: i.format, files: p.files.length, pages: typed, leftOut: p.leftOut, living: withLiving },
        rid: c.rid,
      });
    };
    const head = (type: string, name: string, length?: number): void =>
      void c.res.writeHead(200, {
        ...securityHeaders(token(9), app.cfg),
        'Content-Type': type,
        'Content-Disposition': `attachment; filename="${name}"`,
        ...(length === undefined ? {} : { 'Content-Length': String(length) }),
        'Cache-Control': 'no-store',
      });
    const base = safeName(p.project);

    if (i.format === 'pdf') {
      const bytes = typedPagesPdf({
        title: p.project,
        space: p.space,
        madeOn: now(),
        files: p.files.map((f) => ({ name: f.name, pages: pages.get(f.id) ?? [] })),
        withoutWords: p.files.filter((f) => !pages.has(f.id)).length,
      });
      done();
      head('application/pdf', `${base}.pdf`, bytes.length);
      c.res.end(bytes);
      return;
    }

    if (i.format === 'search') {
      // Each typed page of each JPEG picture becomes a PDF page: the picture, with its words hidden on top. Other files cannot be placed yet.
      const out: { picture: Jpeg; lines: string[] }[] = [];
      let held = 0;
      for (const f of p.files.filter((x) => x.mime === 'image/jpeg' && pages.has(x.id))) {
        held += f.size;
        // shortcut: the pictures are held in memory while the PDF is made; stream them when projects get bigger than this.
        if (held > 200 * 1024 * 1024)
          throw new HttpError(413, 'The pictures in this project are too large for one PDF. Export them one file at a time.', 'too_large');
        const jpeg = readJpeg(stripJpegExif(await readFile(filePath(app, c.spaceId, f.id))));
        if (jpeg) for (const pg of pages.get(f.id) ?? []) out.push({ picture: jpeg, lines: splitLines(pg.text).map((l) => l.text) });
      }
      if (out.length === 0)
        throw new HttpError(
          400,
          'No JPEG picture in this project has typed words yet. Only JPEG pictures can be placed in the PDF for now.',
          'not_jpeg',
        );
      const bytes = picturePdf(out);
      done();
      head('application/pdf', `${base}-searchable.pdf`, bytes.length);
      c.res.end(bytes);
      return;
    }

    if (i.format === 'csv') {
      const names = new Map(
        app.db.all<{ id: string; name: string }>('SELECT id,name FROM users WHERE space_id=?', c.spaceId).map((u) => [u.id, u.name]),
      );
      // People and places a person linked to a file by adding a dated event to it. Someone who might be alive is left out, as everywhere.
      const linked = new Map<string, { people: Set<string>; places: Set<string>; years: Set<number> }>();
      for (const e of app.db.all<{
        file_id: string;
        year: number;
        place: string;
        name: string;
        born: string;
        died: string;
        deceased: number;
        minor: number;
        opened: number;
      }>(
        'SELECT e.file_id,e.year,e.place,p.name,p.born,p.died,p.deceased,p.minor,p.opened FROM events e JOIN people p ON p.id=e.person_id WHERE e.space_id=? AND e.file_id IS NOT NULL AND p.merged_into IS NULL ORDER BY e.year',
        c.spaceId,
      )) {
        if (!ids.has(e.file_id) || (!withLiving && isPrivate(app, e, c.spaceId))) continue;
        const l = linked.get(e.file_id) ?? { people: new Set<string>(), places: new Set<string>(), years: new Set<number>() };
        l.people.add(e.name);
        if (e.place) l.places.add(e.place);
        l.years.add(e.year);
        linked.set(e.file_id, l);
      }
      const rows = p.files.map((f) => {
        const pg = pages.get(f.id) ?? [];
        const l = linked.get(f.id);
        return [
          f.name,
          f.kind,
          p.project,
          f.pages,
          pg.length,
          pg.filter((x) => x.state === 'checked').length,
          names.get(f.uploaded_by) ?? '',
          f.created.slice(0, 10),
          f.living === 'no' || f.living === 'opened' ? 'No' : 'Might',
          f.note,
          [...(l?.people ?? [])].join('; '),
          [...(l?.places ?? [])].join('; '),
          [...(l?.years ?? [])].join('; '),
        ];
      });
      const bytes = Buffer.from(
        csvTable(
          [
            'File',
            'Kind',
            'Project',
            'Pages',
            'Pages typed',
            'Pages checked',
            'Added by',
            'Added on',
            'Might show someone alive',
            'Note',
            'People',
            'Places',
            'Years',
          ],
          rows,
        ),
        'utf8',
      );
      done();
      head('text/csv; charset=utf-8', `${base}-tags.csv`, bytes.length);
      c.res.end(bytes);
      return;
    }

    // the zip: the original files, the typed pages and a list, for this project only
    for (const f of p.files)
      if (!(await stat(filePath(app, c.spaceId, f.id)).catch(() => null)))
        throw new HttpError(500, 'A stored file is missing from the disk. Nothing was exported.', 'missing_file');
    done();
    head('application/zip', `${base}.zip`);
    const zip = new ZipWriter(c.res);
    try {
      const used = new Set<string>();
      const unique = (name: string): string => {
        let out = name;
        for (let k = 2; used.has(out); k++) out = name.replace(/(\.[^.]*)?$/, ` (${k})$1`);
        used.add(out);
        return out;
      };
      const listed = p.files.map((f) => ({ file: f, path: unique(`files/${f.name}`) }));
      await zip.addBuffer(
        'README.txt',
        Buffer.from(
          `This is a copy of the project ${p.project} from ${p.space}.\nfiles/ holds the original files, exactly as they were added.\npages/ holds the text typed or checked for each page.\nmanifest.json lists everything. ${p.leftOut} file(s) that might show someone alive were left out.\nThe family tree file is not part of a project export.\n`,
        ),
      );
      await zip.addBuffer(
        'manifest.json',
        Buffer.from(
          JSON.stringify(
            {
              project: p.project,
              space: p.space,
              exportedAt: new Date().toISOString(),
              files: listed.map((l) => ({
                id: l.file.id,
                path: l.path,
                name: l.file.name,
                kind: l.file.kind,
                bytes: l.file.size,
                sha256: l.file.sha256,
                note: l.file.note,
              })),
              leftOut: p.leftOut,
            },
            null,
            2,
          ),
        ),
      );
      for (const l of listed)
        for (const t of pages.get(l.file.id) ?? [])
          await zip.addBuffer(
            unique(`pages/${l.file.name}.page-${t.page}.txt`),
            Buffer.from(`${t.text}\n\n[${t.state === 'checked' ? 'checked by a second person' : 'draft'}]\n`),
          );
      for (const l of listed) await zip.addFile(l.path, filePath(app, c.spaceId, l.file.id));
      await zip.close();
    } catch {
      c.res.destroy();
    }
  });
}

// ---------------------------------------------------------------- credits spent this month, by kind of work
const KIND_WORDS: Record<string, string> = { paper: 'Printed pages', photo: 'Photos', tape: 'Tapes', film: 'Films' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function creditRoutes(r: Routes): void {
  r.add(studio2.creditsByKind, { guard: { platform: 'billing.manage', action: 'view' } }, async (c) => {
    const { app } = c;
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    // What was spent this month: finished work, plus credits set aside for work still running (the same rule as "used this month").
    const spent = app.db.all<{ ref: string; credits: number }>(
      "SELECT l.ref,l.credits FROM ledger l WHERE l.space_id=? AND l.at>=? AND (l.kind='settle' OR (l.kind='hold' AND NOT EXISTS(SELECT 1 FROM ledger x WHERE x.ref=l.ref AND x.kind IN ('settle','release'))))",
      c.spaceId,
      start.toISOString(),
    );
    const price = new Map(
      app.db.all<{ kind: string; credits: number; label: string }>('SELECT kind,credits,label FROM credit_prices').map((p) => [p.kind, p]),
    );
    const totals = new Map<string, number>();
    const add = (k: string, n: number): void => void totals.set(k, (totals.get(k) ?? 0) + n);
    for (const s of spent) {
      // a piece of work is a job; its credits are split over the kinds of file in it by what each would cost
      const job = app.db.one<{ file_ids: string }>('SELECT file_ids FROM jobs WHERE id=? AND space_id=?', s.ref, c.spaceId);
      const weights = new Map<string, number>();
      try {
        const ids = z.array(z.string()).parse(JSON.parse(job?.file_ids ?? '[]'));
        for (const id of ids) {
          const f = app.db.one<{ kind: string; pages: number }>('SELECT kind,pages FROM files WHERE id=? AND space_id=?', id, c.spaceId);
          if (f) weights.set(f.kind, (weights.get(f.kind) ?? 0) + (price.get(f.kind)?.credits ?? 0) * (f.kind === 'paper' ? f.pages : 1));
        }
      } catch {
        // a broken list is counted as other work
      }
      const sum = [...weights.values()].reduce((n, w) => n + w, 0);
      if (sum <= 0) {
        add('other', s.credits);
        continue;
      }
      // whole credits only: each kind gets its share rounded down, and what is left goes to the biggest share
      const shares = [...weights].filter(([, w]) => w > 0).map(([k, w]) => ({ k, w, n: Math.floor((s.credits * w) / sum) }));
      const rest = s.credits - shares.reduce((n, x) => n + x.n, 0);
      shares.sort((a, b) => b.w - a.w);
      if (shares[0]) shares[0].n += rest;
      for (const x of shares) add(x.k, x.n);
    }
    const kinds = [...totals]
      .map(([kind, credits]) => ({
        kind,
        label: KIND_WORDS[kind] ?? (kind === 'other' ? 'Other work' : (price.get(kind)?.label ?? kind)),
        credits,
      }))
      .filter((k) => k.credits > 0)
      .sort((a, b) => b.credits - a.credits);
    return {
      month: `${MONTHS[start.getUTCMonth()] ?? ''} ${start.getUTCFullYear()}`,
      total: kinds.reduce((n, k) => n + k.credits, 0),
      kinds,
    };
  });
}

// ---------------------------------------------------------------- guest passes
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0, O, 1, I: easy to read out at a desk
const newCode = (): string => {
  const b = randomBytes(12);
  const group = (at: number): string => Array.from({ length: 4 }, (_x, k) => CODE_LETTERS[(b[at + k] ?? 0) % CODE_LETTERS.length]).join('');
  return `${group(0)}-${group(4)}-${group(8)}`;
};

function guestRoutes(r: Routes): void {
  // Passes let a visitor in as a limited, one-day Guest. Only the Owner of the space makes or stops them.
  const guard = { feature: SHARE, action: 'admin' } as const;
  r.add(studio2.guestPasses, { guard }, async (c) => {
    const { app } = c;
    const t = app.clock();
    return {
      passes: app.db
        .all<{ id: string; label: string; max_guests: number; used: number; expires: number; active: number; created: string | null }>(
          "SELECT id,label,max_guests,used,expires,active,created FROM passes WHERE space_id=? ORDER BY COALESCE(created,'') DESC, expires DESC LIMIT 50",
          c.spaceId,
        )
        .map((x) => ({
          id: x.id,
          label: x.label,
          guests: x.max_guests,
          joined: x.used,
          expires: iso(x.expires),
          state: !x.active
            ? ('stopped' as const)
            : x.expires < t
              ? ('ended' as const)
              : x.used >= x.max_guests
                ? ('full' as const)
                : ('open' as const),
          created: x.created,
        })),
      guest: {
        credits: limitFor(app, null, 'guest.credits', 0),
        files: limitFor(app, null, 'guest.files', 3),
        hours: limitFor(app, null, 'guest.hours', 24),
      },
    };
  });
  r.add(studio2.addGuestPass, { guard }, async (c, i) => {
    const { app } = c;
    const open =
      app.db.one<{ n: number }>(
        'SELECT COUNT(*) AS n FROM passes WHERE space_id=? AND active=1 AND expires>? AND used<max_guests',
        c.spaceId,
        app.clock(),
      )?.n ?? 0;
    if (open >= 20) throw new HttpError(409, 'There are 20 open passes. Stop one before making another.', 'too_many');
    const id = newId();
    const code = newCode();
    const expires = app.clock() + i.days * 86_400_000;
    // Only a one-way copy of the code is kept, the same way sign-in checks it. The code is shown once.
    app.db.run(
      'INSERT INTO passes(id,code_hash,space_id,label,max_guests,expires,active,created_by,created) VALUES(?,?,?,?,?,?,1,?,?)',
      id,
      sha256(code),
      c.spaceId,
      i.label,
      i.guests,
      expires,
      c.user.id,
      now(),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'guestpass.created',
      target: i.label,
      detail: { guests: i.guests, days: i.days },
      rid: c.rid,
    });
    return { id, code, path: `/guest#code=${code}`, expires: iso(expires) };
  });
  r.add(studio2.stopGuestPass, { guard }, async (c) => {
    const p = c.app.db.one<{ label: string }>('SELECT label FROM passes WHERE id=? AND space_id=?', c.params.id ?? '', c.spaceId);
    if (!p) throw new HttpError(404, 'That pass is not here.', 'not_found');
    c.app.db.run('UPDATE passes SET active=0 WHERE id=? AND space_id=?', c.params.id ?? '', c.spaceId);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'guestpass.stopped',
      target: p.label,
      rid: c.rid,
    });
    return { ok: true as const };
  });
}
