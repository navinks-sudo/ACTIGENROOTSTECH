import type { z } from 'zod';
import { people, type PersonOut, type Sex } from '../../../shared/contract/people.ts';
import { nameReasons, soundex, surnameOf as surname } from '../../../shared/names.ts';
import { audit } from '../audit.ts';
import type { Actor } from '../authz.ts';
import type { App } from '../context.ts';
import { sha256, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { sendFile, type FileRow } from '../files.ts';
import { HttpError } from '../http.ts';
import { limitFor } from '../limits.ts';
import { hidesLiving, isPrivate, LIVING_NAME } from '../privacy.ts';
import type { Routes } from '../router.ts';
import type { UserRow } from '../session.ts';
import { sharedAnswer } from './chat.ts';
import { fileVisible } from './features.ts';

export interface PRow {
  id: string;
  name: string;
  born: string;
  died: string;
  deceased: number;
  minor: number;
  opened: number;
  face_permission: number;
  notes: string;
  sample: number;
  created: string;
  /** Left out by the queries that pick their own columns; read as unknown then. */
  sex?: string;
}
export const SELECT = 'SELECT id,name,born,died,deceased,minor,opened,face_permission,notes,sample,created,sex FROM people';
const sexOf = (v: string | undefined): Sex => (v === 'female' || v === 'male' ? v : 'unknown');
/** Someone following a share link: not signed in, sees what a guest sees. */
const GHOST: UserRow = {
  id: '',
  email: '',
  name: '',
  space_id: null,
  role: 'Guest',
  must_change: 0,
  temp_until: null,
  status: 'active',
  mfa_enabled: 0,
  mfa_required: 0,
  ends_at: null,
  reach: '[]',
};

export const isLiving = (app: App, space: string, p: PRow): boolean =>
  isPrivate(app, { born: p.born, died: p.died, deceased: p.deceased, minor: p.minor, opened: p.opened }, space);
export function outPerson(app: App, a: Actor, p: PRow): PersonOut {
  const living = isLiving(app, a.spaceId ?? '', p);
  const masked = living && hidesLiving(app, a);
  return {
    id: p.id,
    name: masked ? LIVING_NAME : p.name,
    born: masked ? '' : p.born,
    died: masked ? '' : p.died,
    deceased: !!p.deceased,
    minor: !!p.minor,
    opened: !!p.opened,
    living,
    masked,
    facePermission: !!p.face_permission,
    notes: masked ? '' : p.notes,
    sample: !!p.sample,
    sex: masked ? 'unknown' : sexOf(p.sex),
  };
}
/** Feature 120: the face box chosen as this person's picture, if its photo may be opened by this person and faces are on. */
function pictureOf(app: App, a: Actor, id: string): { fileId: string; x: number; y: number; w: number; h: number } | null {
  if (
    app.db.one<{ value: string }>(
      "SELECT value FROM space_settings WHERE space_id=(SELECT space_id FROM people WHERE id=?) AND key='faces.allowed'",
      id,
    )?.value === 'off'
  )
    return null;
  const t = app.db.one<{ file_id: string; x: number; y: number; w: number; h: number; living: string; collection_id: string | null }>(
    "SELECT t.file_id,t.x,t.y,t.w,t.h,f.living,f.collection_id FROM people p JOIN face_tags t ON t.id=p.picture_tag JOIN files f ON f.id=t.file_id AND f.status='active' WHERE p.id=?",
    id,
  );
  return t && fileVisible(app, a, t) ? { fileId: t.file_id, x: t.x, y: t.y, w: t.w, h: t.h } : null;
}
export const find = (app: App, space: string, id: string): PRow | undefined =>
  app.db.one<PRow>(`${SELECT} WHERE id=? AND space_id=? AND merged_into IS NULL`, id, space);
const one = (app: App, space: string, id: string): PRow => {
  const p = find(app, space, id);
  if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
  return p;
};
/** A cap per space on rows anyone can add, so one member cannot fill the database (finding 14). */
export function room(
  app: App,
  space: string,
  table: 'people' | 'events' | 'links' | 'items',
  key: string,
  fallback: number,
  adding = 1,
): void {
  const n = app.db.one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE space_id=?`, space)?.n ?? 0;
  if (n + adding > limitFor(app, space, key, fallback))
    throw new HttpError(413, 'This space has reached its limit for that. Ask the Admin.', 'space_limit');
}
const norm = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const year = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
const esc = (s: string): string => s.replace(/[%_\\]/g, '\\$&');
interface LinkRow {
  id: string;
  from_id: string;
  to_id: string;
  kind: 'parent' | 'partner';
  state: 'confirmed' | 'suggested';
}
const linkOut = (
  l: LinkRow,
): { id: string; fromId: string; toId: string; kind: 'parent' | 'partner'; state: 'confirmed' | 'suggested' } => ({
  id: l.id,
  fromId: l.from_id,
  toId: l.to_id,
  kind: l.kind,
  state: l.state,
});
interface EvRow {
  id: string;
  person_id: string;
  year: number;
  title: string;
  place: string;
  file_id: string | null;
}
const evOut = (e: EvRow): { id: string; personId: string; year: number; title: string; place: string; fileId: string | null } => ({
  id: e.id,
  personId: e.person_id,
  year: e.year,
  title: e.title,
  place: e.place,
  fileId: e.file_id,
});

/** The tree file for a space. Anyone who might be alive is left out unless asked for (finding 16). */
export function gedcomFor(app: App, space: string, withLiving: boolean): { text: string; people: number; leftOut: number } {
  const all = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY created`, space);
  const keep = all.filter((p) => withLiving || !isLiving(app, space, p));
  const ids = new Map(keep.map((p, n) => [p.id, n + 1]));
  const lines = ['0 HEAD', '1 SOUR ACTIGEN', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8'];
  const clean = (s: string): string => s.replace(/[\r\n@]/g, ' ');
  for (const p of keep) {
    const parts = p.name.trim().split(/\s+/);
    const last = parts.length > 1 ? parts.pop() : '';
    lines.push(`0 @I${ids.get(p.id)}@ INDI`, `1 NAME ${clean(parts.join(' '))} /${clean(last ?? '')}/`);
    if (p.sex === 'female' || p.sex === 'male') lines.push(`1 SEX ${p.sex === 'male' ? 'M' : 'F'}`);
    if (p.born) lines.push('1 BIRT', `2 DATE ${clean(p.born)}`);
    if (p.died) lines.push('1 DEAT', `2 DATE ${clean(p.died)}`);
  }
  const fams = new Map<string, { parents: string[]; kids: string[] }>();
  const links = app.db
    .all<LinkRow>("SELECT id,from_id,to_id,kind,state FROM links WHERE space_id=? AND state='confirmed'", space)
    .filter((l) => ids.has(l.from_id) && ids.has(l.to_id));
  for (const l of links.filter((x) => x.kind === 'partner'))
    fams.set([l.from_id, l.to_id].sort().join('+'), { parents: [l.from_id, l.to_id], kids: [] });
  const parentsOf = new Map<string, string[]>();
  for (const l of links.filter((x) => x.kind === 'parent')) parentsOf.set(l.to_id, [...(parentsOf.get(l.to_id) ?? []), l.from_id]);
  for (const [kid, ps] of parentsOf) {
    const k = ps.slice(0, 2).sort().join('+');
    const f = fams.get(k) ?? { parents: ps.slice(0, 2), kids: [] };
    f.kids.push(kid);
    fams.set(k, f);
  }
  let n = 0;
  for (const f of fams.values()) {
    lines.push(`0 @F${++n}@ FAM`);
    f.parents.forEach((p, idx) => lines.push(`1 ${idx === 0 ? 'HUSB' : 'WIFE'} @I${ids.get(p)}@`));
    for (const k of f.kids) lines.push(`1 CHIL @I${ids.get(k)}@`);
  }
  lines.push('0 TRLR');
  return { text: `${lines.join('\n')}\n`, people: keep.length, leftOut: all.length - keep.length };
}

/** True when making "from" a parent of "to" would make someone their own ancestor. */
export function makesLoop(app: App, fromId: string, toId: string): boolean {
  const seen = new Set<string>();
  const stack = [fromId];
  while (stack.length) {
    const cur = stack.pop() ?? '';
    if (cur === toId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const x of app.db.all<{ from_id: string }>("SELECT from_id FROM links WHERE to_id=? AND kind='parent'", cur))
      stack.push(x.from_id);
  }
  return false;
}

/** What the words match in one space, as this person may see it: people (living ones masked away), files and typed pages they may open, and events. Also the grounding of Ask. */
export function searchSpace(app: App, actor: Actor, spaceId: string, q: string): z.infer<typeof people.search.out> {
  const like = `%${esc(q)}%`;
  const ps = app.db.all<PRow & { why: string }>(
    `SELECT p.id,p.name,p.born,p.died,p.deceased,p.minor,p.opened,p.face_permission,p.notes,p.sample,p.created, CASE WHEN p.name LIKE ? ESCAPE '\\' THEN 'name' ELSE 'another spelling' END AS why FROM people p WHERE p.space_id=? AND p.merged_into IS NULL AND (p.name LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM spellings s WHERE s.person_id=p.id AND s.variant LIKE ? ESCAPE '\\')) ORDER BY p.name LIMIT 25`,
    like,
    spaceId,
    like,
    like,
  );
  const peopleOut = ps
    .map((p) => ({ o: outPerson(app, actor, p), why: p.why }))
    .filter((x) => !x.o.masked)
    .map((x) => ({ id: x.o.id, name: x.o.name, born: x.o.born, why: x.why }));
  const fs = app.db
    .all<FileRow>(
      `SELECT * FROM files WHERE space_id=? AND status='active' AND (name LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\') ORDER BY created DESC LIMIT 50`,
      spaceId,
      like,
      like,
    )
    .filter((f) => fileVisible(app, actor, f))
    .slice(0, 25);
  const pg = app.db
    .all<{ file_id: string; page: number; text: string; name: string; living: string; collection_id: string | null }>(
      `SELECT t.file_id,t.page,t.text,f.name,f.living,f.collection_id FROM transcripts t JOIN files f ON f.id=t.file_id WHERE t.space_id=? AND f.status='active' AND t.text LIKE ? ESCAPE '\\' LIMIT 50`,
      spaceId,
      like,
    )
    .filter((x) => fileVisible(app, actor, x))
    .slice(0, 25);
  const ev = app.db.all<EvRow>(
    `SELECT id,person_id,year,title,place,file_id FROM events WHERE space_id=? AND (title LIKE ? ESCAPE '\\' OR place LIKE ? ESCAPE '\\') ORDER BY year LIMIT 50`,
    spaceId,
    like,
    like,
  );
  const evs = ev
    .flatMap((e) => {
      const p = find(app, spaceId, e.person_id);
      const o = p ? outPerson(app, actor, p) : null;
      return o && !o.masked ? [{ id: e.id, personId: e.person_id, personName: o.name, year: e.year, title: e.title }] : [];
    })
    .slice(0, 25);
  const snippet = (t: string): string => {
    const at = Math.max(0, t.toLowerCase().indexOf(q.toLowerCase()) - 40);
    return t.slice(at, at + 140).replace(/\s+/g, ' ');
  };
  return {
    people: peopleOut,
    files: fs.map((f) => ({ id: f.id, name: f.name, kind: f.kind })),
    pages: pg.map((x) => ({ fileId: x.file_id, fileName: x.name, page: x.page, snippet: snippet(x.text) })),
    events: evs,
    total: peopleOut.length + fs.length + pg.length + evs.length,
  };
}

export function peopleRoutes(r: Routes): void {
  r.add(people.list, { guard: { feature: 76, action: 'view' } }, async (c, i) => {
    const { app } = c;
    const rows = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY name`, c.spaceId);
    const q = i.q ? norm(i.q) : '';
    const spell = q
      ? new Set(
          app.db
            .all<{ person_id: string }>(
              "SELECT person_id FROM spellings WHERE space_id=? AND lower(variant) LIKE ? ESCAPE '\\'",
              c.spaceId,
              `%${esc(q)}%`,
            )
            .map((s) => s.person_id),
        )
      : null;
    const out = rows
      .map((p) => ({ p, o: outPerson(app, c.actor, p) }))
      .filter((x) => !q || norm(x.o.name).includes(q) || spell?.has(x.p.id));
    return { people: out.slice(i.offset, i.offset + i.limit).map((x) => x.o), total: out.length };
  });
  r.add(people.get, { guard: { feature: 76, action: 'view' } }, async (c) => {
    const { app } = c;
    const p = one(app, c.spaceId, c.params.id ?? '');
    const me = outPerson(app, c.actor, p);
    const links = app.db.all<LinkRow>(
      'SELECT id,from_id,to_id,kind,state FROM links WHERE space_id=? AND (from_id=? OR to_id=?)',
      c.spaceId,
      p.id,
      p.id,
    );
    const get = (ids: string[]): PersonOut[] =>
      ids.flatMap((id) => {
        const x = find(app, c.spaceId, id);
        return x ? [outPerson(app, c.actor, x)] : [];
      });
    return {
      person: me,
      parents: get(links.filter((l) => l.kind === 'parent' && l.to_id === p.id).map((l) => l.from_id)),
      children: get(links.filter((l) => l.kind === 'parent' && l.from_id === p.id).map((l) => l.to_id)),
      partners: get(links.filter((l) => l.kind === 'partner').map((l) => (l.from_id === p.id ? l.to_id : l.from_id))),
      links: links.map(linkOut),
      events: me.masked
        ? []
        : app.db.all<EvRow>('SELECT id,person_id,year,title,place,file_id FROM events WHERE person_id=? ORDER BY year', p.id).map(evOut),
      spellings: me.masked
        ? []
        : app.db.all<{ variant: string }>('SELECT variant FROM spellings WHERE person_id=? ORDER BY variant', p.id).map((s) => s.variant),
      files: me.masked
        ? []
        : app.db
            .all<{ id: string; name: string; living: string; collection_id: string | null }>(
              "SELECT DISTINCT f.id,f.name,f.living,f.collection_id FROM files f JOIN events e ON e.file_id=f.id WHERE e.person_id=? AND f.status='active'",
              p.id,
            )
            .filter((f) => fileVisible(app, c.actor, f))
            .map((f) => ({ id: f.id, name: f.name })),
      // Photos where someone drew a box around this person's face and named them (also under a name merged into this one).
      photos: me.masked
        ? []
        : app.db
            .all<{ id: string; name: string; living: string; collection_id: string | null }>(
              "SELECT DISTINCT f.id,f.name,f.living,f.collection_id FROM face_tags t JOIN files f ON f.id=t.file_id WHERE t.space_id=? AND t.person_id IN (SELECT id FROM people WHERE id=? OR merged_into=?) AND f.status='active' ORDER BY f.name",
              c.spaceId,
              p.id,
              p.id,
            )
            .filter((f) => fileVisible(app, c.actor, f))
            .map((f) => ({ id: f.id, name: f.name })),
      picture: me.masked ? null : pictureOf(app, c.actor, p.id),
      linkSources: me.masked
        ? []
        : app.db
            .all<{
              link_id: string;
              file_id: string | null;
              name: string | null;
              living: string | null;
              collection_id: string | null;
              page: number | null;
              from_ms: number | null;
              to_ms: number | null;
              quote: string;
            }>(
              "SELECT s.link_id,s.file_id,f.name,f.living,f.collection_id,s.page,s.from_ms,s.to_ms,s.quote FROM link_sources s JOIN links l ON l.id=s.link_id LEFT JOIN files f ON f.id=s.file_id AND f.status='active' WHERE s.space_id=? AND (l.from_id=? OR l.to_id=?)",
              c.spaceId,
              p.id,
              p.id,
            )
            .map((s) => {
              // A record this person may not open is named as hidden, not shown.
              const open =
                s.file_id && s.name !== null && fileVisible(app, c.actor, { living: s.living ?? 'unsure', collection_id: s.collection_id });
              return {
                linkId: s.link_id,
                file: open && s.file_id ? { id: s.file_id, name: s.name ?? '' } : null,
                page: open ? s.page : null,
                fromMs: s.from_ms,
                toMs: s.to_ms,
                quote: open || s.from_ms !== null ? s.quote : '',
              };
            }),
    };
  });
  r.add(people.add, { guard: { feature: 76, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    room(app, c.spaceId, 'people', 'limit.people', 20_000);
    const id = newId();
    app.db.run(
      'INSERT INTO people(id,space_id,name,born,died,deceased,minor,notes,sex,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      i.name,
      i.born,
      i.died,
      i.deceased ? 1 : 0,
      i.minor ? 1 : 0,
      i.notes,
      i.sex ?? 'unknown',
      now(),
    );
    audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.added', target: id, rid: c.rid });
    return { person: outPerson(app, c.actor, one(app, c.spaceId, id)) };
  });
  r.add(people.edit, { guard: { feature: 76, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const p = one(app, c.spaceId, c.params.id ?? '');
    if (isLiving(app, c.spaceId, p) && hidesLiving(app, c.actor))
      throw new HttpError(403, 'This person may be alive. Only an Admin can change them.', 'living');
    app.db.run(
      'UPDATE people SET name=?,born=?,died=?,deceased=?,minor=?,notes=?,sex=? WHERE id=?',
      i.name ?? p.name,
      i.born ?? p.born,
      i.died ?? p.died,
      (i.deceased ?? !!p.deceased) ? 1 : 0,
      (i.minor ?? !!p.minor) ? 1 : 0,
      i.notes ?? p.notes,
      i.sex ?? sexOf(p.sex),
      p.id,
    );
    audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.edited', target: p.id, rid: c.rid });
    return { person: outPerson(app, c.actor, one(app, c.spaceId, p.id)) };
  });
  r.add(people.remove, { guard: { feature: 76, action: 'admin' } }, async (c) => {
    const p = one(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run('DELETE FROM people WHERE id=?', p.id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.removed', target: p.id, rid: c.rid });
    return { ok: true as const };
  });
  // Opening a person who might be alive, and giving or taking away face permission, are Admin-only (finding 12).
  r.add(people.open, { guard: { feature: 135, action: 'admin' } }, async (c, i) => {
    const p = one(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run('UPDATE people SET opened=? WHERE id=?', i.opened ? 1 : 0, p.id);
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: i.opened ? 'person.opened' : 'person.closed',
      target: p.id,
      rid: c.rid,
    });
    return { person: outPerson(c.app, c.actor, one(c.app, c.spaceId, p.id)) };
  });
  r.add(people.face, { guard: { feature: 136, action: 'admin' } }, async (c, i) => {
    const p = one(c.app, c.spaceId, c.params.id ?? '');
    // Withdrawing permission also takes away the picture cut from their face (the boxes stay: they are what people said, and the Admin can delete them all).
    c.app.db.run(
      `UPDATE people SET face_permission=?, face_by=?${i.allowed ? '' : ', picture_tag=NULL'} WHERE id=?`,
      i.allowed ? 1 : 0,
      c.user.id,
      p.id,
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: i.allowed ? 'face.allowed' : 'face.withdrawn',
      target: p.id,
      rid: c.rid,
    });
    return { person: outPerson(c.app, c.actor, one(c.app, c.spaceId, p.id)) };
  });

  r.add(people.link, { guard: { feature: 80, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    if (i.fromId === i.toId) throw new HttpError(400, 'A person cannot be linked to themselves.', 'bad_link');
    one(app, c.spaceId, i.fromId);
    one(app, c.spaceId, i.toId);
    room(app, c.spaceId, 'links', 'limit.links', 100_000);
    if (i.kind === 'parent' && makesLoop(app, i.fromId, i.toId))
      throw new HttpError(409, 'That would make someone their own ancestor.', 'loop');
    const id = newId();
    try {
      app.db.run(
        "INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')",
        id,
        c.spaceId,
        i.fromId,
        i.toId,
        i.kind,
      );
    } catch {
      throw new HttpError(409, 'Those two are already linked that way.', 'duplicate');
    }
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'link.added',
      target: id,
      detail: { kind: i.kind, from: i.fromId, to: i.toId },
      rid: c.rid,
    });
    return { link: { id, fromId: i.fromId, toId: i.toId, kind: i.kind, state: 'confirmed' as const } };
  });
  r.add(people.unlink, { guard: { feature: 80, action: 'correct' } }, async (c) => {
    const was = c.app.db.one<{ from_id: string; to_id: string }>(
      'SELECT from_id,to_id FROM links WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (c.app.db.run('DELETE FROM links WHERE id=? AND space_id=?', c.params.id ?? '', c.spaceId) === 0)
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'link.removed',
      target: c.params.id ?? '',
      // Who it joined, so the change history of either person can still show it after the link is gone.
      detail: { from: was?.from_id ?? '', to: was?.to_id ?? '' },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(people.addEvent, { guard: { feature: 99, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const p = one(app, c.spaceId, c.params.id ?? '');
    if (i.fileId && !app.db.one("SELECT 1 AS x FROM files WHERE id=? AND space_id=? AND status='active'", i.fileId, c.spaceId))
      throw new HttpError(404, 'That file is not here.', 'not_found');
    room(app, c.spaceId, 'events', 'limit.events', 100_000);
    const id = newId();
    app.db.run(
      'INSERT INTO events(id,space_id,person_id,year,title,place,file_id) VALUES(?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      p.id,
      i.year,
      i.title,
      i.place,
      i.fileId,
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'event.added',
      target: id,
      detail: { person: p.id },
      rid: c.rid,
    });
    return { event: { id, personId: p.id, year: i.year, title: i.title, place: i.place, fileId: i.fileId } };
  });
  r.add(people.removeEvent, { guard: { feature: 99, action: 'correct' } }, async (c) => {
    const was = c.app.db.one<{ person_id: string; year: number; title: string }>(
      'SELECT person_id,year,title FROM events WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (c.app.db.run('DELETE FROM events WHERE id=? AND space_id=?', c.params.id ?? '', c.spaceId) === 0)
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'event.removed',
      target: c.params.id ?? '',
      detail: { person: was?.person_id ?? '', year: was?.year ?? 0, title: was?.title ?? '' },
      rid: c.rid,
    });
    return { ok: true as const };
  });
  const spellingsOf = (app: App, id: string): string[] =>
    app.db.all<{ variant: string }>('SELECT variant FROM spellings WHERE person_id=? ORDER BY variant', id).map((s) => s.variant);
  r.add(people.addSpelling, { guard: { feature: 78, action: 'correct' } }, async (c, i) => {
    const p = one(c.app, c.spaceId, c.params.id ?? '');
    if ((c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM spellings WHERE person_id=?', p.id)?.n ?? 0) >= 50)
      throw new HttpError(413, 'That is enough spellings for one person.', 'space_limit');
    c.app.db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', p.id, c.spaceId, i.variant);
    return { spellings: spellingsOf(c.app, p.id) };
  });
  r.add(people.removeSpelling, { guard: { feature: 78, action: 'correct' } }, async (c, i) => {
    const p = one(c.app, c.spaceId, c.params.id ?? '');
    c.app.db.run('DELETE FROM spellings WHERE person_id=? AND variant=?', p.id, i.variant);
    return { spellings: spellingsOf(c.app, p.id) };
  });

  r.add(people.duplicates, { guard: { feature: 85, action: 'view' } }, async (c) => {
    const { app } = c;
    const rows = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY name LIMIT 2000`, c.spaceId);
    const pairs: { a: PersonOut; b: PersonOut; why: string }[] = [];
    const buckets = new Map<string, PRow[]>();
    for (const p of rows) {
      // Grouped by how the surname sounds, so Walsh, Welsh and Walshe are compared with each other.
      const k = soundex(surname(p.name));
      buckets.set(k, [...(buckets.get(k) ?? []), p]);
    }
    for (const list of buckets.values())
      for (let x = 0; x < list.length && pairs.length < 100; x++)
        for (let y = x + 1; y < list.length && pairs.length < 100; y++) {
          const a = list[x];
          const b = list[y];
          if (!a || !b) continue;
          const ya = year(a.born);
          const yb = year(b.born);
          if (ya !== null && yb !== null && Math.abs(ya - yb) > 1) continue;
          const why = nameReasons(a.name, b.name)[0];
          if (why)
            pairs.push({
              a: outPerson(app, c.actor, a),
              b: outPerson(app, c.actor, b),
              why: ya !== null && yb !== null ? `${why}, and the same birth year` : why,
            });
        }
    return { pairs };
  });
  r.add(people.merge, { guard: { feature: 85, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    if (i.keep === i.remove) throw new HttpError(400, 'Choose two different people.', 'bad_merge');
    const keep = one(app, c.spaceId, i.keep);
    const gone = one(app, c.spaceId, i.remove);
    app.db.tx(() => {
      app.db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', keep.id, c.spaceId, gone.name);
      app.db.run('UPDATE OR IGNORE events SET person_id=? WHERE person_id=?', keep.id, gone.id);
      app.db.run('UPDATE OR IGNORE spellings SET person_id=? WHERE person_id=?', keep.id, gone.id);
      app.db.run('UPDATE face_tags SET person_id=? WHERE person_id=?', keep.id, gone.id);
      app.db.run('UPDATE OR IGNORE links SET from_id=? WHERE from_id=?', keep.id, gone.id);
      app.db.run('UPDATE OR IGNORE links SET to_id=? WHERE to_id=?', keep.id, gone.id);
      app.db.run('DELETE FROM links WHERE from_id=to_id');
      app.db.run('DELETE FROM people WHERE id=?', gone.id);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'person.merged',
        target: keep.id,
        detail: { removed: gone.id },
        rid: c.rid,
      });
    });
    return { person: outPerson(app, c.actor, one(app, c.spaceId, keep.id)) };
  });

  r.add(people.tree, { guard: { feature: 81, action: 'view' } }, async (c) => {
    const { app } = c;
    const cap = 5000;
    const rows = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY created LIMIT ?`, c.spaceId, cap + 1);
    const list = rows.slice(0, cap);
    const ids = new Set(list.map((p) => p.id));
    const links = app.db
      .all<LinkRow>('SELECT id,from_id,to_id,kind,state FROM links WHERE space_id=? LIMIT 20000', c.spaceId)
      .filter((l) => ids.has(l.from_id) && ids.has(l.to_id));
    return { people: list.map((p) => outPerson(app, c.actor, p)), links: links.map(linkOut), truncated: rows.length > cap };
  });
  r.add(people.timeline, { guard: { feature: 99, action: 'view' } }, async (c) => {
    const { app } = c;
    const out: (ReturnType<typeof evOut> & { personName: string })[] = [];
    for (const e of app.db.all<EvRow>(
      'SELECT id,person_id,year,title,place,file_id FROM events WHERE space_id=? ORDER BY year LIMIT 2000',
      c.spaceId,
    )) {
      const p = find(app, c.spaceId, e.person_id);
      const o = p ? outPerson(app, c.actor, p) : null;
      if (o && !o.masked) out.push({ ...evOut(e), personName: o.name });
    }
    return { events: out };
  });

  // The tree file. Anyone who might be alive is left out unless an Admin asks for them (finding 16).
  r.add(people.gedcom, { guard: { feature: 137, action: 'export' } }, async (c, i) => {
    const { app } = c;
    const withLiving = i.living === '1';
    if (withLiving && c.actor.baseRole !== 'Admin')
      throw new HttpError(403, 'Only an Admin can include people who might be alive.', 'living');
    const out = gedcomFor(app, c.spaceId, withLiving);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export.gedcom',
      target: 'tree file',
      detail: { people: out.people, leftOut: out.leftOut, living: withLiving },
      rid: c.rid,
    });
    return out;
  });
  r.add(people.importGedcom, { guard: { feature: 137, action: 'run' } }, async (c, i) => {
    const { app } = c;
    interface Indi {
      id: string;
      name: string;
      born: string;
      died: string;
      sex: Sex;
    }
    const inds: Indi[] = [];
    const fams: { parents: string[]; kids: string[] }[] = [];
    let cur: Indi | null = null;
    let fam: { parents: string[]; kids: string[] } | null = null;
    let tag = '';
    for (const raw of i.text.split(/\r?\n/).slice(0, 20_000)) {
      const m = /^(\d)\s+(@[^@]+@\s+)?(\w+)\s*(.*)$/.exec(raw.trim());
      if (!m) continue;
      const [, lvl, ptr, t, val = ''] = m;
      if (lvl === '0') {
        cur = null;
        fam = null;
        tag = '';
        if (t === 'INDI' && ptr) {
          cur = { id: ptr.trim(), name: '', born: '', died: '', sex: 'unknown' };
          inds.push(cur);
        }
        if (t === 'FAM') {
          fam = { parents: [], kids: [] };
          fams.push(fam);
        }
      } else if (lvl === '1') {
        tag = t ?? '';
        if (cur && t === 'SEX') cur.sex = val.trim() === 'M' ? 'male' : val.trim() === 'F' ? 'female' : 'unknown';
        if (cur && t === 'NAME') cur.name = val.replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
        if (fam && (t === 'HUSB' || t === 'WIFE')) fam.parents.push(val.trim());
        if (fam && t === 'CHIL') fam.kids.push(val.trim());
      } else if (lvl === '2' && t === 'DATE' && cur) {
        if (tag === 'BIRT') cur.born = val.slice(0, 40);
        if (tag === 'DEAT') cur.died = val.slice(0, 40);
      }
    }
    if (inds.length === 0) throw new HttpError(400, 'No people were found in that file.', 'bad_file');
    room(app, c.spaceId, 'people', 'limit.people', 20_000, inds.length);
    const map = new Map<string, string>();
    let links = 0;
    app.db.tx(() => {
      for (const p of inds) {
        const id = newId();
        map.set(p.id, id);
        // Nobody is marked as gone: someone with no death date is treated as possibly alive until an Admin opens them.
        app.db.run(
          'INSERT INTO people(id,space_id,name,born,died,sex,created) VALUES(?,?,?,?,?,?,?)',
          id,
          c.spaceId,
          (p.name || 'Unnamed').slice(0, 120),
          p.born,
          p.died,
          p.sex,
          now(),
        );
      }
      const add = (a: string, b: string, kind: 'parent' | 'partner'): void => {
        if (
          a !== b &&
          app.db.run(
            "INSERT OR IGNORE INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')",
            newId(),
            c.spaceId,
            a,
            b,
            kind,
          ) > 0
        )
          links++;
      };
      for (const f of fams) {
        const ps = f.parents.map((x) => map.get(x)).filter((x): x is string => !!x);
        const [p0, p1] = ps;
        if (p0 && p1) add(p0, p1, 'partner');
        for (const k of f.kids.map((x) => map.get(x)).filter((x): x is string => !!x)) for (const p of ps) add(p, k, 'parent');
      }
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'import.gedcom',
        target: 'tree file',
        detail: { people: inds.length, links },
        rid: c.rid,
      });
    });
    return { people: inds.length, links };
  });

  r.add(people.search, { guard: { feature: 96, action: 'view' } }, async (c, i) => searchSpace(c.app, c.actor, c.spaceId, i.q));

  // Sharing (feature 142). A link opens one thing only, expires, can be withdrawn, and never shows anyone who might be alive.
  type ShareRow = {
    id: string;
    kind: 'family_link' | 'public_page';
    target_type: string;
    target_id: string;
    created: string;
    expires: number;
    views: number;
    revoked: number | null;
    created_by: string;
  };
  const SHARE = 'SELECT id,kind,target_type,target_id,created,expires,views,revoked,created_by FROM shares';
  const shareOut = (app: App, s: ShareRow): z.infer<typeof people.shares.out>['shares'][number] => ({
    id: s.id,
    kind: s.kind,
    targetType: s.target_type,
    targetId: s.target_id,
    created: s.created,
    expires: new Date(s.expires).toISOString(),
    views: s.views,
    revoked: !!s.revoked,
    createdBy: app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', s.created_by)?.name ?? '',
  });
  r.add(people.shares, { guard: { feature: 142, action: 'view' } }, async (c) => ({
    shares: c.app.db.all<ShareRow>(`${SHARE} WHERE space_id=? ORDER BY created DESC LIMIT 200`, c.spaceId).map((s) => shareOut(c.app, s)),
  }));
  r.add(people.addShare, { guard: { feature: 142, action: 'run' } }, async (c, i) => {
    const { app } = c;
    if (c.limited !== null && i.kind !== 'family_link') throw new HttpError(403, 'Your role can share family links only.', 'not_allowed');
    if (i.targetType === 'person') {
      if (isLiving(app, c.spaceId, one(app, c.spaceId, i.targetId)))
        throw new HttpError(403, 'This person might be alive, so a link cannot show them. An Admin can open them first.', 'living');
    } else if (i.targetType === 'file') {
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", i.targetId, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
      if (f.living !== 'no' && f.living !== 'opened')
        throw new HttpError(
          403,
          'This file might show someone who is alive, so it cannot be shared. An Admin can open it first.',
          'living',
        );
    } else if (i.targetId !== 'tree') throw new HttpError(400, 'Choose what to share.', 'bad_target');
    const raw = token(24);
    const id = newId();
    app.db.run(
      'INSERT INTO shares(id,space_id,kind,target_type,target_id,token_hash,created_by,created,expires) VALUES(?,?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      i.kind,
      i.targetType,
      i.targetId,
      sha256(raw),
      c.user.id,
      now(),
      app.clock() + i.days * 86_400_000,
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'share.created',
      target: `${i.targetType} ${i.targetId}`,
      detail: { kind: i.kind, days: i.days },
      rid: c.rid,
    });
    const row = app.db.one<ShareRow>(`${SHARE} WHERE id=?`, id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { share: shareOut(app, row), link: `${app.cfg.origin}/s/${raw}` };
  });
  r.add(people.revokeShare, { guard: { feature: 142, action: 'run' } }, async (c) => {
    if (
      c.app.db.run(
        'UPDATE shares SET revoked=? WHERE id=? AND space_id=? AND revoked IS NULL',
        c.app.clock(),
        c.params.id ?? '',
        c.spaceId,
      ) === 0
    )
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'share.revoked',
      target: c.params.id ?? '',
      rid: c.rid,
    });
    return { ok: true as const };
  });
  const openShare = (c: {
    app: App;
    params: Record<string, string>;
    ip: string;
  }): { s: ShareRow & { space_id: string }; spaceName: string } => {
    if (!c.app.limiter.hit(`share:${c.ip}`, 120, 60_000)) throw new HttpError(429, 'Too many tries.', 'locked');
    const s = c.app.db.one<ShareRow & { space_id: string }>(
      'SELECT id,space_id,kind,target_type,target_id,created,expires,views,revoked,created_by FROM shares WHERE token_hash=?',
      sha256(c.params.token ?? ''),
    );
    if (!s || s.revoked || s.expires < c.app.clock()) throw new HttpError(404, 'This link has ended.', 'link_ended');
    c.app.db.run('UPDATE shares SET views=views+1 WHERE id=?', s.id);
    return { s, spaceName: c.app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', s.space_id)?.name ?? '' };
  };
  const visitorFile = (app: App, s: { space_id: string; target_id: string }): FileRow => {
    const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", s.target_id, s.space_id);
    if (!f || (f.living !== 'no' && f.living !== 'opened')) throw new HttpError(404, 'This link has ended.', 'link_ended');
    return f;
  };
  r.pub(people.openShare, async (c) => {
    const { s, spaceName } = openShare(c);
    const visitor: Actor = { user: GHOST, kind: 'guest', baseRole: 'Guest', customId: null, spaceId: s.space_id };
    let person: PersonOut | null = null;
    let file: { id: string; name: string; kind: string } | null = null;
    let list: PersonOut[] = [];
    let answer: z.infer<typeof people.openShare.out>['answer'] = null;
    let title = 'Shared with you';
    if (s.target_type === 'answer') {
      const a = sharedAnswer(c.app, s.space_id, s.target_id);
      if (!a) throw new HttpError(404, 'This link has ended.', 'link_ended');
      answer = {
        question: a.question,
        text: a.text,
        engine: a.engine,
        sources: a.sources.map(({ n, title: t, open }) => ({ n, title: t, open })),
      };
      title = 'An answer from Ask';
    } else if (s.target_type === 'person') {
      const p = find(c.app, s.space_id, s.target_id);
      if (!p || isLiving(c.app, s.space_id, p)) throw new HttpError(404, 'This link has ended.', 'link_ended');
      person = outPerson(c.app, visitor, p);
      title = person.name;
    } else if (s.target_type === 'file') {
      const f = visitorFile(c.app, { space_id: s.space_id, target_id: s.target_id });
      file = { id: f.id, name: f.name, kind: f.kind };
      title = f.name;
    } else {
      list = c.app.db
        .all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY name LIMIT 500`, s.space_id)
        .filter((p) => !isLiving(c.app, s.space_id, p))
        .map((p) => outPerson(c.app, visitor, p));
      title = 'Family tree';
    }
    return { kind: s.kind, title, person, file, people: list, answer, spaceName, expires: new Date(s.expires).toISOString() };
  });
  r.pub(
    people.shareFile,
    async (c) => {
      const { s } = openShare(c);
      if (s.target_type !== 'file') throw new HttpError(404, 'This link has ended.', 'link_ended');
      // The place the picture was taken is removed from the copy that leaves the space.
      await sendFile(c.app, c.req, c.res, visitorFile(c.app, { space_id: s.space_id, target_id: s.target_id }), {
        attachment: false,
        stripGps: true,
        rid: c.rid,
      });
    },
    { raw: true },
  );
  r.pub(
    people.shareSource,
    async (c) => {
      const { s } = openShare(c);
      // Only a source file that has a working link of its own; every other source is shown by name only.
      const src =
        s.target_type === 'answer' ? sharedAnswer(c.app, s.space_id, s.target_id)?.sources.find((x) => String(x.n) === c.params.n) : null;
      if (!src?.fileId) throw new HttpError(404, 'This link has ended.', 'link_ended');
      await sendFile(c.app, c.req, c.res, visitorFile(c.app, { space_id: s.space_id, target_id: src.fileId }), {
        attachment: false,
        stripGps: true,
        rid: c.rid,
      });
    },
    { raw: true },
  );

  // Small lists kept by a feature: the research diary, volunteers, client projects, questions to relatives and so on.
  type ItemRow = { id: string; feature_no: number; title: string; body: string; state: string; owner: string; created: string };
  const ITEM = 'SELECT id,feature_no,title,body,state,owner,created FROM items';
  const itemOut = (app: App, x: ItemRow): z.infer<typeof people.items.out>['items'][number] => ({
    id: x.id,
    featureNo: x.feature_no,
    title: x.title,
    body: x.body,
    state: x.state,
    owner: app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', x.owner)?.name ?? '',
    created: x.created,
  });
  r.add(people.items, { guard: { feature: 'n', action: 'view' } }, async (c) => ({
    items: c.app.db
      .all<ItemRow>(
        `${ITEM} WHERE space_id=? AND feature_no=? AND state<>'archived' ORDER BY created DESC LIMIT 500`,
        c.spaceId,
        Number(c.params.n),
      )
      .map((x) => itemOut(c.app, x)),
  }));
  r.add(people.addItem, { guard: { feature: 'n', action: 'correct' } }, async (c, i) => {
    room(c.app, c.spaceId, 'items', 'limit.items', 20_000);
    const id = newId();
    c.app.db.run(
      "INSERT INTO items(id,space_id,feature_no,title,body,state,owner,created) VALUES(?,?,?,?,?,'open',?,?)",
      id,
      c.spaceId,
      Number(c.params.n),
      i.title,
      i.body,
      c.user.id,
      now(),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'item.added',
      target: `feature ${c.params.n}`,
      rid: c.rid,
    });
    const x = c.app.db.one<ItemRow>(`${ITEM} WHERE id=?`, id);
    if (!x) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { item: itemOut(c.app, x) };
  });
  r.add(people.setItem, { guard: { feature: 'n', action: 'correct' } }, async (c, i) => {
    if (
      c.app.db.run(
        'UPDATE items SET state=? WHERE id=? AND space_id=? AND feature_no=?',
        i.state,
        c.params.id ?? '',
        c.spaceId,
        Number(c.params.n),
      ) === 0
    )
      throw new HttpError(404, 'Not found.', 'not_found');
    const x = c.app.db.one<ItemRow>(`${ITEM} WHERE id=?`, c.params.id ?? '');
    if (!x) throw new HttpError(404, 'Not found.', 'not_found');
    return { item: itemOut(c.app, x) };
  });
  r.add(people.removeItem, { guard: { feature: 'n', action: 'correct' } }, async (c) => {
    if (
      c.app.db.run('DELETE FROM items WHERE id=? AND space_id=? AND feature_no=?', c.params.id ?? '', c.spaceId, Number(c.params.n)) === 0
    )
      throw new HttpError(404, 'Not found.', 'not_found');
    return { ok: true as const };
  });
}
