// Module 3 restoration: the two views of a stored result, the Restorer interface over HTTP for the screens, copies made in the browser with
// code steps, and review. Roles are checked here, not on screen: a family account (or a role that never sees Studio scores) asking for the
// Studio view is refused, and only Studio may see a copy that was not kept.
import { readFile } from 'node:fs/promises';
import {
  CopyHeader,
  Report,
  RestoreOptions,
  restoration,
  type SimpleResult,
  type StudioResult,
} from '../../../shared/contract/restoration.ts';
import { audit } from '../audit.ts';
import { featureLevel } from '../authz.ts';
import { HttpError, parseWith, securityHeaders } from '../http.ts';
import { EngineBadOutput, EngineDown, imagePath, keepResult, type RestorationRow } from '../restorer.ts';
import type { Ctx, Routes } from '../router.ts';
import { detect } from '../sniff.ts';
import { fileVisible } from './features.ts';
import { loadFile, parsePage } from './library.ts';

const RUN = 14; // Page cleaner: run, tune, accept or reject
const VIEW = 20; // Before & after: look at the result

/** The Studio view (scores, steps, rejected copies): Studio accounts only, and only roles that run or check restorations. */
export function mayStudio(c: Ctx): boolean {
  const acct = c.app.db.one<{ account_type: string }>('SELECT account_type FROM spaces WHERE id=?', c.spaceId)?.account_type;
  const lv = featureLevel(c.app, c.actor, RUN).level;
  return acct !== undefined && acct !== 'individual' && (lv === 'Full' || lv === 'Limited');
}
const noStudio = (): HttpError => new HttpError(403, 'The Studio view is not part of your account or role.', 'forbidden');
/** Checker is "Limited" on the page cleaner: they accept, reject or ask again, but do not run or tune. */
function mustRun(c: Ctx): void {
  if (c.limited) throw new HttpError(403, 'Your role can accept or reject a result, but not run one.', 'not_allowed');
}
function visibleFile(c: Ctx, id: string): ReturnType<typeof loadFile> {
  const f = loadFile(c.app, c.spaceId, id);
  if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
  return f;
}
const imageUrl = (r: RestorationRow): string | null => (r.image ? `/api/restoration/results/${r.id}/image` : null);
const shownOf = (r: RestorationRow): boolean => r.decision === 'enhanced' && r.review !== 'rejected' && r.image !== null;
const simple = (r: RestorationRow): SimpleResult => ({
  id: r.id,
  page: r.page,
  label: shownOf(r) ? (r.label === 'Restored with AI' ? 'Restored with AI' : 'Cleaned') : 'Original',
  image: shownOf(r) ? imageUrl(r) : null,
  created: r.created,
});
function studio(c: Ctx, r: RestorationRow): StudioResult {
  const name = (id: string | null): string | null =>
    id === null ? null : (c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone');
  return {
    ...simple(r),
    // Studio sees the rejected or not-kept copy too
    image: imageUrl(r),
    label: CopyHeader.shape.label.catch('Original').parse(r.label),
    profile: CopyHeader.shape.profile.catch('document').parse(r.profile),
    decision: CopyHeader.shape.decision.catch('kept_original').parse(r.decision),
    source: r.source === 'pipeline' || r.source === 'browser' ? r.source : 'engine',
    review: r.review === 'pending' || r.review === 'accepted' || r.review === 'rejected' ? r.review : null,
    reviewNote: r.review_note,
    reviewedBy: name(r.reviewed_by),
    by: name(r.created_by) ?? 'Someone',
    report: Report.parse(JSON.parse(r.report)),
    options: RestoreOptions.parse(JSON.parse(r.options)),
  };
}
const rowsFor = (c: Ctx, fileId: string, page: number): RestorationRow[] =>
  c.app.db.all<RestorationRow>(
    'SELECT * FROM restorations WHERE space_id=? AND file_id=? AND page=? ORDER BY created DESC, rowid DESC',
    c.spaceId,
    fileId,
    page,
  );
/** The shown copy: the newest copy made, unless it was rejected (then the original is shown again; the history stays). */
function shown(rows: readonly RestorationRow[]): RestorationRow | null {
  const latest = rows.find((r) => r.decision === 'enhanced');
  return latest && shownOf(latest) ? latest : null;
}
const reviewFor = (c: Ctx): 'pending' | null => (mayStudio(c) ? 'pending' : null);

async function body(c: Ctx, max: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const piece of c.req) {
    const b = Buffer.isBuffer(piece) ? piece : Buffer.from(String(piece));
    size += b.length;
    if (size > max) throw new HttpError(413, 'That picture is too large.', 'too_large');
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

export function restorationRoutes(r: Routes): void {
  r.add(restoration.results, { guard: { feature: VIEW, action: 'view' } }, async (c, i) => {
    const f = visibleFile(c, c.params.id ?? '');
    if (i.view === 'studio' && !mayStudio(c)) throw noStudio();
    const rows = rowsFor(c, f.id, parsePage(String(i.page), Math.max(1, f.pages)));
    const s = shown(rows);
    return { view: i.view, shown: s ? simple(s) : null, history: i.view === 'studio' ? rows.map((x) => studio(c, x)) : [] };
  });

  r.add(restoration.evaluate, { guard: { feature: RUN, action: 'run' } }, async (c, i) => {
    mustRun(c);
    const f = visibleFile(c, i.fileId);
    const page = parsePage(String(i.page), Math.max(1, f.pages));
    try {
      return {
        ...(await c.app.restorer.evaluate({ file_id: f.id, page, of: 'original' }, i.profile, c.spaceId)),
        engine: c.app.restorer.engine,
      };
    } catch (e) {
      if (e instanceof EngineDown || e instanceof EngineBadOutput) throw new HttpError(503, `Not measured: ${e.message}`, 'engine_down');
      throw e;
    }
  });

  r.add(restoration.run, { guard: { feature: RUN, action: 'run' } }, async (c, i) => {
    mustRun(c);
    const f = visibleFile(c, i.fileId);
    const page = parsePage(String(i.page), Math.max(1, f.pages));
    const ref = { file_id: f.id, page, of: 'original' as const };
    let out;
    try {
      out = await c.app.restorer.restore(ref, i.profile, i.options, c.spaceId);
    } catch (e) {
      if (!(e instanceof EngineDown || e instanceof EngineBadOutput)) throw e;
      // engine down: keep the original and say so; nothing is stored as done
      return {
        result: {
          ref,
          decision: 'kept_original' as const,
          label: 'Original' as const,
          report: {
            before: { score: null, problems: [], measures: {} },
            after: null,
            attempts: 0,
            steps: [],
            warnings: [],
            reason: `Not cleaned: ${e.message} The original is kept.`,
            engine: c.app.restorer.engine,
          },
        },
        kept: null,
      };
    }
    const { image, ...result } = out;
    if (c.app.restorer.engine.kind === 'stub') return { result, kept: null };
    const row = await keepResult(c.app, {
      space: c.spaceId,
      fileId: f.id,
      page,
      jobId: null,
      profile: i.profile,
      source: 'engine',
      out: result,
      options: i.options,
      image,
      review: reviewFor(c),
      by: c.user.id,
    });
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'restoration.run',
      target: f.id,
      detail: { decision: row.decision },
      rid: c.rid,
    });
    return { result, kept: mayStudio(c) ? studio(c, row) : null };
  });

  r.add(restoration.saveCopy, { guard: { feature: RUN, action: 'run' }, raw: true }, async (c) => {
    mustRun(c);
    const f = visibleFile(c, c.params.id ?? '');
    const page = parsePage(c.params.page, Math.max(1, f.pages));
    let head: unknown;
    try {
      head = JSON.parse(decodeURIComponent(String(c.req.headers['x-report'] ?? '')));
    } catch {
      throw new HttpError(400, 'The report with the copy could not be read.', 'invalid');
    }
    const h = parseWith(CopyHeader, head);
    // a browser copy is only ever code steps: it is Cleaned or the Original, never "Restored with AI"
    if (h.report.engine.kind !== 'browser')
      throw new HttpError(400, 'A copy from the browser must say it was made in the browser.', 'invalid');
    if ((h.decision === 'enhanced') !== (h.label === 'Cleaned') || h.label === 'Restored with AI')
      throw new HttpError(400, 'The label does not match what was done.', 'invalid');
    const bytes = await body(c, c.app.cfg.maxUploadBytes);
    if (h.decision === 'skipped' && bytes.length > 0) throw new HttpError(400, 'Nothing was changed, so no picture is kept.', 'invalid');
    if (h.decision === 'enhanced' && bytes.length === 0) throw new HttpError(400, 'The cleaned picture is missing.', 'invalid');
    let image: { bytes: Buffer; ext: string } | null = null;
    if (bytes.length > 0) {
      const kind = detect(bytes.subarray(0, 16));
      if (!kind || (kind.ext !== 'png' && kind.ext !== 'jpg'))
        throw new HttpError(415, 'The copy must be a PNG or JPEG picture.', 'bad_type');
      image = { bytes, ext: kind.ext };
    }
    const row = await keepResult(c.app, {
      space: c.spaceId,
      fileId: f.id,
      page,
      jobId: null,
      profile: h.profile,
      source: 'browser',
      out: h,
      options: h.options,
      image,
      review: h.decision === 'enhanced' ? reviewFor(c) : null,
      by: c.user.id,
    });
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'restoration.copy',
      target: f.id,
      detail: { decision: row.decision },
      rid: c.rid,
    });
    return { result: studio(c, row) };
  });

  r.add(restoration.image, { guard: { feature: VIEW, action: 'view' }, raw: true }, async (c) => {
    const row = c.app.db.one<RestorationRow>('SELECT * FROM restorations WHERE id=? AND space_id=?', c.params.rid ?? '', c.spaceId);
    if (!row?.image) throw new HttpError(404, 'That picture is not here.', 'not_found');
    visibleFile(c, row.file_id);
    // a copy that was rejected or not kept is visible in Studio only
    if (!shownOf(row) && !mayStudio(c)) throw new HttpError(404, 'That picture is not here.', 'not_found');
    const bytes = await readFile(imagePath(c.app, row.image)).catch(() => null);
    if (!bytes) throw new HttpError(404, 'This picture is not on the disk. Tell your administrator.', 'file_missing');
    c.res.writeHead(200, {
      ...securityHeaders(null, c.app.cfg),
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Type': row.image.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'Content-Length': String(bytes.length),
      'Cache-Control': 'private, no-store',
    });
    c.res.end(bytes);
  });

  r.add(restoration.review, { guard: { feature: RUN, action: 'approve' } }, async (c, i) => {
    if (!mayStudio(c)) throw noStudio();
    const row = c.app.db.one<RestorationRow>('SELECT * FROM restorations WHERE id=? AND space_id=?', c.params.rid ?? '', c.spaceId);
    if (!row) throw new HttpError(404, 'That result is not here.', 'not_found');
    visibleFile(c, row.file_id);
    if (row.decision !== 'enhanced') throw new HttpError(409, 'Only a cleaned copy can be accepted or rejected.', 'conflict');
    c.app.db.run(
      'UPDATE restorations SET review=?, review_note=?, reviewed_by=? WHERE id=?',
      i.decision === 'accept' ? 'accepted' : 'rejected',
      i.note,
      c.user.id,
      row.id,
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: `restoration.${i.decision}`,
      target: row.file_id,
      rid: c.rid,
    });
    const now = c.app.db.one<RestorationRow>('SELECT * FROM restorations WHERE id=?', row.id);
    if (!now) throw new HttpError(404, 'That result is not here.', 'not_found');
    return { result: studio(c, now) };
  });
}
