import { studio, type StudioBatch, type StudioBatchFile, type StudioPerson, type StudioProject } from '../../../shared/contract/studio.ts';
import { HttpError } from '../http.ts';
import type { Routes } from '../router.ts';
import { roleLabel } from './admin.ts';
import { fileVisible } from './features.ts';
import { toDocPage, type DocPageRow } from '../pipeline.ts';
import { mayRun } from './pages.ts';

const KINDS = ['paper', 'photo', 'tape', 'film', 'text'] as const;
type Kind = (typeof KINDS)[number];
const isKind = (k: string): k is Kind => KINDS.some((x) => x === k);
const DAYS = 14;
const DAY = 86_400_000;

interface FileLine {
  id: string;
  collection_id: string | null;
  kind: string;
  pages: number;
  created: string;
  uploaded_by: string;
  living: string;
  mime: string;
}

/** The Studio's first page: projects (collections), the batches (jobs) and the numbers that sit above them. Counted only from files this person may see. */
export function studioRoutes(r: Routes): void {
  r.add(studio.overview, { guard: { feature: 156, action: 'view' } }, async (c) => {
    const { app } = c;
    const space = c.spaceId;
    const files = app.db
      .all<FileLine>(
        "SELECT id,collection_id,kind,pages,created,uploaded_by,living,mime FROM files WHERE space_id=? AND status='active' ORDER BY created",
        space,
      )
      .filter((f) => fileVisible(app, c.actor, f));
    const seen = new Set(files.map((f) => f.id));
    const pageState = new Map<string, { checked: number; draft: number }>();
    const touched = new Map<string, string>(); // file id -> newest time a person typed or checked one of its pages
    const waitingAt: number[] = [];
    for (const t of app.db.all<{ file_id: string; state: string; at: string }>(
      'SELECT file_id,state,at FROM transcripts WHERE space_id=?',
      space,
    )) {
      if (!seen.has(t.file_id)) continue;
      if ((touched.get(t.file_id) ?? '') < t.at) touched.set(t.file_id, t.at);
      const s = pageState.get(t.file_id) ?? { checked: 0, draft: 0 };
      if (t.state === 'checked') s.checked++;
      else {
        s.draft++;
        waitingAt.push(Date.parse(t.at));
      }
      pageState.set(t.file_id, s);
    }
    for (const x of app.db.all<{ created: string; file_id: string | null }>(
      "SELECT created,file_id FROM results WHERE space_id=? AND state='draft'",
      space,
    ))
      if (x.file_id === null || seen.has(x.file_id)) waitingAt.push(Date.parse(x.created));

    const names = new Map(
      app.db.all<{ id: string; name: string }>('SELECT id,name FROM users WHERE space_id=?', space).map((u) => [u.id, u.name]),
    );
    const projects: StudioProject[] = [];
    for (const col of app.db.all<{ id: string; name: string }>('SELECT id,name FROM collections WHERE space_id=? ORDER BY name', space)) {
      const mine = files.filter((f) => f.collection_id === col.id);
      // a collection with a list of people on it is hidden from everyone not on the list, empty or not
      if (
        mine.length === 0 &&
        app.db.one('SELECT 1 AS x FROM collection_access WHERE collection_id=?', col.id) &&
        c.actor.baseRole !== 'Admin'
      )
        continue;
      const kinds = new Map<Kind, number>();
      const by = new Map<string, number>();
      let checked = 0;
      let draft = 0;
      let last: string | null = null;
      let active: string | null = null;
      let cover: string | null = null;
      for (const f of mine) {
        if (isKind(f.kind)) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
        by.set(f.uploaded_by, (by.get(f.uploaded_by) ?? 0) + 1);
        checked += pageState.get(f.id)?.checked ?? 0;
        draft += pageState.get(f.id)?.draft ?? 0;
        if (last === null || f.created > last) last = f.created;
        for (const at of [f.created, touched.get(f.id)]) if (at && (active === null || at > active)) active = at;
        if (f.mime.startsWith('image/')) cover = f.id; // files are in order of adding, so the newest picture wins
      }
      const top = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
      projects.push({
        id: col.id,
        name: col.name,
        files: mine.length,
        pages: mine.reduce((n, f) => n + f.pages, 0),
        checkedPages: checked,
        draftPages: draft,
        kinds: [...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k),
        lead: top ? (names.get(top[0]) ?? null) : null,
        lastAdded: last,
        lastActivity: active,
        cover,
      });
    }

    const typed = new Map<string, number>();
    for (const t of app.db.all<{ file_id: string; by: string }>('SELECT file_id,by FROM transcripts WHERE space_id=?', space))
      if (seen.has(t.file_id)) typed.set(t.by, (typed.get(t.by) ?? 0) + 1);
    const added = new Map<string, number>();
    for (const f of files) added.set(f.uploaded_by, (added.get(f.uploaded_by) ?? 0) + 1);
    const people: StudioPerson[] = app.db
      // A person with a custom role has role 'custom:<id>', so the roles table is reached through the custom role's base.
      .all<{ id: string; name: string; role: string }>(
        "SELECT u.id,u.name,u.role FROM users u LEFT JOIN custom_roles cr ON u.role='custom:'||cr.id LEFT JOIN roles r ON r.key=COALESCE(cr.base,u.role) WHERE u.space_id=? AND u.status='active' ORDER BY COALESCE(r.rank,99),u.name",
        space,
      )
      .map((u) => ({
        id: u.id,
        name: u.name,
        roleLabel: roleLabel(app, space, u.role),
        filesAdded: added.get(u.id) ?? 0,
        pagesTyped: typed.get(u.id) ?? 0,
      }));

    const jobs = app.db.all<{
      id: string;
      feature_no: number;
      name: string;
      status: string;
      file_ids: string;
      message: string;
      created: string;
      finished: string | null;
    }>(
      'SELECT j.id,j.feature_no,f.name,j.status,j.file_ids,j.message,j.created,j.finished FROM jobs j JOIN features f ON f.no=j.feature_no WHERE j.space_id=? ORDER BY j.created DESC LIMIT 200',
      space,
    );
    const batches: StudioBatch[] = jobs.map((j) => ({
      id: j.id,
      featureNo: j.feature_no,
      featureName: j.name,
      status: batchStatus(j.status),
      files: filesIn(j.file_ids),
      message: j.message,
      created: j.created,
      finished: j.finished,
    }));
    const live = (s: StudioBatch['status']): number => batches.filter((b) => b.status === s).length;

    // Where every page of a run stands now: the newest run of each page of a file this person may see.
    const pageStates: Record<string, number> = {};
    for (const d of app.db.all<{ file_id: string; state: string }>(
      'SELECT d.file_id,d.state FROM doc_pages d WHERE d.space_id=? AND d.rowid=(SELECT MAX(x.rowid) FROM doc_pages x WHERE x.file_id=d.file_id AND x.page=d.page)',
      space,
    ))
      if (seen.has(d.file_id)) pageStates[d.state] = (pageStates[d.state] ?? 0) + 1;

    const today = Math.floor(app.clock() / DAY) * DAY;
    const edges = Array.from({ length: DAYS }, (_x, i) => today + (i - DAYS + 2) * DAY); // end of each of the last fourteen days
    return {
      projects,
      people,
      unsorted: files.filter((f) => f.collection_id === null).length,
      totals: {
        files: files.length,
        pages: files.reduce((n, f) => n + f.pages, 0),
        checkedPages: [...pageState.values()].reduce((n, s) => n + s.checked, 0),
        draftPages: [...pageState.values()].reduce((n, s) => n + s.draft, 0),
        waiting: waitingAt.length,
        running: live('running'),
        queued: live('queued'),
        notConnected: live('not_connected'),
      },
      trend: {
        files: edges.map((end) => files.filter((f) => Date.parse(f.created) < end).length),
        waiting: edges.map((end) => waitingAt.filter((t) => t >= end - DAY && t < end).length),
      },
      pageStates,
      // running and queued first, then the rest by date
      batches: [
        ...batches.filter((b) => b.status === 'running' || b.status === 'queued'),
        ...batches.filter((b) => b.status !== 'running' && b.status !== 'queued'),
      ].slice(0, 12),
    };
  });

  // One batch with its files, so the batch pages can show real files and the real state of their pages.
  r.add(studio.batch, { guard: { feature: 156, action: 'view' } }, async (c) => {
    const { app } = c;
    const j = app.db.one<{
      id: string;
      feature_no: number;
      name: string;
      status: string;
      file_ids: string;
      message: string;
      created: string;
      finished: string | null;
    }>(
      'SELECT j.id,j.feature_no,f.name,j.status,j.file_ids,j.message,j.created,j.finished FROM jobs j JOIN features f ON f.no=j.feature_no WHERE j.id=? AND j.space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!j) throw new HttpError(404, 'That batch is not here.', 'not_found');
    let ids: string[] = [];
    try {
      const v: unknown = JSON.parse(j.file_ids);
      if (Array.isArray(v)) ids = v.filter((x): x is string => typeof x === 'string');
    } catch {
      // a broken list counts as no files
    }
    const files: StudioBatchFile[] = [];
    const homes = new Set<string | null>();
    for (const id of ids) {
      const f = app.db.one<{
        id: string;
        name: string;
        kind: string;
        mime: string;
        pages: number;
        collection_id: string | null;
        living: string;
      }>("SELECT id,name,kind,mime,pages,collection_id,living FROM files WHERE id=? AND space_id=? AND status='active'", id, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) continue;
      const n = app.db.one<{ checked: number; draft: number }>(
        "SELECT COALESCE(SUM(state='checked'),0) AS checked, COALESCE(SUM(state<>'checked'),0) AS draft FROM transcripts WHERE file_id=?",
        id,
      );
      homes.add(f.collection_id);
      files.push({
        id: f.id,
        name: f.name,
        kind: isKind(f.kind) ? f.kind : 'paper',
        mime: f.mime,
        pages: f.pages,
        checkedPages: n?.checked ?? 0,
        draftPages: n?.draft ?? 0,
      });
    }
    const home = homes.size === 1 ? [...homes][0] : null;
    const col = home
      ? app.db.one<{ id: string; name: string }>('SELECT id,name FROM collections WHERE id=? AND space_id=?', home, c.spaceId)
      : undefined;
    return {
      batch: {
        id: j.id,
        featureNo: j.feature_no,
        featureName: j.name,
        status: batchStatus(j.status),
        files: ids.length,
        message: j.message,
        created: j.created,
        finished: j.finished,
      },
      project: col ?? null,
      files,
      hidden: ids.length - files.length,
      pages: app.db
        .all<DocPageRow>('SELECT * FROM doc_pages WHERE job_id=? AND space_id=? ORDER BY file_id, page', j.id, c.spaceId)
        .filter((p) => files.some((f) => f.id === p.file_id))
        .map(toDocPage),
      may: { run: mayRun(c) },
    };
  });
}

/** A job's stored status as the Studio words it; anything unknown counts as failed. */
const batchStatus = (s: string): StudioBatch['status'] =>
  s === 'not_connected' || s === 'queued' || s === 'running' || s === 'done' ? s : 'failed';

/** How many files a job holds: the column is a JSON list, and a broken one counts as none. */
function filesIn(raw: string): number {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
}
