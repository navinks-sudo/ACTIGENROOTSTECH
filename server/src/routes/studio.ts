import { studio, type StudioBatch, type StudioProject } from '../../../shared/contract/studio.ts';
import type { Routes } from '../router.ts';
import { fileVisible } from './features.ts';

const KINDS = ['paper', 'photo', 'tape', 'film', 'text'] as const;
type Kind = (typeof KINDS)[number];
const isKind = (k: string): k is Kind => KINDS.some((x) => x === k);
const DAYS = 8;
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
    const waitingAt: number[] = [];
    for (const t of app.db.all<{ file_id: string; state: string; at: string }>(
      'SELECT file_id,state,at FROM transcripts WHERE space_id=?',
      space,
    )) {
      if (!seen.has(t.file_id)) continue;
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
      let cover: string | null = null;
      for (const f of mine) {
        if (isKind(f.kind)) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
        by.set(f.uploaded_by, (by.get(f.uploaded_by) ?? 0) + 1);
        checked += pageState.get(f.id)?.checked ?? 0;
        draft += pageState.get(f.id)?.draft ?? 0;
        if (last === null || f.created > last) last = f.created;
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
        cover,
      });
    }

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
      status: j.status === 'not_connected' || j.status === 'queued' || j.status === 'running' || j.status === 'done' ? j.status : 'failed',
      files: filesIn(j.file_ids),
      message: j.message,
      created: j.created,
      finished: j.finished,
    }));
    const live = (s: StudioBatch['status']): number => batches.filter((b) => b.status === s).length;

    const today = Math.floor(app.clock() / DAY) * DAY;
    const edges = Array.from({ length: DAYS }, (_x, i) => today + (i - DAYS + 2) * DAY); // end of each of the last eight days
    return {
      projects,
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
      // running and queued first, then the rest by date
      batches: [
        ...batches.filter((b) => b.status === 'running' || b.status === 'queued'),
        ...batches.filter((b) => b.status !== 'running' && b.status !== 'queued'),
      ].slice(0, 12),
    };
  });
}

/** How many files a job holds: the column is a JSON list, and a broken one counts as none. */
function filesIn(raw: string): number {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
}
