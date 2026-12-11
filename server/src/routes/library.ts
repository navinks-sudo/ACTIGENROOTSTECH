import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { FileOut, library } from '../../../shared/contract/library.ts';
import { sourceNote, splitLines } from '../../../shared/recordText.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { newId, now } from '../db.ts';
import { filePath, sendFile, storeUpload, type FileRow } from '../files.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { limitFor } from '../limits.ts';
import type { Ctx, Routes } from '../router.ts';
import { token } from '../crypto.ts';
import { csv, docx, gedWithNote, MIME, pdf, picturePdf, plainText, readJpeg, type RecordDoc } from '../recordExport.ts';
import { stripJpegExif } from '../sniff.ts';
import { recall, remember, idemKey } from '../idempotency.ts';
import { latestSteps, markExported, refreshJob } from '../pipeline.ts';
import { fileVisible } from './features.ts';
import { imagePath } from '../restorer.ts';
import { gedcomFor } from './people.ts';

const toOut = (f: FileRow): FileOut => ({
  id: f.id,
  name: f.name,
  ext: f.ext,
  mime: f.mime,
  kind: z.enum(['paper', 'photo', 'tape', 'film', 'text']).catch('paper').parse(f.kind),
  size: f.size,
  living: z.enum(['yes', 'no', 'unsure', 'opened']).catch('unsure').parse(f.living),
  scan: f.scan === 'clean' ? 'clean' : 'not_scanned',
  pages: f.pages,
  collectionId: f.collection_id,
  note: f.note,
  created: f.created,
  sample: !!f.sample,
});
export function loadFile(app: App, spaceId: string, id: string): FileRow {
  const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", id, spaceId);
  if (!f) throw new HttpError(404, 'That file is not here.', 'not_found');
  return f;
}
const PAGE_FEATURE = 37; // the reader: page text is what a reading (by hand or by the engine) produces
export const parsePage = (raw: string | undefined, max: number): number => {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new HttpError(404, 'That page is not here.', 'not_found');
  return n;
};
interface PageRow {
  page: number;
  text: string;
  state: 'draft' | 'checked';
  by: string;
  at: string;
}
const who = (app: App, id: string): string => app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone';
const pageOut = (app: App, r: { page: number; text: string; state: string; by: string; at: string }): PageRow => ({
  page: r.page,
  text: r.text,
  state: r.state === 'checked' ? 'checked' : 'draft',
  by: who(app, r.by),
  at: r.at,
});

export function libraryRoutes(r: Routes): void {
  r.add(library.files, { guard: { feature: 156, action: 'view' } }, async (c, i) => {
    const { app } = c;
    const where = ['f.space_id=?', "f.status='active'"];
    const p: (string | number)[] = [c.spaceId];
    if (i.collection) {
      where.push('f.collection_id=?');
      p.push(i.collection);
    }
    if (i.kind) {
      where.push('f.kind=?');
      p.push(i.kind);
    }
    if (i.q) {
      where.push("f.name LIKE ? ESCAPE '\\'");
      p.push(`%${i.q.replace(/[%_\\]/g, '\\$&')}%`);
    }
    const rows = app.db
      .all<FileRow>(`SELECT * FROM files f WHERE ${where.join(' AND ')} ORDER BY f.created DESC`, ...p)
      .filter((f) => fileVisible(app, c.actor, f));
    const u = app.db.one<{ used_bytes: number; used_files: number }>(
      'SELECT used_bytes,used_files FROM space_usage WHERE space_id=?',
      c.spaceId,
    );
    return {
      files: rows.slice(i.offset, i.offset + i.limit).map(toOut),
      total: rows.length,
      quota: {
        usedBytes: u?.used_bytes ?? 0,
        usedFiles: u?.used_files ?? 0,
        limitBytes: limitFor(app, c.spaceId, 'limit.space_bytes', app.cfg.spaceQuotaBytes),
        limitFiles: limitFor(app, c.spaceId, 'limit.space_files', app.cfg.spaceFiles),
      },
    };
  });

  r.add(library.file, { guard: { feature: PAGE_FEATURE, action: 'view' } }, async (c) => {
    const f = loadFile(c.app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const pages = c.app.db.all<{ page: number; text: string; state: string; by: string; at: string }>(
      'SELECT page,text,state,by,at FROM transcripts WHERE file_id=? ORDER BY page',
      f.id,
    );
    return { file: toOut(f), pages: pages.map((x) => pageOut(c.app, x)), steps: latestSteps(c.app, f.id) };
  });

  r.add(library.upload, { guard: { feature: 'n', action: 'run' }, raw: true }, async (c) => {
    const decode = (v: string | string[] | undefined): string => {
      try {
        return decodeURIComponent(Array.isArray(v) ? (v[0] ?? '') : (v ?? ''));
      } catch {
        throw new HttpError(400, 'The file name could not be read.', 'bad_name');
      }
    };
    const living = z
      .enum(['yes', 'no', 'unsure'])
      .catch('unsure')
      .parse(decode(c.req.headers['x-living']) || 'unsure');
    const col = decode(c.req.headers['x-collection']);
    if (col && !c.app.db.one('SELECT 1 AS x FROM collections WHERE id=? AND space_id=?', col, c.spaceId))
      throw new HttpError(404, 'That collection is not here.', 'not_found');
    const guestCap = c.actor.kind === 'guest' ? limitFor(c.app, null, 'guest.files', 3) : null;
    // the same upload sent again with the same Idempotency-Key gives back the first file instead of a second copy
    const key = idemKey(c);
    const print = `${decode(c.req.headers['x-file-name'])}|${c.req.headers['content-length'] ?? ''}|${col}`;
    const before = key ? recall(c.app, c.spaceId, c.user.id, 'upload', key, print) : null;
    const again = before
      ? c.app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", before, c.spaceId)
      : undefined;
    if (again) {
      await new Promise((done) => c.req.on('end', done).on('error', done).resume());
      return { file: toOut(again) };
    }
    const row = await storeUpload(c.app, {
      req: c.req,
      spaceId: c.spaceId,
      userId: c.user.id,
      role: c.actor.baseRole,
      suppliedName: decode(c.req.headers['x-file-name']) || 'upload',
      living,
      collectionId: col || null,
      kindHint: decode(c.req.headers['x-kind']) === 'paper' ? 'paper' : null,
      guestFileCap: guestCap,
      rid: c.rid,
    });
    if (key) remember(c.app, c.spaceId, c.user.id, 'upload', key, print, row.id);
    return { file: toOut(row) };
  });

  r.add(library.content, { guard: { feature: 147, action: 'view' }, raw: true }, async (c, i) => {
    const f = loadFile(c.app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'file.view', target: f.id, rid: c.rid });
    await sendFile(c.app, c.req, c.res, f, { attachment: i.inline === '0', stripGps: false, rid: c.rid });
  });

  r.add(library.savePage, { guard: { feature: PAGE_FEATURE, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const f = loadFile(app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const page = parsePage(c.params.page, f.pages);
    const at = now();
    app.db.tx(() => {
      app.db.run(
        "INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?, 'draft', ?,?) ON CONFLICT(file_id,page) DO UPDATE SET text=excluded.text, state='draft', by=excluded.by, at=excluded.at",
        f.id,
        page,
        c.spaceId,
        i.text,
        c.user.id,
        at,
      );
      app.db.run(
        'INSERT INTO transcript_versions(file_id,page,space_id,text,by,at) VALUES(?,?,?,?,?,?)',
        f.id,
        page,
        c.spaceId,
        i.text,
        c.user.id,
        at,
      );
      // whatever the run took from the file, the words are now a person's
      app.db.run("UPDATE doc_pages SET source='person' WHERE file_id=? AND page=? AND source='file_text'", f.id, page);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'page.saved',
        target: `${f.id}#${page}`,
        detail: { chars: i.text.length },
        rid: c.rid,
      });
    });
    return { page: pageOut(app, { page, text: i.text, state: 'draft', by: c.user.id, at }) };
  });

  r.add(library.checkPage, { guard: { feature: PAGE_FEATURE, action: 'approve' } }, async (c) => {
    const { app } = c;
    const f = loadFile(app, c.spaceId, c.params.id ?? '');
    const page = parsePage(c.params.page, f.pages);
    const row = app.db.one<{ page: number; text: string; state: string; by: string; at: string }>(
      'SELECT page,text,state,by,at FROM transcripts WHERE file_id=? AND page=?',
      f.id,
      page,
    );
    if (!row) throw new HttpError(404, 'There is no text on that page yet.', 'not_found');
    if (row.by === c.user.id) throw new HttpError(403, 'A second person has to check this page.', 'self_approval');
    app.db.run("UPDATE transcripts SET state='checked' WHERE file_id=? AND page=?", f.id, page);
    // a page waiting for a person in a run is approved by this check
    for (const j of app.db.all<{ job_id: string }>(
      "UPDATE doc_pages SET state='approved', reason='Checked and approved by a person.', updated=? WHERE file_id=? AND page=? AND state IN ('needs_review','ready') RETURNING job_id",
      app.clock(),
      f.id,
      page,
    ))
      refreshJob(app, j.job_id);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'page.checked',
      target: `${f.id}#${page}`,
      rid: c.rid,
    });
    return { page: pageOut(app, { ...row, state: 'checked' }) };
  });

  r.add(library.history, { guard: { feature: PAGE_FEATURE, action: 'view' } }, async (c) => {
    const f = loadFile(c.app, c.spaceId, c.params.id ?? '');
    if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    const rows = c.app.db.all<{ text: string; by: string; at: string }>(
      'SELECT text,by,at FROM transcript_versions WHERE file_id=? AND page=? ORDER BY id DESC LIMIT 100',
      f.id,
      parsePage(c.params.page, f.pages),
    );
    return { versions: rows.map((x) => ({ text: x.text, by: who(c.app, x.by), at: x.at })) };
  });

  // One record taken out as a spreadsheet, a Word file, a PDF or the tree file (feature 151, the export class). The guard applies the role, the
  // Owner's approval for a Member and the space's export gate; the handler adds the living-people rule, so a hidden button is never the only guard.
  const recordDoc = (c: Ctx, f: FileRow, notes: boolean): RecordDoc => {
    const space = c.app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? 'your space';
    const kind = z.enum(['paper', 'photo', 'tape', 'film', 'text']).catch('paper').parse(f.kind);
    const pages = c.app.db.all<{ page: number; text: string; state: string }>(
      'SELECT page,text,state FROM transcripts WHERE file_id=? ORDER BY page',
      f.id,
    );
    return {
      name: f.name,
      kind: { paper: 'Paper', text: 'Text file', photo: 'Photo', tape: 'Recording', film: 'Film' }[kind],
      added: f.created,
      space,
      pages: pages.map((p) => ({ page: p.page, text: p.text, state: p.state === 'checked' ? 'checked' : 'draft' })),
      source: notes ? sourceNote({ name: f.name, kind, created: f.created, note: f.note }, space) : null,
    };
  };
  const exportable = (c: Ctx, id: string, format: string, living: boolean): FileRow => {
    const f = loadFile(c.app, c.spaceId, id);
    if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
    // The tree file never holds anyone who might be alive; the typed words of a file that might show someone alive need an Owner.
    if (format !== 'ged' && f.living !== 'no' && f.living !== 'opened' && !(living && c.actor.baseRole === 'Admin'))
      throw new HttpError(
        403,
        'This file might show someone who is alive, so only an Owner can take it out. An Owner can open it first.',
        'living',
      );
    return f;
  };
  /** The searchable PDF with the page picture can place a JPEG only, for now. Other files say so plainly. */
  const withPicture = (f: FileRow, format: string, picture: string): boolean => {
    if (format !== 'pdf' || picture !== '1') return false;
    if (f.mime !== 'image/jpeg')
      throw new HttpError(
        400,
        'Only JPEG pictures can be placed in a PDF for now. The PDF of the typed words works for this file.',
        'not_jpeg',
      );
    return true;
  };
  /** The typed lines of each page, as they are hidden behind the picture. One PDF page for each typed page. */
  const hiddenLines = (d: RecordDoc): { page: number; lines: string[] }[] =>
    (d.pages.length ? d.pages : [{ page: 1, text: '' }]).map((p) => ({ page: p.page, lines: splitLines(p.text).map((l) => l.text) }));
  const baseName = (f: FileRow): string => f.name.replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[^A-Za-z0-9._ -]/g, '_') || 'record';

  r.add(library.exportPreview, { guard: { feature: 151, action: 'view' } }, async (c, i) => {
    const f = exportable(c, c.params.id ?? '', i.format, i.living === '1');
    const d = recordDoc(c, f, i.notes === '1');
    let text: string;
    let people: number | null = null;
    let leftOut: number | null = null;
    if (i.format === 'ged') {
      const g = gedcomFor(c.app, c.spaceId, false);
      text = gedWithNote(g.text, d.source);
      people = g.people;
      leftOut = g.leftOut;
    } else if (withPicture(f, i.format, i.picture))
      text = hiddenLines(d)
        .map((p) => [`Page ${p.page}: the picture, with these words hidden on top`, ...p.lines].join('\n'))
        .join('\n\n');
    else text = i.format === 'csv' ? csv(d).replace('\uFEFF', '').replace(/\r\n/g, '\n') : plainText(d);
    const cap = 200_000;
    return {
      format: i.format,
      filename: `${baseName(f)}.${i.format}`,
      text: text.slice(0, cap),
      truncated: text.length > cap,
      pages: d.pages.length,
      people,
      leftOut,
    };
  });

  r.add(library.exportRecord, { guard: { feature: 151, action: 'export' }, raw: true }, async (c, i) => {
    const { app } = c;
    const f = exportable(c, c.params.id ?? '', i.format, i.living === '1');
    const d = recordDoc(c, f, i.notes === '1');
    let bytes: Buffer;
    let people: number | null = null;
    let leftOut: number | null = null;
    if (i.format === 'csv') bytes = Buffer.from(csv(d), 'utf8');
    else if (i.format === 'docx') bytes = await docx(d);
    else if (withPicture(f, i.format, i.picture)) {
      // The place the picture was taken is removed from the copy that leaves the space.
      const jpeg = readJpeg(stripJpegExif(await readFile(filePath(app, c.spaceId, f.id))));
      if (!jpeg) throw new HttpError(400, 'This JPEG could not be read, so it cannot be placed in a PDF.', 'not_jpeg');
      bytes = picturePdf(hiddenLines(d).map((p) => ({ picture: jpeg, lines: p.lines })));
    } else if (i.format === 'pdf') bytes = pdf(d);
    else {
      const g = gedcomFor(app, c.spaceId, false);
      bytes = Buffer.from(gedWithNote(g.text, d.source), 'utf8');
      people = g.people;
      leftOut = g.leftOut;
    }
    markExported(app, c.spaceId, [f.id]);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export.record',
      target: f.id,
      detail: {
        format: i.format,
        picture: i.format === 'pdf' && i.picture === '1',
        pages: d.pages.length,
        notes: i.notes === '1',
        people,
        leftOut,
      },
      rid: c.rid,
    });
    c.res.writeHead(200, {
      ...securityHeaders(token(9), app.cfg),
      'Content-Type': MIME[i.format],
      'Content-Disposition': `attachment; filename="${baseName(f)}.${i.format}"`,
      'Content-Length': String(bytes.length),
      'Cache-Control': 'no-store',
    });
    c.res.end(bytes);
  });

  r.add(library.edit, { guard: { feature: 1, action: 'correct' } }, async (c, i) => {
    const f = loadFile(c.app, c.spaceId, c.params.id ?? '');
    if (i.collectionId && !c.app.db.one('SELECT 1 AS x FROM collections WHERE id=? AND space_id=?', i.collectionId, c.spaceId))
      throw new HttpError(404, 'That collection is not here.', 'not_found');
    const note = i.note ?? f.note;
    const col = i.collectionId === undefined ? f.collection_id : i.collectionId;
    c.app.db.run('UPDATE files SET note=?, collection_id=? WHERE id=?', note, col, f.id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'file.edit', target: f.id, rid: c.rid });
    return { file: toOut({ ...f, note, collection_id: col }) };
  });

  // Only a person who may change the living-people rules (feature 135) can open a file that might show someone alive.
  r.add(library.living, { guard: { feature: 135, action: 'admin' } }, async (c, i) => {
    const f = loadFile(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run('UPDATE files SET living=? WHERE id=?', i.living, f.id);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'file.living',
      target: f.id,
      detail: { to: i.living },
      rid: c.rid,
    });
    return { file: toOut({ ...f, living: i.living }) };
  });

  r.add(library.collections, { guard: { feature: 156, action: 'view' } }, async (c) => ({
    collections: c.app.db.all<{ id: string; name: string; files: number }>(
      "SELECT c.id,c.name,(SELECT COUNT(*) FROM files f WHERE f.collection_id=c.id AND f.status='active') AS files FROM collections c WHERE c.space_id=? ORDER BY c.name",
      c.spaceId,
    ),
  }));
  r.add(library.addCollection, { guard: { feature: 1, action: 'run' } }, async (c, i) => {
    const id = newId();
    try {
      c.app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', id, c.spaceId, i.name, now());
    } catch {
      throw new HttpError(409, 'A collection with that name already exists.', 'duplicate');
    }
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'collection.add', target: i.name, rid: c.rid });
    return { collection: { id, name: i.name, files: 0 } };
  });

  r.add(library.remove, { guard: { feature: 1, action: 'admin' } }, async (c) => {
    const { app } = c;
    const f = loadFile(app, c.spaceId, c.params.id ?? '');
    app.db.tx(() => {
      app.db.run("UPDATE files SET status='removed' WHERE id=?", f.id);
      app.db.run('DELETE FROM restorations WHERE file_id=? AND space_id=?', f.id, c.spaceId);
      app.db.run(
        'UPDATE space_usage SET used_bytes=MAX(0,used_bytes-?), used_files=MAX(0,used_files-1) WHERE space_id=?',
        f.size,
        c.spaceId,
      );
      audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'file.remove', target: f.name, rid: c.rid });
    });
    await rm(filePath(app, c.spaceId, f.id), { force: true });
    // cleaned copies kept beside it go with it
    await rm(imagePath(app, join('restored', c.spaceId, f.id)), { recursive: true, force: true });
    return { ok: true as const };
  });
}
