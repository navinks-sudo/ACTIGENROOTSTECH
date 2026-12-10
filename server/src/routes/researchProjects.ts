import { research, type Group, type Project, type ProjectBrief } from '../../../shared/contract/research.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import type { Ctx, Routes } from '../router.ts';
import { groupsFor, isMasked, loadPerson, mayDo, needFull, note, rulesOf, userName, type PerRow } from '../researchCore.ts';
import { outPerson } from './people.ts';
import { sendReport } from './research.ts';
import type { Block } from '../reportExport.ts';

const PERSON =
  'SELECT p.id,p.name,p.born,p.died,p.deceased,p.minor,p.opened,p.face_permission,p.notes,p.sample,p.created,p.merged_into FROM research_people rp JOIN people p ON p.id=rp.person_id WHERE rp.project_id=? AND p.merged_into IS NULL ORDER BY p.name';
const CAP = 500;
/** A name written two ways is a spelling to settle, not a conflict that blocks the research, so the project does not count it as open. */
const isOpen = (g: Group): boolean => g.status === 'conflict' && g.field !== 'Name';

function load(c: Ctx, id: string): { id: string; name: string; question: string; created: string } {
  const p = c.app.db.one<{ id: string; name: string; question: string; created: string }>(
    'SELECT id,name,question,created FROM research_projects WHERE id=? AND space_id=?',
    id,
    c.spaceId,
  );
  if (!p) throw new HttpError(404, 'That research project is not here.', 'not_found');
  return p;
}
/** The people of a project that this person may see. Someone who might be alive is left out for the roles that may not see them. */
const members = (c: Ctx, id: string): PerRow[] =>
  c.app.db
    .all<PerRow>(PERSON, id)
    .filter((p) => !isMasked(c, p))
    .slice(0, CAP);

function brief(c: Ctx, p: { id: string; name: string; question: string; created: string }): ProjectBrief {
  const rules = rulesOf(c.app, c.spaceId);
  const open = members(c, p.id).reduce((n, m) => n + groupsFor(c, m.id, rules).filter(isOpen).length, 0);
  const n = (sql: string): number => c.app.db.one<{ n: number }>(sql, p.id)?.n ?? 0;
  return {
    id: p.id,
    name: p.name,
    question: p.question,
    people: members(c, p.id).length,
    openConflicts: open,
    notes: n("SELECT COUNT(*) AS n FROM research_notes WHERE project_id=? AND kind='note'"),
    openTasks: n("SELECT COUNT(*) AS n FROM research_notes WHERE project_id=? AND kind='task' AND done=0"),
    created: p.created,
  };
}

interface NoteRow {
  id: string;
  kind: 'note' | 'task';
  body: string;
  done: number;
  person_id: string | null;
  by: string;
  at: string;
  done_by: string | null;
}
const NOTE = 'SELECT id,kind,body,done,person_id,by,at,done_by FROM research_notes';
function noteOut(c: Ctx, n: NoteRow): Project['notes'][number] {
  const who = n.person_id
    ? c.app.db.one<PerRow>(
        'SELECT id,name,born,died,deceased,minor,opened,face_permission,notes,sample,created,merged_into FROM people WHERE id=?',
        n.person_id,
      )
    : undefined;
  return {
    id: n.id,
    kind: n.kind,
    body: n.body,
    done: !!n.done,
    personId: who && !isMasked(c, who) ? who.id : null,
    personName: who && !isMasked(c, who) ? outPerson(c.app, c.actor, who).name : null,
    by: userName(c.app, n.by),
    at: n.at,
    doneBy: n.done_by ? userName(c.app, n.done_by) : null,
  };
}

/** What is still missing, by fixed rules over the records. It does not search anywhere and it does not suggest answers. */
function missingFor(c: Ctx, people: readonly PerRow[]): Project['missing'] {
  const { db } = c.app;
  const rules = rulesOf(c.app, c.spaceId);
  const out: Project['missing'] = [];
  for (const p of people) {
    const items: string[] = [];
    if (!db.one("SELECT 1 AS x FROM links WHERE to_id=? AND kind='parent'", p.id)) items.push('No parents are known');
    if (!p.born.trim()) items.push('No birth date');
    if (!db.one('SELECT 1 AS x FROM events WHERE person_id=?', p.id)) items.push('No dated events');
    const groups = groupsFor(c, p.id, rules);
    const single = groups.filter((g) => g.status === 'single').length;
    if (single) items.push(`${single} fact${single === 1 ? ' rests' : 's rest'} on one source`);
    const open = groups.filter((g) => g.status === 'conflict').length;
    if (open) items.push(`${open} open conflict${open === 1 ? '' : 's'}`);
    if (items.length) out.push({ personId: p.id, name: outPerson(c.app, c.actor, p).name, items });
  }
  return out;
}

function projectOut(c: Ctx, id: string, gapYears: number): Project {
  const { db } = c.app;
  const p = load(c, id);
  const rules = rulesOf(c.app, c.spaceId);
  const people = members(c, id);
  const conflicts: Project['conflicts'] = [];
  const peopleOut: Project['people'] = [];
  const gaps: Project['gaps'] = [];
  const placeCount = new Map<string, number>();
  for (const m of people) {
    const name = outPerson(c.app, c.actor, m).name;
    const groups = groupsFor(c, m.id, rules);
    let open = 0;
    for (const g of groups) {
      const distinct = new Set(g.rows.map((r) => r.value.toLowerCase().trim()));
      if (distinct.size < 2) continue;
      const [a, b] = [g.rows[0], g.rows.find((r) => r.value.toLowerCase().trim() !== g.rows[0]?.value.toLowerCase().trim())];
      if (!a || !b) continue;
      if (isOpen(g)) open++;
      conflicts.push({
        personId: m.id,
        personName: name,
        field: g.field,
        a: { value: a.value, kind: a.kind },
        b: { value: b.value, kind: b.kind },
        state: g.status === 'conflict' ? (g.field === 'Name' ? 'Spelling' : 'Open') : 'Resolved',
      });
    }
    peopleOut.push({ id: m.id, name, born: outPerson(c.app, c.actor, m).born, died: outPerson(c.app, c.actor, m).died, conflicts: open });
    const ev = db.all<{ year: number; title: string; place: string }>(
      'SELECT year,title,place FROM events WHERE person_id=? ORDER BY year',
      m.id,
    );
    for (let i = 1; i < ev.length; i++) {
      const x = ev[i - 1];
      const y = ev[i];
      if (x && y && y.year - x.year >= gapYears)
        gaps.push({
          personId: m.id,
          personName: name,
          from: { year: x.year, title: x.title },
          to: { year: y.year, title: y.title },
          years: y.year - x.year,
        });
    }
    for (const e of ev) if (e.place.trim()) placeCount.set(e.place.trim(), (placeCount.get(e.place.trim()) ?? 0) + 1);
  }
  const gaz = new Map(
    db
      .all<{ old_name: string; current_name: string }>('SELECT old_name,current_name FROM research_places WHERE project_id=?', id)
      .map((g) => [g.old_name.toLowerCase(), g]),
  );
  const places: Project['places'] = [...placeCount.entries()]
    .map(([place, count]) => ({ place, count, current: gaz.get(place.toLowerCase())?.current_name ?? null }))
    .sort((x, y) => y.count - x.count || x.place.localeCompare(y.place));
  for (const g of gaz.values()) if (!placeCount.has(g.old_name)) places.push({ place: g.old_name, count: 0, current: g.current_name });
  const full = mayDo(c, 88, 'correct') === 'full';
  return {
    project: brief(c, p),
    people: peopleOut,
    conflicts,
    gapYears,
    gaps: gaps.sort((a, b) => b.years - a.years).slice(0, 100),
    places,
    notes: db.all<NoteRow>(`${NOTE} WHERE project_id=? ORDER BY at DESC LIMIT 300`, id).map((n) => noteOut(c, n)),
    missing: missingFor(c, people),
    rules,
    may: { edit: full, delete: mayDo(c, 88, 'admin') === 'full' },
  };
}

export function researchProjectRoutes(r: Routes): void {
  r.add(research.projects, { guard: { feature: 88, action: 'view' } }, async (c) => ({
    projects: c.app.db
      .all<{ id: string; name: string; question: string; created: string }>(
        'SELECT id,name,question,created FROM research_projects WHERE space_id=? ORDER BY name',
        c.spaceId,
      )
      .map((p) => brief(c, p)),
    may: { create: mayDo(c, 88, 'correct') === 'full' },
  }));
  r.add(research.createProject, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    if ((c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM research_projects WHERE space_id=?', c.spaceId)?.n ?? 0) >= 200)
      throw new HttpError(413, 'That is enough research projects for one workspace.', 'space_limit');
    const id = newId();
    try {
      c.app.db.run(
        'INSERT INTO research_projects(id,space_id,name,question,created_by,created) VALUES(?,?,?,?,?,?)',
        id,
        c.spaceId,
        i.name,
        i.question,
        c.user.id,
        now(),
      );
    } catch {
      throw new HttpError(409, 'A research project with that name is already here.', 'duplicate');
    }
    note(c, 'research.project_added', id, { name: i.name });
    return { project: brief(c, load(c, id)) };
  });
  r.add(research.project, { guard: { feature: 88, action: 'view' } }, async (c, i) => projectOut(c, c.params.id ?? '', i.gap));
  r.add(research.editProject, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = load(c, c.params.id ?? '');
    try {
      c.app.db.run('UPDATE research_projects SET name=?, question=? WHERE id=?', i.name ?? p.name, i.question ?? p.question, p.id);
    } catch {
      throw new HttpError(409, 'A research project with that name is already here.', 'duplicate');
    }
    note(c, 'research.project_edited', p.id);
    return { project: brief(c, load(c, p.id)) };
  });
  r.add(research.deleteProject, { guard: { feature: 88, action: 'admin' } }, async (c) => {
    const p = load(c, c.params.id ?? '');
    c.app.db.run('DELETE FROM research_projects WHERE id=?', p.id);
    note(c, 'research.project_removed', p.id, { name: p.name });
    return { ok: true as const };
  });
  r.add(research.addPerson, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = load(c, c.params.id ?? '');
    const who = loadPerson(c, i.personId);
    if (who.merged_into) throw new HttpError(404, 'That profile was merged into another one.', 'merged');
    if (isMasked(c, who)) throw new HttpError(403, 'This person may be alive, so they cannot be added by your role.', 'living');
    c.app.db.run('INSERT OR IGNORE INTO research_people(project_id,person_id) VALUES(?,?)', p.id, who.id);
    note(c, 'research.project_person', p.id, { person: who.id });
    return { ok: true as const };
  });
  r.add(research.removePerson, { guard: { feature: 88, action: 'correct' } }, async (c) => {
    needFull(c);
    const p = load(c, c.params.id ?? '');
    c.app.db.run('DELETE FROM research_people WHERE project_id=? AND person_id=?', p.id, c.params.pid ?? '');
    note(c, 'research.project_person_removed', p.id, { person: c.params.pid ?? '' });
    return { ok: true as const };
  });
  r.add(research.setPlace, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = load(c, c.params.id ?? '');
    if (i.current === '') c.app.db.run('DELETE FROM research_places WHERE project_id=? AND old_name=?', p.id, i.old);
    else
      c.app.db.run(
        'INSERT INTO research_places(project_id,old_name,current_name) VALUES(?,?,?) ON CONFLICT(project_id,old_name) DO UPDATE SET current_name=excluded.current_name',
        p.id,
        i.old,
        i.current,
      );
    note(c, 'research.place', p.id, { old: i.old, current: i.current });
    return { ok: true as const };
  });
  r.add(research.addNote, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = load(c, c.params.id ?? '');
    if (i.personId) {
      const who = loadPerson(c, i.personId);
      if (isMasked(c, who)) throw new HttpError(403, 'This person may be alive, so a note cannot name them for your role.', 'living');
    }
    if ((c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM research_notes WHERE project_id=?', p.id)?.n ?? 0) >= 2000)
      throw new HttpError(413, 'That is enough notes for one project.', 'space_limit');
    const id = newId();
    c.app.db.run(
      'INSERT INTO research_notes(id,project_id,space_id,kind,body,person_id,by,at) VALUES(?,?,?,?,?,?,?,?)',
      id,
      p.id,
      c.spaceId,
      i.kind,
      i.body,
      i.personId,
      c.user.id,
      now(),
    );
    note(c, i.kind === 'task' ? 'research.task_added' : 'research.note_added', p.id);
    const n = c.app.db.one<NoteRow>(`${NOTE} WHERE id=?`, id);
    if (!n) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { note: noteOut(c, n) };
  });
  const loadNote = (c: Ctx): NoteRow & { project_id: string } => {
    const n = c.app.db.one<NoteRow & { project_id: string }>(
      `${NOTE.replace('SELECT id', 'SELECT project_id,id')} WHERE id=? AND space_id=?`,
      c.params.id ?? '',
      c.spaceId,
    );
    if (!n) throw new HttpError(404, 'Not found.', 'not_found');
    return n;
  };
  r.add(research.setNote, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const n = loadNote(c);
    if (n.kind !== 'task') throw new HttpError(400, 'Only a task can be ticked off.', 'bad_note');
    c.app.db.run(
      'UPDATE research_notes SET done=?, done_by=?, done_at=? WHERE id=?',
      i.done ? 1 : 0,
      i.done ? c.user.id : null,
      i.done ? now() : null,
      n.id,
    );
    note(c, i.done ? 'research.task_done' : 'research.task_reopened', n.project_id);
    const x = c.app.db.one<NoteRow>(`${NOTE} WHERE id=?`, n.id);
    if (!x) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { note: noteOut(c, x) };
  });
  r.add(research.removeNote, { guard: { feature: 88, action: 'correct' } }, async (c) => {
    needFull(c);
    const n = loadNote(c);
    // A note can be removed by the person who wrote it, or by an Admin.
    if (n.by !== c.user.id && c.actor.baseRole !== 'Admin')
      throw new HttpError(403, 'Only the person who wrote it, or an Admin, can remove it.', 'not_allowed');
    c.app.db.run('DELETE FROM research_notes WHERE id=?', n.id);
    note(c, 'research.note_removed', n.project_id);
    return { ok: true as const };
  });
  // "What is missing", as a PDF or a Word file. It is made from the project's records by fixed rules, and says so.
  r.add(research.report, { guard: { feature: 105, action: 'run' }, raw: true }, async (c, i) => {
    const p = load(c, c.params.id ?? '');
    const miss = missingFor(c, members(c, p.id));
    const blocks: Block[] = [
      { kind: 'title', text: `What is missing: ${p.name}` },
      {
        kind: 'note',
        text: 'Made from the records of this workspace by fixed rules. It does not search outside records and it does not suggest answers.',
      },
    ];
    if (p.question) blocks.push({ kind: 'heading', text: 'Research question' }, { kind: 'text', text: p.question });
    blocks.push({ kind: 'heading', text: 'People and what is missing' });
    if (miss.length === 0) blocks.push({ kind: 'text', text: 'Nothing is missing by these rules.' });
    for (const m of miss) blocks.push({ kind: 'text', text: `${m.name}: ${m.items.join('; ')}.` });
    note(c, 'export.research_report', p.id, { format: i.format });
    await sendReport(c, blocks, i.format, `What is missing ${p.name}`);
  });
}
