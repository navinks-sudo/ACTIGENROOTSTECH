// Module 2, the family tree intake. A reading result, a typed list or spoken words become suggestions; a person accepts, corrects or rejects
// each one; only then is anything saved to the tree, with the record or the moment of the recording it came from.
import { z } from 'zod';
import {
  Added,
  family,
  RULES_ENGINE,
  Seen,
  Segment,
  Status,
  SuggestedEvent,
  SuggestedLink,
  SuggestedPerson,
  type ConfirmIn,
  type Job,
  type JobIn,
  type Match,
} from '../../../shared/contract/family.ts';
import { nameReasons, normName } from '../../../shared/names.ts';
import { audit } from '../audit.ts';
import { decideFeature, refuse } from '../authz.ts';
import { newId, now } from '../db.ts';
import { clipCite, fromRecord, fromSpeech, SPEAKER, type Understood } from '../familyRules.ts';
import { HttpError } from '../http.ts';
import { hidesLiving } from '../privacy.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';
import { find, isLiving, makesLoop, room, SELECT, type PRow } from './people.ts';

const FEATURE = { record: 83, typed: 76, speech: 82 } as const;
const Output = z.object({
  title: z.string(),
  segments: z.array(Segment).nullable(),
  persons: z.array(SuggestedPerson),
  links: z.array(SuggestedLink),
  events: z.array(SuggestedEvent),
  unclear: z.array(z.string()),
  needsSpeaker: z.boolean(),
});
type Output = z.infer<typeof Output>;
interface JobRowDb {
  id: string;
  kind: 'record' | 'typed' | 'speech';
  status: string;
  output: string;
  added: string | null;
  created: string;
  by: string;
  file_id: string | null;
}
const JOB_SQL =
  "SELECT j.id,j.kind,j.status,j.output,j.added,j.created,j.file_id,COALESCE(u.name,'Someone') AS by FROM family_jobs j LEFT JOIN users u ON u.id=j.created_by";

const yearOf = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};

/** People already in the tree who may be the one suggested. People this role sees hidden are never offered, so nothing about them leaks. */
function matchesFor(c: Ctx, everyone: readonly PRow[], name: string, born: string): Match[] {
  if (!name.trim()) return [];
  const hides = hidesLiving(c.app, c.actor);
  const out: Match[] = [];
  for (const p of everyone) {
    if (hides && isLiving(c.app, c.spaceId, p)) continue;
    const reasons = nameReasons(name, p.name);
    if (!reasons.length) continue;
    let score = reasons[0] === 'Same name' ? 0.7 : 0.5;
    const a = yearOf(born);
    const b = yearOf(p.born);
    if (a !== null && b !== null) {
      if (Math.abs(a - b) <= 1) {
        score += 0.2;
        reasons.push(a === b ? 'Same birth year' : 'Birth years within one year');
      } else {
        score -= 0.3;
        reasons.push(`Born ${b}, not ${a}`);
      }
    }
    if (score >= 0.4) out.push({ personId: p.id, name: p.name, born: p.born, score: Math.round(Math.min(score, 1) * 100) / 100, reasons });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 3);
}

function understand(c: Ctx, i: JobIn, fileName: string): Output {
  let u: Understood;
  let title: string;
  if (i.from === 'record') {
    u = fromRecord(i.record, fileName);
    title = `${i.record.doc_type} record, ${fileName}`;
  } else if (i.from === 'speech') {
    const speaker = i.speakerPersonId ? find(c.app, c.spaceId, i.speakerPersonId) : undefined;
    if (i.speakerPersonId && !speaker) throw new HttpError(404, 'That person is not here.', 'not_found');
    u = fromSpeech(i.segments, speaker?.name ?? null);
    title = `Spoken words: "${(i.segments[0]?.text ?? '').slice(0, 60)}"`;
  } else {
    const refs = new Set(i.persons.map((p) => p.ref));
    if (refs.size !== i.persons.length) throw new HttpError(400, 'Two people in the list have the same reference.', 'bad_input');
    const bad = i.relationships.find((l) => !refs.has(l.from) || !refs.has(l.to) || l.from === l.to);
    if (bad) throw new HttpError(400, `The link from "${bad.from}" to "${bad.to}" names someone who is not in the list.`, 'bad_input');
    u = {
      persons: i.persons.map((p) => ({ ref: p.ref, name: p.name, born: p.born, died: p.died, part: 'typed in', seen: null })),
      links: i.relationships.map((l, n) => ({ ref: `l${n + 1}`, from: l.from, to: l.to, kind: l.kind, uncertain: false, seen: null })),
      events: [],
      unclear: [],
      needsSpeaker: false,
    };
    title = `Typed list of ${i.persons.length} ${i.persons.length === 1 ? 'person' : 'people'}`;
  }
  const everyone = c.app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL LIMIT 5000`, c.spaceId);
  const speakerId = i.from === 'speech' ? i.speakerPersonId : null;
  return {
    title,
    segments: i.from === 'speech' ? i.segments : null,
    persons: u.persons.map((p) => ({
      ...p,
      // The speaker someone chose is that person, so the only match offered is them.
      matches:
        p.ref === SPEAKER && speakerId
          ? [{ personId: speakerId, name: p.name, born: '', score: 1, reasons: ['Chosen as the speaker'] }]
          : matchesFor(c, everyone, p.name, p.born),
    })),
    links: u.links,
    events: u.events,
    unclear: u.unclear,
    needsSpeaker: u.needsSpeaker,
  };
}

function load(c: Ctx, id: string): JobRowDb {
  const j = c.app.db.one<JobRowDb>(`${JOB_SQL} WHERE j.id=? AND j.space_id=?`, id, c.spaceId);
  if (!j) throw new HttpError(404, 'Not found.', 'not_found');
  return j;
}
function out(j: JobRowDb): Job {
  const o = Output.parse(JSON.parse(j.output));
  return {
    id: j.id,
    from: j.kind,
    status: Status.parse(j.status),
    title: o.title,
    created: j.created,
    by: j.by,
    segments: o.segments,
    persons: o.persons,
    links: o.links,
    events: o.events,
    unclear: o.unclear,
    needsSpeaker: o.needsSpeaker,
    added: j.added ? Added.parse(JSON.parse(j.added)) : null,
    engine: RULES_ENGINE,
  };
}
const may = (c: Ctx, no: number): void => {
  const v = decideFeature(c.app, c.actor, no, 'correct');
  if (v.outcome !== 'allow' && v.outcome !== 'limited') refuse(c.app, c.actor, v);
};

const citeOf = (s: Seen | null): string =>
  !s ? '' : s.box ? `Page ${s.page ?? 1}, box ${s.box.join(', ')}` : s.fromMs !== null ? clipCite(s) : s.page ? `Page ${s.page}` : '';

/** Saves what the person accepted. Runs inside one transaction: all of it is saved, or none. */
function apply(c: Ctx, j: JobRowDb, o: Output, i: ConfirmIn): z.infer<typeof Added> {
  const { db } = c.app;
  const added: z.infer<typeof Added> = { people: 0, links: 0, suggestedLinks: 0, events: 0, disagreements: 0, skipped: [] };
  const fileId = j.file_id && db.one('SELECT 1 AS x FROM files WHERE id=? AND space_id=?', j.file_id, c.spaceId) ? j.file_id : null;
  const factKind = j.kind === 'record' ? 'original' : 'told';
  const fact = (personId: string, field: string, value: string, seen: Seen | null, before = false): void => {
    if (!value.trim() || j.kind === 'typed') return;
    if (before && db.one('SELECT 1 AS x FROM evidence WHERE person_id=? AND field=? AND value=?', personId, field, value)) return;
    db.run(
      'INSERT INTO evidence(id,space_id,person_id,field,value,kind,file_id,cite,note,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      newId(),
      c.spaceId,
      personId,
      field,
      value.slice(0, 200),
      before ? 'told' : factKind,
      before ? null : fileId,
      citeOf(seen),
      before ? "Was on the person's page before this was added" : (seen?.quote.slice(0, 500) ?? ''),
      c.user.id,
      now(),
    );
  };
  const ids = new Map<string, string>();
  for (const p of o.persons) {
    const d = i.persons.find((x) => x.ref === p.ref);
    if (!d || d.action === 'reject') continue;
    const name = (d.name ?? p.name).trim();
    const born = d.born ?? p.born;
    const died = d.died ?? p.died;
    if (d.action === 'same') {
      const had = d.personId ? find(c.app, c.spaceId, d.personId) : undefined;
      if (!had) throw new HttpError(404, `The person chosen for ${name || 'the speaker'} is not here.`, 'not_found');
      if (isLiving(c.app, c.spaceId, had) && hidesLiving(c.app, c.actor))
        throw new HttpError(403, 'That person may be alive. Only an Admin can add to them.', 'living');
      ids.set(p.ref, had.id);
      // Two values that disagree are both kept: the one already there stays, the new one is kept beside it as a fact to settle.
      for (const [field, now_, was] of [
        ['Birth year', born, had.born],
        ['Died', died, had.died],
      ] as const) {
        if (!now_.trim()) continue;
        if (!was.trim())
          db.run(
            field === 'Died' ? 'UPDATE people SET died=? WHERE id=?' : 'UPDATE people SET born=? WHERE id=?',
            now_.slice(0, 40),
            had.id,
          );
        else if (normName(was) !== normName(now_)) {
          added.disagreements++;
          fact(had.id, field, was, null, true);
        }
        fact(had.id, field, now_, p.seen);
      }
      if (name && normName(name) !== normName(had.name)) {
        db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', had.id, c.spaceId, name.slice(0, 120));
        fact(had.id, 'Name', name, p.seen);
      }
      continue;
    }
    if (!name) {
      added.skipped.push(p.ref === SPEAKER ? 'The speaker was not saved: no name was given.' : 'A person with no name was not saved.');
      continue;
    }
    room(c.app, c.spaceId, 'people', 'limit.people', 20_000);
    const id = newId();
    db.run(
      'INSERT INTO people(id,space_id,name,born,died,deceased,created) VALUES(?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      name.slice(0, 120),
      born.slice(0, 40),
      died.slice(0, 40),
      died.trim() ? 1 : 0,
      now(),
    );
    ids.set(p.ref, id);
    added.people++;
    fact(id, 'Name', name, p.seen);
    fact(id, 'Birth year', born, p.seen);
    fact(id, 'Died', died, p.seen);
  }
  const nameOf = (ref: string): string => o.persons.find((p) => p.ref === ref)?.name || 'the speaker';
  for (const l of o.links) {
    if (!i.links.find((x) => x.ref === l.ref)?.accept) continue;
    const from = ids.get(l.from);
    const to = ids.get(l.to);
    const what = `${nameOf(l.from)} and ${nameOf(l.to)}`;
    if (!from || !to) {
      added.skipped.push(`The link between ${what} was not saved: one of them was not accepted.`);
      continue;
    }
    if (from === to) {
      added.skipped.push(`The link between ${what} was not saved: it is the same person.`);
      continue;
    }
    if (l.kind === 'parent' && makesLoop(c.app, from, to)) {
      added.skipped.push(`The link between ${what} was not saved: it would make someone their own ancestor.`);
      continue;
    }
    if (db.one('SELECT 1 AS x FROM links WHERE from_id=? AND to_id=? AND kind=?', from, to, l.kind)) {
      added.skipped.push(`The link between ${what} is already in the tree.`);
      continue;
    }
    room(c.app, c.spaceId, 'links', 'limit.links', 100_000);
    const id = newId();
    db.run(
      'INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,?)',
      id,
      c.spaceId,
      from,
      to,
      l.kind,
      l.uncertain ? 'suggested' : 'confirmed',
    );
    if (l.seen)
      db.run(
        'INSERT INTO link_sources(link_id,space_id,job_id,file_id,page,box,from_ms,to_ms,quote) VALUES(?,?,?,?,?,?,?,?,?)',
        id,
        c.spaceId,
        j.id,
        fileId,
        l.seen.page,
        l.seen.box ? JSON.stringify(l.seen.box) : null,
        l.seen.fromMs,
        l.seen.toMs,
        l.seen.quote.slice(0, 500),
      );
    if (l.uncertain) added.suggestedLinks++;
    else added.links++;
    if (l.kind === 'parent') fact(to, 'Parents', nameOf(l.from), l.seen);
  }
  for (const e of o.events) {
    if (!i.events.find((x) => x.ref === e.ref)?.accept) continue;
    const pid = ids.get(e.person);
    if (!pid) {
      added.skipped.push(`"${e.title} ${e.year}" was not saved: ${nameOf(e.person)} was not accepted.`);
      continue;
    }
    room(c.app, c.spaceId, 'events', 'limit.events', 100_000);
    db.run(
      'INSERT INTO events(id,space_id,person_id,year,title,place,file_id) VALUES(?,?,?,?,?,?,?)',
      newId(),
      c.spaceId,
      pid,
      e.year,
      e.title.slice(0, 200),
      e.place.slice(0, 200),
      fileId,
    );
    added.events++;
  }
  return added;
}

export function familyRoutes(r: Routes): void {
  r.add(family.jobs, { guard: { feature: 83, action: 'view' } }, async (c) => ({
    jobs: c.app.db.all<JobRowDb>(`${JOB_SQL} WHERE j.space_id=? ORDER BY j.created DESC LIMIT 100`, c.spaceId).map((j) => {
      const o = out(j);
      return {
        id: o.id,
        from: o.from,
        status: o.status,
        title: o.title,
        created: o.created,
        by: o.by,
        suggestions: o.persons.length + o.links.length + o.events.length,
      };
    }),
  }));
  r.add(family.job, { guard: { feature: 83, action: 'view' } }, async (c) => ({ job: out(load(c, c.params.id ?? '')) }));

  r.add(family.add, { guard: { feature: 83, action: 'view' } }, async (c, i) => {
    may(c, FEATURE[i.from]);
    const { app } = c;
    let fileName = '';
    let fileId: string | null = null;
    if (i.from === 'record') {
      const f = app.db.one<{ id: string; name: string; living: string; collection_id: string | null }>(
        "SELECT id,name,living,collection_id FROM files WHERE id=? AND space_id=? AND status='active'",
        i.record.source.file_id,
        c.spaceId,
      );
      // A file of another space, or one this person may not open, is simply not here.
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'The file this reading belongs to is not here.', 'not_found');
      fileName = f.name;
      fileId = f.id;
    }
    const o = understand(c, i, fileName);
    const nothing = !o.persons.length && !o.links.length && !o.events.length && !o.unclear.length;
    const id = newId();
    const t = now();
    app.db.run(
      'INSERT INTO family_jobs(id,space_id,kind,status,file_id,request,output,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      i.from,
      nothing ? 'done' : 'awaiting_confirm',
      fileId,
      JSON.stringify(i),
      JSON.stringify(o),
      c.user.id,
      t,
      t,
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'family.suggested',
      target: id,
      detail: { from: i.from, people: o.persons.length, links: o.links.length, events: o.events.length },
      rid: c.rid,
    });
    return { job: out(load(c, id)) };
  });

  r.add(family.transcript, { guard: { feature: 82, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    if (j.kind !== 'speech') throw new HttpError(409, 'Only spoken words can be corrected here.', 'conflict');
    if (j.status !== 'awaiting_confirm') throw new HttpError(409, 'These suggestions were already decided.', 'conflict');
    const was = z
      .object({ speakerPersonId: z.string().nullable() })
      .parse(JSON.parse(c.app.db.one<{ request: string }>('SELECT request FROM family_jobs WHERE id=?', j.id)?.request ?? '{}'));
    const req: JobIn = { from: 'speech', segments: i.segments, speakerPersonId: was.speakerPersonId };
    const o = understand(c, req, '');
    c.app.db.run('UPDATE family_jobs SET request=?, output=?, updated=? WHERE id=?', JSON.stringify(req), JSON.stringify(o), now(), j.id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'family.words_fixed', target: j.id, rid: c.rid });
    return { job: out(load(c, j.id)) };
  });

  r.add(family.confirm, { guard: { feature: 83, action: 'view' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    may(c, FEATURE[j.kind]);
    if (j.status !== 'awaiting_confirm') throw new HttpError(409, 'These suggestions were already decided.', 'conflict');
    const o = Output.parse(JSON.parse(j.output));
    const known = new Set([...o.persons, ...o.links, ...o.events].map((x) => x.ref));
    const stray = [...i.persons, ...i.links, ...i.events].find((x) => !known.has(x.ref));
    if (stray) throw new HttpError(400, `"${stray.ref}" is not one of these suggestions.`, 'bad_input');
    const { db } = c.app;
    db.tx(() => {
      // Only one confirm can win: the second sees the status already moved on.
      if (db.run("UPDATE family_jobs SET status='applying', updated=? WHERE id=? AND status='awaiting_confirm'", now(), j.id) === 0)
        throw new HttpError(409, 'These suggestions were already decided.', 'conflict');
      const added = apply(c, j, o, i);
      db.run("UPDATE family_jobs SET status='done', added=?, updated=? WHERE id=?", JSON.stringify(added), now(), j.id);
      audit(db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'family.confirmed',
        target: j.id,
        detail: added,
        rid: c.rid,
      });
    });
    return { job: out(load(c, j.id)) };
  });

  r.add(family.remove, { guard: { feature: 83, action: 'view' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    may(c, FEATURE[j.kind]);
    c.app.db.run('DELETE FROM family_jobs WHERE id=? AND space_id=?', j.id, c.spaceId);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'family.removed', target: j.id, rid: c.rid });
    return { ok: true as const };
  });

  r.add(family.glance, { guard: { feature: 109, action: 'view' } }, async (c) => {
    const { app } = c;
    const hides = hidesLiving(app, c.actor);
    const all = app.db.all<PRow>(`${SELECT} WHERE space_id=? AND merged_into IS NULL LIMIT 20000`, c.spaceId);
    const shown = new Set(all.filter((p) => !(hides && isLiving(app, c.spaceId, p))).map((p) => p.id));
    const links = app.db
      .all<{ from_id: string; to_id: string; kind: string }>(
        "SELECT from_id,to_id,kind FROM links WHERE space_id=? AND state='confirmed'",
        c.spaceId,
      )
      .filter((l) => shown.has(l.from_id) && shown.has(l.to_id));
    const linked = new Set(links.flatMap((l) => [l.from_id, l.to_id]));
    // Generations: the longest line from parent to child, counted in people.
    const kids = new Map<string, string[]>();
    for (const l of links.filter((x) => x.kind === 'parent')) kids.set(l.from_id, [...(kids.get(l.from_id) ?? []), l.to_id]);
    const depth = new Map<string, number>();
    const deep = (id: string, path: Set<string>): number => {
      const had = depth.get(id);
      if (had !== undefined) return had;
      if (path.has(id)) return 0;
      path.add(id);
      const d = 1 + Math.max(0, ...(kids.get(id) ?? []).map((k) => deep(k, path)));
      path.delete(id);
      depth.set(id, d);
      return d;
    };
    const generations = links.length ? Math.max(...[...kids.keys()].map((id) => deep(id, new Set()))) : shown.size ? 1 : 0;
    const events = app.db
      .all<{ person_id: string; year: number; place: string }>('SELECT person_id,year,place FROM events WHERE space_id=?', c.spaceId)
      .filter((e) => shown.has(e.person_id));
    const places = new Map<string, { name: string; events: number; from: number; to: number }>();
    for (const e of events) {
      const name = e.place.trim();
      if (!name) continue;
      const k = normName(name);
      const p = places.get(k) ?? { name, events: 0, from: e.year, to: e.year };
      places.set(k, { ...p, events: p.events + 1, from: Math.min(p.from, e.year), to: Math.max(p.to, e.year) });
    }
    let from = Infinity;
    let to = -Infinity;
    const take = (y: number | null): void => {
      if (y === null) return;
      from = Math.min(from, y);
      to = Math.max(to, y);
    };
    for (const e of events) take(e.year);
    for (const p of all) if (shown.has(p.id)) [yearOf(p.born), yearOf(p.died)].forEach(take);
    return {
      people: shown.size,
      hidden: all.length - shown.size,
      linked: linked.size,
      generations,
      years: Number.isFinite(from) ? { from, to } : null,
      places: [...places.values()].sort((a, b) => b.events - a.events || a.name.localeCompare(b.name)).slice(0, 50),
    };
  });
}
