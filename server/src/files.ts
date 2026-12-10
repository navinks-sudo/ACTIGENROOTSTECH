import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream';
import { pipeline as pipe } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { token } from './crypto.ts';
import { now } from './db.ts';
import type { App } from './context.ts';
import { HttpError, securityHeaders } from './http.ts';
import { limitFor } from './limits.ts';
import { detect, isUtf8, safeName, stripJpegExif, type Detected, looksLikeProgram } from './sniff.ts';
import { audit } from './audit.ts';
import { autoStart, currentSettings } from './projectSettings.ts';
import { startRun } from './pipeline.ts';

export interface FileRow {
  id: string;
  space_id: string;
  collection_id: string | null;
  name: string;
  ext: string;
  mime: string;
  kind: string;
  size: number;
  sha256: string;
  uploaded_by: string;
  created: string;
  living: string;
  scan: string;
  pages: number;
  note: string;
  sample: number;
  status: string;
}
export const filePath = (app: App, spaceId: string, id: string): string => join(app.cfg.dataDir, 'files', spaceId, id);

/** Sets room aside for an upload in one statement, so ten uploads at once cannot all pass the same check (finding 2). */
export function reserve(app: App, spaceId: string, bytes: number, quotaBytes: number, maxFiles: number): boolean {
  app.db.run('INSERT OR IGNORE INTO space_usage(space_id) VALUES(?)', spaceId);
  return (
    app.db.run(
      'UPDATE space_usage SET reserved_bytes=reserved_bytes+?1, reserved_files=reserved_files+1 WHERE space_id=?2 AND used_bytes+reserved_bytes+?1<=?3 AND used_files+reserved_files+1<=?4',
      bytes,
      spaceId,
      quotaBytes,
      maxFiles,
    ) === 1
  );
}
export const unreserve = (app: App, spaceId: string, bytes: number): void => {
  app.db.run(
    'UPDATE space_usage SET reserved_bytes=MAX(0,reserved_bytes-?), reserved_files=MAX(0,reserved_files-1) WHERE space_id=?',
    bytes,
    spaceId,
  );
};

export interface UploadInput {
  req: IncomingMessage;
  spaceId: string;
  userId: string;
  role: string;
  suppliedName: string;
  living: 'yes' | 'no' | 'unsure';
  collectionId: string | null;
  guestFileCap: number | null;
  /** "paper": the picture is a page (a scan), so it is filed with the papers, not the photos. Ignored for anything that is not a picture. */
  kindHint?: 'paper' | null;
  rid: string;
}

function countPdfPages(buf: Buffer): number {
  const n = (buf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
  return Math.max(1, n);
}

export async function storeUpload(app: App, u: UploadInput): Promise<FileRow> {
  const declared = Number(u.req.headers['content-length']);
  if (!Number.isInteger(declared) || declared <= 0) throw new HttpError(411, 'Send the size of the file with it.', 'length_required');
  const maxUpload = limitFor(app, u.spaceId, 'limit.max_upload_bytes', app.cfg.maxUploadBytes);
  if (declared > maxUpload) throw new HttpError(413, 'That file is larger than the limit.', 'too_large');
  if (app.cfg.scanRequired && !app.scanner.available)
    throw new HttpError(503, 'Uploads are paused: the virus check is not running.', 'scanner_unavailable');
  if (u.guestFileCap !== null) {
    const have = app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM files WHERE space_id=? AND status='active'", u.spaceId)?.n ?? 0;
    if (have >= u.guestFileCap) throw new HttpError(403, `A guest pass holds ${u.guestFileCap} files.`, 'guest_limit');
  }
  const quota = limitFor(app, u.spaceId, 'limit.space_bytes', app.cfg.spaceQuotaBytes);
  const maxFiles = limitFor(app, u.spaceId, 'limit.space_files', app.cfg.spaceFiles);
  if (!reserve(app, u.spaceId, declared, quota, maxFiles))
    throw new HttpError(413, 'This space is full. Remove something or ask your administrator for more room.', 'space_full');
  const tmpDir = join(app.cfg.dataDir, 'tmp');
  await mkdir(tmpDir, { recursive: true, mode: 0o700 });
  const tmp = join(tmpDir, token(12));
  try {
    const hash = createHash('sha256');
    const head: Buffer[] = [];
    let headLen = 0;
    let received = 0;
    const counter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        received += chunk.length;
        if (received > declared) return cb(new HttpError(413, 'More data arrived than was announced.', 'too_large'));
        hash.update(chunk);
        if (headLen < 65536) {
          head.push(chunk);
          headLen += chunk.length;
        }
        cb(null, chunk);
      },
    });
    await pipe(u.req, counter, createWriteStream(tmp, { mode: 0o600 }));
    if (received !== declared) throw new HttpError(400, 'The upload was cut short.', 'short');
    const first = Buffer.concat(head).subarray(0, 65536);
    const det: Detected | null = detect(first, (b) => isUtf8(b.length >= 65536 ? b.subarray(0, b.length - 4) : b));
    if (!det || looksLikeProgram(u.suppliedName))
      throw new HttpError(415, 'This type of file is not accepted. Pictures, PDFs, sound, film and plain text are.', 'unsupported');
    const scan = await app.scanner.scan(tmp);
    if (scan.state === 'infected') {
      audit(app.db, {
        space: u.spaceId,
        actor: u.userId,
        role: u.role,
        action: 'upload.infected',
        target: safeName(u.suppliedName, det.ext),
        detail: { signature: scan.signature ?? '' },
        rid: u.rid,
      });
      throw new HttpError(422, 'This file was stopped by the virus check and was not stored.', 'infected');
    }
    if (scan.state === 'error' && app.cfg.scanRequired)
      throw new HttpError(503, 'The virus check could not finish. Try again.', 'scan_error');
    const kind = u.kindHint === 'paper' && det.kind === 'photo' && det.inline ? 'paper' : det.kind;
    const pages = det.ext === 'pdf' ? countPdfPages(await readFile(tmp).then((b) => b.subarray(0, 20 * 1024 * 1024))) : 1;
    const id = randomUUID();
    const dest = filePath(app, u.spaceId, id);
    await mkdir(join(app.cfg.dataDir, 'files', u.spaceId), { recursive: true, mode: 0o700 });
    await rename(tmp, dest);
    const name = safeName(u.suppliedName, det.ext);
    const row: FileRow = {
      id,
      space_id: u.spaceId,
      collection_id: u.collectionId,
      name,
      ext: det.ext,
      mime: det.mime,
      kind,
      size: received,
      sha256: hash.digest('hex'),
      uploaded_by: u.userId,
      created: now(),
      living: u.living,
      scan: scan.state === 'clean' ? 'clean' : 'not_scanned',
      pages,
      note: '',
      sample: 0,
      status: 'active',
    };
    app.db.tx(() => {
      app.db.run(
        'INSERT INTO files(id,space_id,collection_id,name,ext,mime,kind,size,sha256,uploaded_by,created,living,scan,pages,note,sample,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        row.id,
        row.space_id,
        row.collection_id,
        row.name,
        row.ext,
        row.mime,
        row.kind,
        row.size,
        row.sha256,
        row.uploaded_by,
        row.created,
        row.living,
        row.scan,
        row.pages,
        row.note,
        row.sample,
        row.status,
      );
      app.db.run(
        'UPDATE space_usage SET used_bytes=used_bytes+?1, used_files=used_files+1, reserved_bytes=MAX(0,reserved_bytes-?2), reserved_files=MAX(0,reserved_files-1) WHERE space_id=?3',
        received,
        declared,
        u.spaceId,
      );
      audit(app.db, {
        space: u.spaceId,
        actor: u.userId,
        role: u.role,
        action: 'file.add',
        target: name,
        detail: { bytes: received, kind, scan: row.scan },
        rid: u.rid,
      });
      autoStart(app, row);
      // "Start by itself" also sends the new file's pages through the page run, workflow or not.
      if (row.collection_id && currentSettings(app, row.collection_id).settings.auto_start)
        startRun(app, { space: u.spaceId, user: u.userId, files: [row] });
    });
    return row;
  } catch (e) {
    unreserve(app, u.spaceId, declared);
    await rm(tmp, { force: true });
    throw e;
  }
}

const RANGE = /^bytes=(\d*)-(\d*)$/;
/** Sends a stored file. The source is closed however the transfer ends (finding 4), and a file missing from disk is a plain 404 (finding 5). */
export async function sendFile(
  app: App,
  req: IncomingMessage,
  res: ServerResponse,
  f: FileRow,
  opts: { attachment: boolean; stripGps: boolean; rid: string },
): Promise<void> {
  const path = filePath(app, f.space_id, f.id);
  const st = await stat(path).catch(() => null);
  if (!st?.isFile()) {
    audit(app.db, { space: f.space_id, actor: null, role: null, action: 'file.missing', target: f.id, rid: opts.rid });
    throw new HttpError(404, 'This file is not on the disk. Tell your administrator.', 'file_missing');
  }
  const inline = !opts.attachment && /^(image|audio|video)\//.test(f.mime) && f.ext !== 'tif';
  const base: Record<string, string> = {
    ...securityHeaders(null, app.cfg),
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Type': f.mime,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${f.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    'Cache-Control': 'private, no-store',
    'Accept-Ranges': 'bytes',
  };
  if (opts.stripGps && f.ext === 'jpg') {
    const clean = stripJpegExif(await readFile(path));
    res.writeHead(200, { ...base, 'Content-Length': String(clean.length) });
    res.end(clean);
    return;
  }
  const m = RANGE.exec(req.headers.range ?? '');
  let start = 0;
  let end = st.size - 1;
  let status = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) {
      start = Number(m[1]);
      end = m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
    } else {
      start = Math.max(0, st.size - Number(m[2]));
    }
    if (start > end || start >= st.size) {
      res.writeHead(416, { ...base, 'Content-Range': `bytes */${st.size}` });
      res.end();
      return;
    }
    status = 206;
    base['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
  }
  res.writeHead(status, { ...base, 'Content-Length': String(end - start + 1) });
  pipeline(createReadStream(path, { start, end }), res, () => {}); // closes the file whether the client finishes or leaves
}
