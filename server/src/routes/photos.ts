import { rm } from 'node:fs/promises';
import { MAX_CUTS, photos, type AlbumPhoto } from '../../../shared/contract/photos.ts';
import { audit } from '../audit.ts';
import { decideFeature } from '../authz.ts';
import { newId, now } from '../db.ts';
import { filePath, type FileRow } from '../files.ts';
import { HttpError } from '../http.ts';
import type { Ctx, Routes } from '../router.ts';
import { facesAllowed } from './faces.ts';
import { fileVisible } from './features.ts';
import { loadFile } from './library.ts';

// Module 5 photos. Feature 12 (album page splitter, "simple rectangles"): a person draws the rectangles; the browser cuts each one out and adds
// it as a new photo (the ordinary upload), and this records which page and which rectangle it came from. Finding the rectangles by itself needs
// an engine, which is not connected. Caption and tags are typed by a person. Nothing here changes the album page.
const SPLIT = 12;
const LIBRARY = 1;
const READER = 37; // who may open a file's page (as GET /api/files/:id)
const FACES = 77;
const PERMISSION = 136;

interface CutRow {
  id: string;
  album_id: string;
  photo_id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  by: string;
  at: string;
}

/** A photo (or, for the kind switch, a picture file) this person may open. */
function visible(c: Ctx, id: string): FileRow {
  const f = loadFile(c.app, c.spaceId, id);
  if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
  return f;
}
function aPhoto(c: Ctx, id: string): FileRow {
  const f = visible(c, id);
  if (f.kind !== 'photo') throw new HttpError(400, 'This works on photos only.', 'not_photo');
  return f;
}
function cutOut(c: Ctx, r: CutRow): AlbumPhoto {
  return {
    id: r.id,
    fileId: r.photo_id,
    name: c.app.db.one<{ name: string }>('SELECT name FROM files WHERE id=?', r.photo_id)?.name ?? '',
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    by: c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', r.by)?.name ?? 'Someone',
    at: r.at,
  };
}
const CUTS = "SELECT a.* FROM album_photos a JOIN files f ON f.id=a.photo_id AND f.status='active'";
function infoOf(c: Ctx, f: FileRow): { caption: string; tags: string[]; albumId: string | null } {
  return {
    caption: f.note,
    tags: c.app.db.all<{ tag: string }>('SELECT tag FROM photo_tags WHERE file_id=? ORDER BY tag', f.id).map((t) => t.tag),
    albumId: c.app.db.one<{ album_id: string }>('SELECT album_id FROM album_photos WHERE photo_id=?', f.id)?.album_id ?? null,
  };
}

export function photoRoutes(r: Routes): void {
  r.add(photos.album, { guard: { feature: SPLIT, action: 'view' } }, async (c) => {
    const page = aPhoto(c, c.params.id ?? '');
    const list = c.app.db
      .all<CutRow>(`${CUTS} WHERE a.album_id=? ORDER BY a.y, a.x`, page.id)
      .filter((x) => fileVisible(c.app, c.actor, loadFile(c.app, c.spaceId, x.photo_id)))
      .map((x) => cutOut(c, x));
    return { photos: list, state: list.length ? ('done' as const) : ('needs_review' as const), max: MAX_CUTS };
  });

  r.add(photos.cut, { guard: { feature: SPLIT, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const page = aPhoto(c, c.params.id ?? '');
    const piece = aPhoto(c, i.photoFileId);
    if (piece.id === page.id) throw new HttpError(400, 'A page cannot be a photo of itself.', 'bad_input');
    // Only the piece the person has just added can be recorded as cut from the page, so nobody relabels someone else's photo.
    if (piece.uploaded_by !== c.user.id)
      throw new HttpError(403, 'Only the photo you just cut out can be added to the page.', 'not_allowed');
    if (app.db.one('SELECT 1 AS x FROM album_photos WHERE album_id=?', piece.id))
      throw new HttpError(409, 'That photo is an album page with photos of its own.', 'conflict');
    const id = newId();
    app.db.tx(() => {
      if ((app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM album_photos WHERE album_id=?', page.id)?.n ?? 0) >= MAX_CUTS)
        throw new HttpError(413, `A page can have at most ${MAX_CUTS} photos cut from it.`, 'space_limit');
      if (app.db.one('SELECT 1 AS x FROM album_photos WHERE photo_id=?', piece.id))
        throw new HttpError(409, 'That photo was already cut from a page.', 'conflict');
      app.db.run(
        'INSERT INTO album_photos(id,space_id,album_id,photo_id,x,y,w,h,by,at) VALUES(?,?,?,?,?,?,?,?,?,?)',
        id,
        c.spaceId,
        page.id,
        piece.id,
        i.x,
        i.y,
        i.w,
        i.h,
        c.user.id,
        now(),
      );
      // The piece is as private as its page: same living rule, same collection.
      app.db.run('UPDATE files SET living=?, collection_id=? WHERE id=?', page.living, page.collection_id, piece.id);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'album.photo_cut',
        target: id,
        detail: { page: page.id, photo: piece.id },
        rid: c.rid,
      });
    });
    const row = app.db.one<CutRow>('SELECT * FROM album_photos WHERE id=?', id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { photo: cutOut(c, row) };
  });

  // Taking a photo back off the page removes the cut-out photo (the page itself is untouched). The person who cut it, or an Admin.
  r.add(photos.uncut, { guard: { feature: SPLIT, action: 'correct' } }, async (c) => {
    const { app } = c;
    const row = app.db.one<CutRow>('SELECT * FROM album_photos WHERE id=? AND space_id=?', c.params.id ?? '', c.spaceId);
    if (!row) throw new HttpError(404, 'Not found.', 'not_found');
    const piece = visible(c, row.photo_id);
    if (row.by !== c.user.id && decideFeature(app, c.actor, LIBRARY, 'admin').outcome !== 'allow')
      throw new HttpError(403, 'Only the person who cut this photo out, or an Admin, can take it back.', 'not_allowed');
    app.db.tx(() => {
      app.db.run('DELETE FROM album_photos WHERE id=?', row.id);
      app.db.run("UPDATE files SET status='removed' WHERE id=?", piece.id);
      app.db.run(
        'UPDATE space_usage SET used_bytes=MAX(0,used_bytes-?), used_files=MAX(0,used_files-1) WHERE space_id=?',
        piece.size,
        c.spaceId,
      );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'album.photo_uncut',
        target: row.id,
        detail: { page: row.album_id, photo: piece.id },
        rid: c.rid,
      });
    });
    await rm(filePath(app, c.spaceId, piece.id), { force: true });
    return { ok: true as const };
  });

  r.add(photos.info, { guard: { feature: READER, action: 'view' } }, async (c) => infoOf(c, aPhoto(c, c.params.id ?? '')));

  r.add(photos.saveInfo, { guard: { feature: LIBRARY, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const f = aPhoto(c, c.params.id ?? '');
    // The first spelling of a tag is kept; the same tag in other capitals is not added twice.
    const tags = i.tags.filter((t, n) => i.tags.findIndex((u) => u.toLowerCase() === t.toLowerCase()) === n);
    app.db.tx(() => {
      app.db.run('UPDATE files SET note=? WHERE id=?', i.caption, f.id);
      app.db.run('DELETE FROM photo_tags WHERE file_id=?', f.id);
      for (const t of tags)
        app.db.run('INSERT INTO photo_tags(file_id,space_id,tag,by,at) VALUES(?,?,?,?,?)', f.id, c.spaceId, t, c.user.id, now());
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'photo.described',
        target: f.id,
        detail: { tags: tags.length },
        rid: c.rid,
      });
    });
    return infoOf(c, { ...f, note: i.caption });
  });

  // "Document sent by mistake": a person says what the picture really is. Only pictures can switch, and names on faces must go first.
  r.add(photos.kind, { guard: { feature: LIBRARY, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const f = visible(c, c.params.id ?? '');
    if (!f.mime.startsWith('image/') || (f.kind !== 'photo' && f.kind !== 'paper'))
      throw new HttpError(400, 'Only a picture can be switched between photo and document.', 'bad_input');
    if (f.kind === i.kind) return { kind: i.kind };
    if (i.kind === 'paper' && app.db.one('SELECT 1 AS x FROM face_tags WHERE file_id=?', f.id))
      throw new HttpError(409, 'Remove the names on this photo first. A document has no faces.', 'conflict');
    if (i.kind === 'paper' && app.db.one('SELECT 1 AS x FROM album_photos WHERE album_id=? OR photo_id=?', f.id, f.id))
      throw new HttpError(409, 'This photo belongs to an album page. Take the cut-out photos back first.', 'conflict');
    app.db.run('UPDATE files SET kind=? WHERE id=?', i.kind, f.id);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'file.kind',
      target: f.id,
      detail: { from: f.kind, to: i.kind },
      rid: c.rid,
    });
    return { kind: i.kind };
  });

  r.add(photos.facesRule, { guard: { feature: FACES, action: 'view' } }, async (c) => ({ allowed: facesAllowed(c.app, c.spaceId) }));

  r.add(photos.setFacesRule, { guard: { feature: PERMISSION, action: 'admin' } }, async (c, i) => {
    const { app } = c;
    app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?,'faces.allowed',?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      c.spaceId,
      i.allowed ? 'on' : 'off',
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: i.allowed ? 'faces.switched_on' : 'faces.switched_off',
      target: c.spaceId,
      rid: c.rid,
    });
    return { allowed: i.allowed };
  });
}
