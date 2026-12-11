import { z } from 'zod';
import { faces, MAX_BOXES, type FaceTag } from '../../../shared/contract/faces.ts';
import { audit } from '../audit.ts';
import { decideFeature } from '../authz.ts';
import type { App } from '../context.ts';
import { newId, now } from '../db.ts';
import type { FileRow } from '../files.ts';
import { HttpError } from '../http.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';
import { loadFile } from './library.ts';
import { find, outPerson, room, SELECT, type PRow } from './people.ts';

// Naming faces by hand (feature 77, Face finder: "find face boxes and tag by hand"). A person draws a box and says who it is.
// Nothing here finds or matches a face by itself. A person is named only if they agreed (their face permission, feature 136).
const FACES = 77;
const PERMISSION = 136;
const CUTOUT = 120;

/** The space's switch for faces (Module 5 "faces allowed"). On unless an Admin switched it off. */
export const facesAllowed = (app: App, spaceId: string): boolean =>
  app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='faces.allowed'", spaceId)?.value !== 'off';

interface TagRow {
  id: string;
  person_id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  by: string;
  at: string;
}
const Detail = z.object({ person: z.string() });
const TAG = 'SELECT id,person_id,x,y,w,h,by,at FROM face_tags';

/** The photo, if this person may see it. Other kinds of file have no faces to name. */
function photo(c: Ctx, id: string): FileRow {
  const f = loadFile(c.app, c.spaceId, id);
  if (!fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
  if (f.kind !== 'photo') throw new HttpError(400, 'Faces can be named on photos only.', 'not_photo');
  return f;
}
function tagOut(c: Ctx, t: TagRow): FaceTag {
  // A person merged into another one keeps their boxes; they still show under their own (kept) record.
  const p = c.app.db.one<PRow>(`${SELECT} WHERE id=?`, t.person_id);
  return {
    id: t.id,
    personId: t.person_id,
    name: p ? outPerson(c.app, c.actor, p).name : '',
    x: t.x,
    y: t.y,
    w: t.w,
    h: t.h,
    by: c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', t.by)?.name ?? 'Someone',
    at: t.at,
  };
}

export function faceRoutes(r: Routes): void {
  r.add(faces.list, { guard: { feature: FACES, action: 'view' } }, async (c) => {
    const f = photo(c, c.params.id ?? '');
    if (!facesAllowed(c.app, c.spaceId)) return { tags: [], max: MAX_BOXES, allowed: false };
    return {
      tags: c.app.db.all<TagRow>(`${TAG} WHERE file_id=? ORDER BY at, id`, f.id).map((t) => tagOut(c, t)),
      max: MAX_BOXES,
      allowed: true,
    };
  });

  r.add(faces.add, { guard: { feature: FACES, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const f = photo(c, c.params.id ?? '');
    if (!facesAllowed(app, c.spaceId))
      throw new HttpError(403, 'Faces are switched off for this space. An Admin can switch them on under Faces.', 'faces_off');
    const id = newId();
    app.db.tx(() => {
      if ((app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM face_tags WHERE file_id=?', f.id)?.n ?? 0) >= MAX_BOXES)
        throw new HttpError(413, `A photo can have at most ${MAX_BOXES} names. Remove one first.`, 'space_limit');
      let personId: string;
      if (i.personId) {
        const p = find(app, c.spaceId, i.personId);
        if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
        if (!p.face_permission)
          throw new HttpError(
            403,
            `${outPerson(app, c.actor, p).name} has not allowed their face to be named. An Admin can record their permission on the People page.`,
            'face_not_allowed',
          );
        personId = p.id;
      } else {
        // A new name adds a person, as the People page does. They must have agreed, and recording that is the Admin's (as on the People page).
        if (!i.agreed)
          throw new HttpError(403, 'A face can be named only when that person, or their family, has agreed to it.', 'face_not_allowed');
        if (decideFeature(app, c.actor, PERMISSION, 'admin').outcome !== 'allow')
          throw new HttpError(
            403,
            'Only an Admin can record that a new person agreed to have their face named. Choose someone who has already agreed.',
            'face_not_allowed',
          );
        room(app, c.spaceId, 'people', 'limit.people', 20_000);
        personId = newId();
        app.db.run(
          'INSERT INTO people(id,space_id,name,face_permission,face_by,created) VALUES(?,?,?,1,?,?)',
          personId,
          c.spaceId,
          i.newName ?? '',
          c.user.id,
          now(),
        );
        audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.added', target: personId, rid: c.rid });
        audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'face.allowed', target: personId, rid: c.rid });
      }
      app.db.run(
        'INSERT INTO face_tags(id,space_id,file_id,person_id,x,y,w,h,by,at) VALUES(?,?,?,?,?,?,?,?,?,?)',
        id,
        c.spaceId,
        f.id,
        personId,
        i.x,
        i.y,
        i.w,
        i.h,
        c.user.id,
        now(),
      );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'face.named',
        target: id,
        detail: { file: f.id, person: personId },
        rid: c.rid,
      });
    });
    const row = app.db.one<TagRow>(`${TAG} WHERE id=?`, id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { tag: tagOut(c, row) };
  });

  r.add(faces.remove, { guard: { feature: FACES, action: 'correct' } }, async (c) => {
    const { app } = c;
    const t = app.db.one<{ file_id: string; person_id: string }>(
      'SELECT file_id,person_id FROM face_tags WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!t) throw new HttpError(404, 'Not found.', 'not_found');
    photo(c, t.file_id);
    app.db.run('DELETE FROM face_tags WHERE id=?', c.params.id ?? '');
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'face.removed',
      target: c.params.id ?? '',
      detail: { file: t.file_id, person: t.person_id },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(faces.history, { guard: { feature: FACES, action: 'view' } }, async (c) => {
    const f = photo(c, c.params.id ?? '');
    if (!facesAllowed(c.app, c.spaceId)) return { events: [] };
    const rows = c.app.db.all<{ action: string; actor: string | null; detail: string; at: string }>(
      "SELECT action,actor,detail,at FROM audit WHERE space_id=? AND action IN ('face.named','face.removed') AND json_extract(detail,'$.file')=? ORDER BY seq LIMIT 500",
      c.spaceId,
      f.id,
    );
    return {
      events: rows.map((e) => {
        const pid = Detail.safeParse(JSON.parse(e.detail)).data?.person ?? '';
        const p = c.app.db.one<PRow>(`${SELECT} WHERE id=?`, pid);
        return {
          action: e.action === 'face.named' ? ('named' as const) : ('removed' as const),
          name: p ? outPerson(c.app, c.actor, p).name : 'Someone no longer in this space',
          by: c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', e.actor ?? '')?.name ?? 'Someone',
          at: e.at,
        };
      }),
    };
  });

  r.add(faces.picture, { guard: { feature: CUTOUT, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const p = find(app, c.spaceId, c.params.id ?? '');
    if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
    if (i.tagId) {
      const t = app.db.one<{ file_id: string; person_id: string }>(
        'SELECT file_id,person_id FROM face_tags WHERE id=? AND space_id=?',
        i.tagId,
        c.spaceId,
      );
      if (!t || t.person_id !== p.id) throw new HttpError(404, 'That box is not one of this person.', 'not_found');
      photo(c, t.file_id);
      if (!p.face_permission)
        throw new HttpError(403, `${outPerson(app, c.actor, p).name} has not allowed their face to be named.`, 'face_not_allowed');
    }
    app.db.run('UPDATE people SET picture_tag=? WHERE id=?', i.tagId, p.id);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: i.tagId ? 'face.picture_set' : 'face.picture_cleared',
      target: p.id,
      detail: { box: i.tagId },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  // On request (or when the family asks): every box of this person goes at once, with their picture, and permission is switched off.
  r.add(faces.forget, { guard: { feature: PERMISSION, action: 'admin' } }, async (c) => {
    const { app } = c;
    const p = find(app, c.spaceId, c.params.id ?? '');
    if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
    let out = { deletedBoxes: 0, deletedPicture: false };
    app.db.tx(() => {
      const pic = app.db.one<{ picture_tag: string | null }>('SELECT picture_tag FROM people WHERE id=?', p.id)?.picture_tag ?? null;
      const boxes = app.db.run(
        'DELETE FROM face_tags WHERE space_id=? AND person_id IN (SELECT id FROM people WHERE id=? OR merged_into=?)',
        c.spaceId,
        p.id,
        p.id,
      );
      app.db.run('UPDATE people SET face_permission=0, face_by=?, picture_tag=NULL WHERE id=? OR merged_into=?', c.user.id, p.id, p.id);
      out = { deletedBoxes: boxes, deletedPicture: pic !== null };
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'face.data_deleted',
        target: p.id,
        detail: out,
        rid: c.rid,
      });
    });
    return out;
  });
}
