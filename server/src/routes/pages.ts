import { studio, type StudioBatch } from '../../../shared/contract/studio.ts';
import { audit } from '../audit.ts';
import { decideFeature } from '../authz.ts';
import { sha256 } from '../crypto.ts';
import type { FileRow } from '../files.ts';
import { now } from '../db.ts';
import { HttpError } from '../http.ts';
import { idemKey, recall, remember } from '../idempotency.ts';
import { notify } from '../notices.ts';
import { cancelPages, latestRow, refreshJob, retryPages, RUN_FEATURE, startRun, toDocPage, type DocPageRow } from '../pipeline.ts';
import type { Ctx, Routes } from '../router.ts';
import { sendBackRuns } from '../runner.ts';
import { fileVisible } from './features.ts';
import { loadFile, parsePage } from './library.ts';

const REVIEW = 153;
const READER = 37;

/** The pages of a batch whose files this person may see. A batch of another space is not here. */
function visiblePages(c: Ctx, jobId: string): DocPageRow[] {
  if (!c.app.db.one('SELECT 1 AS x FROM jobs WHERE id=? AND space_id=?', jobId, c.spaceId))
    throw new HttpError(404, 'That batch is not here.', 'not_found');
  const seen = new Map<string, boolean>();
  return c.app.db
    .all<DocPageRow>('SELECT * FROM doc_pages WHERE job_id=? AND space_id=? ORDER BY file_id, page', jobId, c.spaceId)
    .filter((p) => {
      if (!seen.has(p.file_id)) {
        const f = c.app.db.one<FileRow>('SELECT * FROM files WHERE id=? AND space_id=?', p.file_id, c.spaceId);
        seen.set(p.file_id, !!f && fileVisible(c.app, c.actor, f));
      }
      return seen.get(p.file_id) === true;
    });
}
const nameOf = (c: Ctx, id: string): string => c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone';

/** Page runs: start, retry, cancel, and the two decisions a checker makes on a page (approve, send back). */
export function pageRoutes(r: Routes): void {
  r.add(studio.startRun, { guard: { feature: RUN_FEATURE, action: 'run' } }, async (c, i) => {
    const { app } = c;
    const ids = [...new Set(i.fileIds)];
    const key = idemKey(c);
    const print = sha256(JSON.stringify([...ids].sort()));
    const before = key ? recall(app, c.spaceId, c.user.id, 'run', key, print) : null;
    let jobId = before;
    let pages = 0;
    if (jobId === null) {
      const files = ids.map((id) => {
        const f = loadFile(app, c.spaceId, id);
        if (!fileVisible(app, c.actor, f)) throw new HttpError(404, 'One of those files is not here.', 'not_found');
        return f;
      });
      const made = startRun(app, { space: c.spaceId, user: c.user.id, files });
      jobId = made.jobId;
      pages = made.pages;
      if (key) remember(app, c.spaceId, c.user.id, 'run', key, print, jobId);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'run.start',
        target: jobId,
        detail: { files: files.length, pages },
        rid: c.rid,
      });
    } else pages = app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM doc_pages WHERE job_id=?', jobId)?.n ?? 0;
    const j = app.db.one<{ id: string; status: string; file_ids: string; message: string; created: string; finished: string | null }>(
      'SELECT id,status,file_ids,message,created,finished FROM jobs WHERE id=? AND space_id=?',
      jobId,
      c.spaceId,
    );
    if (!j) throw new HttpError(404, 'That batch is not here.', 'not_found');
    const batch: StudioBatch = {
      id: j.id,
      featureNo: RUN_FEATURE,
      featureName: app.db.one<{ name: string }>('SELECT name FROM features WHERE no=?', RUN_FEATURE)?.name ?? 'Bulk processing',
      status: j.status === 'running' ? 'running' : j.status === 'done' ? 'done' : 'failed',
      files: ids.length,
      message: j.message,
      created: j.created,
      finished: j.finished,
    };
    return { batch, pages, reused: before !== null };
  });

  r.add(studio.retryPages, { guard: { feature: RUN_FEATURE, action: 'run' } }, async (c, i) => {
    const mine = new Set(visiblePages(c, c.params.id ?? '').map((p) => p.id));
    const changed = retryPages(
      c.app,
      c.spaceId,
      c.params.id ?? '',
      i.pageIds.filter((id) => mine.has(id)),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'run.retry',
      target: c.params.id ?? '',
      detail: { pages: changed },
      rid: c.rid,
    });
    return { changed };
  });

  r.add(studio.cancelPages, { guard: { feature: RUN_FEATURE, action: 'run' } }, async (c, i) => {
    const mine = visiblePages(c, c.params.id ?? '').map((p) => p.id);
    const ids = i.pageIds ? i.pageIds.filter((id) => mine.includes(id)) : mine;
    const changed = cancelPages(c.app, c.spaceId, c.params.id ?? '', ids, c.user.id);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'run.cancel',
      target: c.params.id ?? '',
      detail: { pages: changed, all: i.pageIds === undefined },
      rid: c.rid,
    });
    return { changed };
  });

  r.add(studio.approvePage, { guard: { feature: READER, action: 'approve' } }, async (c) => {
    const { app } = c;
    const f = loadFile(app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const page = parsePage(c.params.page, f.pages);
    // a page never run is approved like any typed page: its text is marked checked
    const row = latestRow(app, c.spaceId, f.id, page);
    if (row && row.state !== 'needs_review' && row.state !== 'ready')
      throw new HttpError(409, 'Only a page that is waiting for a person can be approved.', 'wrong_state');
    const t = app.db.one<{ text: string; by: string }>('SELECT text,by FROM transcripts WHERE file_id=? AND page=?', f.id, page);
    if (row?.blank !== 1) {
      if (!t || (row && t.text.trim() === '')) throw new HttpError(409, 'There is no text on this page yet. Type it first.', 'no_text');
      if (t.by === c.user.id && row?.source !== 'file_text')
        throw new HttpError(403, 'A second person has to check this page.', 'self_approval');
    }
    app.db.tx(() => {
      app.db.run("UPDATE transcripts SET state='checked' WHERE file_id=? AND page=?", f.id, page);
      if (row)
        app.db.run(
          "UPDATE doc_pages SET state='approved', reason=?, updated=? WHERE id=?",
          `Approved by ${nameOf(c, c.user.id)}.`,
          app.clock(),
          row.id,
        );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'page.approved',
        target: `${f.id}#${page}`,
        rid: c.rid,
      });
    });
    if (!row) return { page: null };
    refreshJob(app, row.job_id);
    const out = latestRow(app, c.spaceId, f.id, page);
    return { page: out ? toDocPage(out) : null };
  });

  // Send back: the page waits again, given to the person before the checker (who typed it, or who started the run), with the note.
  r.add(studio.sendBack, { guard: { feature: REVIEW, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const f = loadFile(app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const page = parsePage(c.params.page, f.pages);
    const row = latestRow(app, c.spaceId, f.id, page);
    if (!row) throw new HttpError(404, 'This page has not been through a run.', 'not_found');
    if (row.state !== 'needs_review' && row.state !== 'ready')
      throw new HttpError(409, 'Only a page that is waiting for a person can be sent back.', 'wrong_state');
    const t = app.db.one<{ by: string }>('SELECT by FROM transcripts WHERE file_id=? AND page=?', f.id, page);
    const before = [t?.by, row.created_by].find(
      (u) =>
        u !== undefined &&
        u !== c.user.id &&
        !!app.db.one("SELECT 1 AS x FROM users WHERE id=? AND space_id=? AND status='active'", u, c.spaceId),
    );
    app.db.tx(() => {
      app.db.run("UPDATE transcripts SET state='draft' WHERE file_id=? AND page=?", f.id, page);
      app.db.run(
        "UPDATE doc_pages SET state='needs_review', reason=?, updated=? WHERE id=?",
        `Sent back by ${nameOf(c, c.user.id)}: ${i.note}`,
        app.clock(),
        row.id,
      );
      sendBackRuns(app, c.spaceId, f.id, page, i.note, c.user.id);
      if (before) {
        app.db.run(
          "INSERT INTO review_assignments(space_id,kind,item_id,assignee,assigned_by,at) VALUES(?,'page',?,?,?,?) ON CONFLICT(space_id,kind,item_id) DO UPDATE SET assignee=excluded.assignee, assigned_by=excluded.assigned_by, at=excluded.at",
          c.spaceId,
          `${f.id}#${page}`,
          before,
          c.user.id,
          now(),
        );
        notify(app, {
          space: c.spaceId,
          user: before,
          kind: 'problem',
          title: `${f.name}, page ${page} was sent back to you`,
          body: i.note,
          to: `/studio/files/${f.id}/read`,
        });
      }
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'page.sent_back',
        target: `${f.id}#${page}`,
        detail: { to: before ?? 'queue', chars: i.note.length },
        rid: c.rid,
      });
    });
    refreshJob(app, row.job_id);
    const out = latestRow(app, c.spaceId, f.id, page);
    if (!out) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { page: toDocPage(out) };
  });
}

/** Whether this person may retry and cancel pages of a run. */
export const mayRun = (c: Ctx): boolean => {
  const o = decideFeature(c.app, c.actor, RUN_FEATURE, 'run').outcome;
  return o === 'allow' || o === 'limited';
};
