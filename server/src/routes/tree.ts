import { z } from 'zod';
import type { LinkOut, Sex } from '../../../shared/contract/people.ts';
import { tree, type TreeCard } from '../../../shared/contract/tree.ts';
import { audit } from '../audit.ts';
import { decideFeature, refuse } from '../authz.ts';
import { token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { hidesLiving } from '../privacy.ts';
import { picturePdf, readJpeg } from '../recordExport.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';
import { find, isLiving, makesLoop, outPerson, room, SELECT, type PRow } from './people.ts';

/** The largest picture of the tree the browser may send for a PDF. */
const PDF_BYTES = 12 * 1024 * 1024;
interface Seen {
  id: string;
  living: string;
  collection_id: string | null;
}
type Link = z.infer<typeof LinkOut>;

/** The tree viewer's calls (cards, home person, add a relative, PDF). The people and links themselves come from people.tree. */
export function treeRoutes(r: Routes): void {
  r.add(tree.cards, { guard: { feature: 81, action: 'view' } }, async (c) => {
    const { app } = c;
    const rows = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL`, c.spaceId);
    const hidden = new Set(rows.filter((p) => outPerson(app, c.actor, p).masked).map((p) => p.id));
    // A name merged into another counts for the one it was merged into.
    const into = new Map(
      app.db
        .all<{ id: string; merged_into: string }>(
          'SELECT id,merged_into FROM people WHERE space_id=? AND merged_into IS NOT NULL',
          c.spaceId,
        )
        .map((m) => [m.id, m.merged_into]),
    );
    const owner = (id: string): string => into.get(id) ?? id;
    const may = new Map<string, boolean>();
    const open = (f: Seen): boolean => {
      const known = may.get(f.id);
      if (known !== undefined) return known;
      const yes = fileVisible(app, c.actor, f);
      may.set(f.id, yes);
      return yes;
    };
    const sets = (): Map<string, Set<string>> => new Map();
    const sources = sets();
    const photos = sets();
    const put = (m: Map<string, Set<string>>, person: string, file: string): void => {
      const s = m.get(person) ?? new Set<string>();
      s.add(file);
      m.set(person, s);
    };
    for (const e of app.db.all<Seen & { person_id: string }>(
      "SELECT e.person_id,f.id,f.living,f.collection_id FROM events e JOIN files f ON f.id=e.file_id AND f.status='active' WHERE e.space_id=?",
      c.spaceId,
    ))
      if (open(e)) put(sources, owner(e.person_id), e.id);
    for (const s of app.db.all<Seen & { from_id: string; to_id: string }>(
      "SELECT l.from_id,l.to_id,f.id,f.living,f.collection_id FROM link_sources s JOIN links l ON l.id=s.link_id JOIN files f ON f.id=s.file_id AND f.status='active' WHERE s.space_id=?",
      c.spaceId,
    ))
      if (open(s)) for (const p of [s.from_id, s.to_id]) put(sources, owner(p), s.id);
    for (const t of app.db.all<Seen & { person_id: string }>(
      "SELECT t.person_id,f.id,f.living,f.collection_id FROM face_tags t JOIN files f ON f.id=t.file_id AND f.status='active' WHERE t.space_id=?",
      c.spaceId,
    ))
      if (open(t)) put(photos, owner(t.person_id), t.id);

    const facesOff =
      app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='faces.allowed'", c.spaceId)?.value ===
      'off';
    const pictures = new Map<string, TreeCard['picture']>();
    if (!facesOff)
      for (const t of app.db.all<Seen & { person: string; x: number; y: number; w: number; h: number }>(
        "SELECT p.id AS person,f.id,f.living,f.collection_id,t.x,t.y,t.w,t.h FROM people p JOIN face_tags t ON t.id=p.picture_tag JOIN files f ON f.id=t.file_id AND f.status='active' WHERE p.space_id=?",
        c.spaceId,
      ))
        if (open(t)) pictures.set(t.person, { fileId: t.id, x: t.x, y: t.y, w: t.w, h: t.h });

    // The place under the name: where they were born, else the first place any of their events names.
    const places = new Map<string, string>();
    const bornAt = new Set<string>();
    for (const e of app.db.all<{ person_id: string; title: string; place: string }>(
      "SELECT person_id,title,place FROM events WHERE space_id=? AND place<>'' ORDER BY year",
      c.spaceId,
    )) {
      const born = /^born/i.test(e.title);
      if (bornAt.has(e.person_id) || (places.has(e.person_id) && !born)) continue;
      places.set(e.person_id, e.place);
      if (born) bornAt.add(e.person_id);
    }

    // Hints: tree suggestions still waiting for a yes or no that offer this person as the one meant. Only for a role that may open them.
    const hints = new Map<string, number>();
    const jobs = decideFeature(app, c.actor, 83, 'view').outcome;
    if (jobs === 'allow' || jobs === 'limited') {
      const Matches = z.object({ persons: z.array(z.object({ matches: z.array(z.object({ personId: z.string() })) })) });
      for (const j of app.db.all<{ output: string }>(
        "SELECT output FROM family_jobs WHERE space_id=? AND status='awaiting_confirm' ORDER BY created DESC LIMIT 200",
        c.spaceId,
      )) {
        let parsed: z.infer<typeof Matches>;
        try {
          parsed = Matches.parse(JSON.parse(j.output));
        } catch {
          continue;
        }
        for (const id of new Set(parsed.persons.flatMap((p) => p.matches.map((m) => owner(m.personId)))))
          hints.set(id, (hints.get(id) ?? 0) + 1);
      }
    }

    const home = app.db.one<{ person_id: string }>(
      'SELECT h.person_id FROM tree_home h JOIN people p ON p.id=h.person_id AND p.merged_into IS NULL WHERE h.user_id=? AND h.space_id=?',
      c.user.id,
      c.spaceId,
    );
    return {
      cards: rows.map((p) =>
        hidden.has(p.id)
          ? { id: p.id, place: '', sources: 0, photos: 0, hints: 0, picture: null }
          : {
              id: p.id,
              place: places.get(p.id) ?? '',
              sources: sources.get(p.id)?.size ?? 0,
              photos: photos.get(p.id)?.size ?? 0,
              hints: hints.get(p.id) ?? 0,
              picture: pictures.get(p.id) ?? null,
            },
      ),
      home: home?.person_id ?? null,
    };
  });

  r.add(tree.setHome, { guard: { feature: 81, action: 'view' } }, async (c, i) => {
    const { app } = c;
    if (i.personId === null) app.db.run('DELETE FROM tree_home WHERE user_id=? AND space_id=?', c.user.id, c.spaceId);
    else {
      if (!find(app, c.spaceId, i.personId)) throw new HttpError(404, 'That person is not here.', 'not_found');
      app.db.run(
        'INSERT INTO tree_home(user_id,space_id,person_id) VALUES(?,?,?) ON CONFLICT(user_id,space_id) DO UPDATE SET person_id=excluded.person_id',
        c.user.id,
        c.spaceId,
        i.personId,
      );
    }
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'tree.home_set',
      target: i.personId ?? 'none',
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(tree.addRelative, { guard: { feature: 76, action: 'correct' } }, async (c, i) => {
    const { app } = c;
    const links = decideFeature(app, c.actor, 80, 'correct');
    if (links.outcome !== 'allow' && links.outcome !== 'limited') refuse(app, c.actor, links);
    const anchor = mustFind(c, c.params.id ?? '');
    if (isLiving(app, c.spaceId, anchor) && hidesLiving(app, c.actor))
      throw new HttpError(403, 'This person may be alive. Only an Admin can add to them.', 'living');
    const other = i.otherParentId ? mustFind(c, i.otherParentId) : null;
    const parents = app.db
      .all<{ from_id: string }>("SELECT from_id FROM links WHERE space_id=? AND to_id=? AND kind='parent'", c.spaceId, anchor.id)
      .map((l) => l.from_id);
    if (i.relation === 'sibling' && parents.length === 0)
      throw new HttpError(400, 'Add a parent first, so the tree knows how they are related.', 'no_parent');
    if (other && i.relation !== 'child') throw new HttpError(400, 'Another parent goes with a child only.', 'bad_relative');
    if (other?.id === anchor.id) throw new HttpError(400, 'Choose two different parents.', 'bad_relative');
    const made: Link[] = [];
    const personId = app.db.tx(() => {
      let id: string;
      if (i.existingId) {
        id = mustFind(c, i.existingId).id;
        if (id === anchor.id) throw new HttpError(400, 'A person cannot be their own relative.', 'bad_link');
      } else {
        const p = i.person;
        if (!p) throw new HttpError(400, 'Choose someone in the tree or give a new name.', 'bad_relative');
        room(app, c.spaceId, 'people', 'limit.people', 20_000);
        id = newId();
        const sex: Sex = p.sex ?? (i.relation === 'father' ? 'male' : i.relation === 'mother' ? 'female' : 'unknown');
        app.db.run(
          'INSERT INTO people(id,space_id,name,born,died,deceased,minor,notes,sex,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
          id,
          c.spaceId,
          p.name,
          p.born,
          p.died,
          p.deceased ? 1 : 0,
          p.minor ? 1 : 0,
          p.notes,
          sex,
          now(),
        );
        audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.added', target: id, rid: c.rid });
      }
      const pairs: [string, string, 'parent' | 'partner'][] =
        i.relation === 'father' || i.relation === 'mother' || i.relation === 'parent'
          ? [[id, anchor.id, 'parent']]
          : i.relation === 'spouse'
            ? [[anchor.id, id, 'partner']]
            : i.relation === 'child'
              ? [anchor.id, ...(other ? [other.id] : [])].map((p): [string, string, 'parent'] => [p, id, 'parent'])
              : parents.map((p): [string, string, 'parent'] => [p, id, 'parent']);
      room(app, c.spaceId, 'links', 'limit.links', 100_000, pairs.length);
      for (const [from, to, kind] of pairs) {
        if (kind === 'parent' && makesLoop(app, from, to)) throw new HttpError(409, 'That would make someone their own ancestor.', 'loop');
        const twin = app.db.one<{ id: string }>(
          "SELECT id FROM links WHERE space_id=? AND kind='partner' AND ((from_id=? AND to_id=?) OR (from_id=? AND to_id=?))",
          c.spaceId,
          from,
          to,
          to,
          from,
        );
        if (kind === 'partner' && twin) throw new HttpError(409, 'Those two are already linked that way.', 'duplicate');
        const lid = newId();
        try {
          app.db.run(
            "INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')",
            lid,
            c.spaceId,
            from,
            to,
            kind,
          );
        } catch {
          throw new HttpError(409, 'Those two are already linked that way.', 'duplicate');
        }
        audit(app.db, {
          space: c.spaceId,
          actor: c.user.id,
          role: c.actor.baseRole,
          action: 'link.added',
          target: lid,
          detail: { kind, from, to, relation: i.relation },
          rid: c.rid,
        });
        made.push({ id: lid, fromId: from, toId: to, kind, state: 'confirmed' });
      }
      return id;
    });
    return { person: outPerson(app, c.actor, mustFind(c, personId)), links: made };
  });

  // The picture of the tree the browser drew, as a one-page PDF made by the app's own PDF writer. Nothing is kept.
  r.add(tree.pdf, { guard: { feature: 81, action: 'export' }, raw: true }, async (c, i) => {
    const { app } = c;
    if (!(c.req.headers['content-type'] ?? '').startsWith('image/jpeg')) throw new HttpError(415, 'Send a JPEG picture.', 'bad_type');
    const parts: Buffer[] = [];
    let size = 0;
    for await (const piece of c.req) {
      const b = Buffer.isBuffer(piece) ? piece : Buffer.from(String(piece));
      size += b.length;
      if (size > PDF_BYTES) throw new HttpError(413, 'That picture is too large. Show fewer generations and try again.', 'too_large');
      parts.push(b);
    }
    const jpeg = readJpeg(Buffer.concat(parts));
    if (!jpeg) throw new HttpError(400, 'That picture could not be read.', 'bad_picture');
    const bytes = picturePdf([{ picture: jpeg, lines: [i.title] }]);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export.tree_picture',
      target: i.title,
      detail: { format: 'pdf', bytes: bytes.length },
      rid: c.rid,
    });
    const name = i.title.replace(/[^\w -]+/g, '').trim() || 'Family tree';
    c.res.writeHead(200, {
      ...securityHeaders(token(9), app.cfg),
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${name}.pdf"`,
      'Content-Length': String(bytes.length),
      'Cache-Control': 'no-store',
    });
    c.res.end(bytes);
  });
}

function mustFind(c: Ctx, id: string): PRow {
  const p = find(c.app, c.spaceId, id);
  if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
  return p;
}
