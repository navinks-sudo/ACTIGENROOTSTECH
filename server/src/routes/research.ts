import { z } from 'zod';
import { soundex } from '../../../shared/names.ts';
import { research, KIND_WORDS, type Field, type Group, type Kind, type ProofReport, type Side } from '../../../shared/contract/research.ts';
import { newId, now } from '../db.ts';
import { decidePlatform } from '../authz.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { token } from '../crypto.ts';
import { reportDocx, reportPdf, REPORT_MIME, type Block } from '../reportExport.ts';
import type { Ctx, Routes } from '../router.ts';
import {
  countsOf,
  groupsFor,
  historyOf,
  isMasked,
  loadPerson,
  mayDo,
  needFull,
  norm,
  note,
  openPerson,
  rulesOf,
  userName,
  type PerRow,
} from '../researchCore.ts';
import { outPerson } from './people.ts';

const wordsOf = (c: Ctx, p: PerRow) => outPerson(c.app, c.actor, p);

// ---- the questions a proof report asks, and the plain template it starts from (no engine writes any of it) ----
const QUESTION: Record<Field, (n: string) => string> = {
  'Birth year': (n) => `In which year was ${n} born?`,
  'Birth place': (n) => `Where was ${n} born?`,
  Married: (n) => `When and where did ${n} marry?`,
  Lived: (n) => `Where did ${n} live?`,
  Name: (n) => `How was ${n}'s name written?`,
  Died: (n) => `When did ${n} die?`,
  'Died place': (n) => `Where did ${n} die?`,
  Occupation: (n) => `What was ${n}'s work?`,
  Parents: (n) => `Who were ${n}'s parents?`,
};
const WHAT: Record<Kind, string> = {
  original: 'an original record made close to the event',
  derived: 'worked out from another record, so it is one step away from the event',
  caption: 'a caption or note that someone wrote, with no date of its own',
  told: 'a memory told later, and recalled dates are often a year or so out',
};
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function proofOf(c: Ctx, p: PerRow, field: Field): ProofReport {
  const { app } = c;
  const o = wordsOf(c, p);
  const rules = rulesOf(app, c.spaceId);
  const g: Group | undefined = groupsFor(c, p.id, rules).find((x) => x.field === field);
  const rows = [...(g?.rows ?? [])].sort((a, b) =>
    a.weight === b.weight ? 0 : a.weight === 'Strong' ? -1 : b.weight === 'Strong' ? 1 : a.weight === 'Fair' ? -1 : 1,
  );
  const sources = rows.map((r, i) => ({
    letter: LETTERS[i] ?? String(i + 1),
    value: r.value,
    kind: r.kind,
    weight: r.weight,
    file: r.file,
    fileHidden: r.fileHidden,
    cite: r.cite,
  }));
  const chosen = g?.choice?.evidenceId ? rows.find((r) => r.id === g.choice?.evidenceId) : undefined;
  // The question, analysis and conclusion are made by a fixed template. A person's own wording replaces it part by part.
  const q0 = QUESTION[field](o.name);
  const letterOf = (value: string): string => sources.find((s) => norm(s.value) === norm(value))?.letter ?? '';
  const lines = sources.map((s) => `Source ${s.letter} says ${s.value}. It is ${WHAT[s.kind]}.`);
  const disagree = new Set(rows.map((r) => norm(r.value))).size > 1;
  if (disagree) {
    lines.push(
      `The sources disagree. ${[...new Set(sources.map((s) => `${s.value} (source ${letterOf(s.value)})`))].join(' and ')} are both given.`,
    );
    const top = g?.suggested ? rows.find((r) => r.id === g.suggested) : undefined;
    if (g?.status === 'conflict')
      lines.push(
        top
          ? `By the rules of this workspace, ${top.value} has the stronger sources.`
          : 'The rules of this workspace do not favour one over the other.',
      );
    else if (g?.choice) lines.push(`A person looked at them and ${g.choice.evidenceId ? 'chose one' : 'kept both'}.`);
  }
  const a0 = lines.length ? lines.join(' ') : 'There are no sources for this fact yet.';
  let c0: string;
  if (g?.status === 'both') c0 = `Both values are true: ${[...new Set(rows.map((r) => r.value))].join(' and ')}.`;
  else if (chosen) c0 = `${chosen.value} is the best supported answer. The other values stay on file as sources, not as the answer.`;
  else if (g?.status === 'single' || g?.status === 'agreed')
    c0 = `${rows[0]?.value ?? ''} is supported by ${rows.length} source${rows.length === 1 ? '' : 's'}.`;
  else if (g) c0 = 'Not decided yet. The sources disagree and no one has chosen between them.';
  else c0 = 'There is nothing to conclude yet.';

  const saved = app.db.one<{
    question: string | null;
    analysis: string | null;
    conclusion: string | null;
    edited_by: string | null;
    edited_at: string | null;
    checked_by: string | null;
    checked_at: string | null;
  }>(
    'SELECT question,analysis,conclusion,edited_by,edited_at,checked_by,checked_at FROM proof_reports WHERE person_id=? AND field=?',
    p.id,
    field,
  );
  const question = saved?.question ?? q0;
  const analysis = saved?.analysis ?? a0;
  const conclusion = saved?.conclusion ?? c0;

  const supporting = chosen ? rows.filter((r) => norm(r.value) === norm(chosen.value)) : g?.status === 'conflict' ? [] : rows;
  const strength: ProofReport['strength'] = !g
    ? 'None'
    : g.status === 'conflict' && !chosen
      ? 'Weak'
      : supporting.some((r) => r.weight === 'Strong')
        ? 'Strong'
        : supporting.some((r) => r.weight === 'Fair')
          ? 'Fair'
          : 'Weak';
  const checkedBy = saved?.checked_by ?? null;
  const checklist = [
    { id: 'question', label: 'Question stated', ok: question.trim().length > 0 },
    { id: 'sources', label: 'All sources listed', ok: sources.length > 0 },
    { id: 'conflicts', label: 'Conflicts explained', ok: !disagree || /disagree|differ|conflict/i.test(analysis) },
    {
      id: 'conclusion',
      label: 'Conclusion matches evidence',
      ok: conclusion.trim().length > 0 && (chosen ? conclusion.includes(chosen.value) : g?.status !== 'conflict'),
    },
    { id: 'checked', label: 'Checked by a person', ok: checkedBy !== null },
  ];
  const edit = mayDo(c, 89, 'correct') === 'full';
  const check = mayDo(c, 89, 'approve') !== null;
  return {
    person: o,
    field,
    question,
    sources,
    analysis,
    conclusion,
    edited: { question: saved?.question != null, analysis: saved?.analysis != null, conclusion: saved?.conclusion != null },
    strength,
    checklist,
    editedBy: saved?.edited_by ? userName(app, saved.edited_by) : null,
    editedAt: saved?.edited_at ?? null,
    checkedBy: checkedBy ? userName(app, checkedBy) : null,
    checkedAt: saved?.checked_at ?? null,
    may: { edit, check, download: mayDo(c, 89, 'run') !== null },
  };
}

function proofBlocks(c: Ctx, r: ProofReport): Block[] {
  const space = c.app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? '';
  const out: Block[] = [
    { kind: 'title', text: `Proof report: ${r.person.name}, ${r.field.toLowerCase()}` },
    {
      kind: 'note',
      text: `Draft made in ${space} from the sources below by a fixed template. No AI wrote it. Check it before you share it.`,
    },
    { kind: 'heading', text: 'Question' },
    { kind: 'text', text: r.question },
    { kind: 'heading', text: 'Sources' },
  ];
  if (r.sources.length === 0) out.push({ kind: 'text', text: 'No sources have been added yet.' });
  for (const s of r.sources)
    out.push({
      kind: 'text',
      text: `${s.letter}. ${s.value}. ${KIND_WORDS[s.kind]}${s.file ? `, in the file ${s.file.name}` : s.fileHidden ? ', in a file you may not see' : ''}${s.cite ? `, ${s.cite}` : ''}. Weight: ${s.weight.toLowerCase()}.`,
    });
  out.push(
    { kind: 'heading', text: 'Analysis' },
    { kind: 'text', text: r.analysis },
    { kind: 'heading', text: 'Conclusion' },
    { kind: 'text', text: r.conclusion },
    { kind: 'text', text: `Evidence strength by kind of source: ${r.strength.toLowerCase()}.` },
    {
      kind: 'note',
      text: r.checkedBy
        ? `Checked by ${r.checkedBy}${r.checkedAt ? ` on ${r.checkedAt.slice(0, 10)}` : ''}.`
        : 'Not yet checked by a second person.',
    },
  );
  return out;
}

/** Sends a finished report as a download. */
export async function sendReport(c: Ctx, blocks: Block[], format: 'pdf' | 'docx', name: string): Promise<void> {
  const bytes = format === 'pdf' ? reportPdf(blocks) : await reportDocx(blocks);
  const safe = name.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 80) || 'report';
  c.res.writeHead(200, {
    ...securityHeaders(token(9), c.app.cfg),
    'Content-Type': REPORT_MIME[format],
    'Content-Disposition': `attachment; filename="${safe}.${format}"`,
    'Content-Length': String(bytes.length),
    'Cache-Control': 'no-store',
  });
  c.res.end(bytes);
}

// ---- merging two profiles ----
const surname = (n: string): string => n.trim().split(/\s+/).pop() ?? '';
const SOUNDS = 'Surname spelt differently but sounds the same';
const given = (n: string): string => n.trim().split(/\s+/)[0] ?? '';
const yearOf = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
function lev1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}
const placesOf = (c: Ctx, id: string): Set<string> =>
  new Set(c.app.db.all<{ place: string }>("SELECT place FROM events WHERE person_id=? AND place<>''", id).map((x) => norm(x.place)));

function reasonsFor(c: Ctx, a: PerRow, b: PerRow): string[] {
  const out: string[] = [];
  const same = norm(surname(a.name)) === norm(surname(b.name));
  if (same) out.push('Same surname');
  const ya = yearOf(a.born);
  const yb = yearOf(b.born);
  if (ya !== null && yb !== null) {
    if (ya === yb) out.push('Same birth year');
    else if (Math.abs(ya - yb) <= 1) out.push('Birth years within one year');
  }
  const pa = placesOf(c, a.id);
  const shared = [...placesOf(c, b.id)].filter((x) => pa.has(x));
  if (shared.length) out.push('A record in the same place');
  const ga = norm(given(a.name)).replace(/ /g, '');
  const gb = norm(given(b.name)).replace(/ /g, '');
  if (ga && gb && ga !== gb && (ga.length === 1 || gb.length === 1) && ga[0] === gb[0]) out.push('One given name is only an initial');
  if (norm(a.name) === norm(b.name)) out.push('Same name');
  else if (lev1(norm(a.name), norm(b.name))) out.push('Almost the same spelling');
  else if (!same && soundex(surname(a.name)) === soundex(surname(b.name))) out.push(SOUNDS);
  return out;
}
const givenAlike = (a: string, b: string): boolean => {
  const x = norm(given(a)).replace(/ /g, '');
  const y = norm(given(b)).replace(/ /g, '');
  return x === y || ((x.length === 1 || y.length === 1) && x[0] === y[0]) || lev1(x, y);
};
const pairKey = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);

function side(c: Ctx, p: PerRow): Side {
  const { db } = c.app;
  const n = (sql: string, ...q: string[]): number => db.one<{ n: number }>(sql, ...q)?.n ?? 0;
  const o = wordsOf(c, p);
  return {
    id: p.id,
    code: `P-${p.id.slice(0, 4).toUpperCase()}`,
    name: o.name,
    born: o.born,
    died: o.died,
    notes: o.notes,
    events: n('SELECT COUNT(*) AS n FROM events WHERE person_id=?', p.id),
    files: n(
      'SELECT COUNT(DISTINCT f) AS n FROM (SELECT file_id AS f FROM events WHERE person_id=? AND file_id IS NOT NULL UNION SELECT file_id FROM evidence WHERE person_id=? AND file_id IS NOT NULL)',
      p.id,
      p.id,
    ),
    spellings: n('SELECT COUNT(*) AS n FROM spellings WHERE person_id=?', p.id),
    facts: n('SELECT COUNT(*) AS n FROM evidence WHERE person_id=?', p.id),
    sample: !!p.sample,
  };
}

/** Is `a` a parent, grandparent and so on of `b`? Merging such a pair would make someone their own ancestor. */
function isAncestor(c: Ctx, a: string, b: string): boolean {
  const seen = new Set<string>();
  const stack = [b];
  while (stack.length) {
    const cur = stack.pop() ?? '';
    if (cur === a) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const x of c.app.db.all<{ from_id: string }>("SELECT from_id FROM links WHERE to_id=? AND kind='parent'", cur))
      stack.push(x.from_id);
  }
  return false;
}

interface LinkRow {
  id: string;
  space_id: string;
  from_id: string;
  to_id: string;
  kind: string;
  state: string;
}
const Mine = z.object({
  name: z.string(),
  born: z.string(),
  died: z.string(),
  notes: z.string(),
  minor: z.number(),
  deceased: z.number(),
  face_permission: z.number(),
});
const Snap = z.object({
  before: Mine,
  after: Mine,
  events: z.array(z.string()),
  links: z.array(z.object({ id: z.string(), side: z.enum(['from', 'to']) })),
  droppedLinks: z.array(
    z.object({ id: z.string(), space_id: z.string(), from_id: z.string(), to_id: z.string(), kind: z.string(), state: z.string() }),
  ),
  addedSpellings: z.array(z.string()),
  evidence: z.array(z.string()),
  choices: z.array(z.object({ field: z.string(), evidence_id: z.string().nullable() })),
  droppedChoices: z.array(
    z.object({ field: z.string(), evidence_id: z.string().nullable(), by: z.string(), at: z.string(), space_id: z.string() }),
  ),
  projects: z.array(z.string()),
  droppedProjects: z.array(z.string()),
});
type Snap = z.infer<typeof Snap>;

export function researchRoutes(r: Routes): void {
  // ---- facts and conflicts (S5-21) ----
  r.add(research.evidence, { guard: { feature: 88, action: 'view' } }, async (c) => {
    const p = loadPerson(c, c.params.id ?? '');
    const o = wordsOf(c, p);
    const rules = rulesOf(c.app, c.spaceId);
    if (p.merged_into || o.masked)
      return {
        person: o,
        movedTo: p.merged_into,
        groups: [],
        counts: { facts: 0, open: 0, settled: 0 },
        rules,
        history: [],
        may: { add: false, decide: false, rules: false },
      };
    const groups = groupsFor(c, p.id, rules);
    const full = mayDo(c, 88, 'correct') === 'full';
    return {
      person: o,
      movedTo: null,
      groups,
      counts: countsOf(groups),
      rules,
      history: historyOf(c, p.id),
      may: { add: full, decide: full, rules: full },
    };
  });
  const evidenceNow = (c: Ctx, id: string): ReturnType<typeof research.evidence.out.parse> => {
    const p = openPerson(c, id);
    const rules = rulesOf(c.app, c.spaceId);
    const groups = groupsFor(c, p.id, rules);
    const full = mayDo(c, 88, 'correct') === 'full';
    return research.evidence.out.parse({
      person: wordsOf(c, p),
      movedTo: null,
      groups,
      counts: countsOf(groups),
      rules,
      history: historyOf(c, p.id),
      may: { add: full, decide: full, rules: full },
    });
  };
  r.add(research.addFact, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = openPerson(c, c.params.id ?? '');
    if (i.fileId && !c.app.db.one("SELECT 1 AS x FROM files WHERE id=? AND space_id=? AND status='active'", i.fileId, c.spaceId))
      throw new HttpError(404, 'That file is not here.', 'not_found');
    if ((c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM evidence WHERE person_id=?', p.id)?.n ?? 0) >= 200)
      throw new HttpError(413, 'That is enough facts for one person.', 'space_limit');
    const id = newId();
    c.app.db.run(
      'INSERT INTO evidence(id,space_id,person_id,field,value,kind,file_id,cite,note,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      p.id,
      i.field,
      i.value,
      i.kind,
      i.fileId,
      i.cite,
      i.note,
      c.user.id,
      now(),
    );
    note(c, 'research.fact_added', p.id, { field: i.field, value: i.value, kind: i.kind });
    const g = groupsFor(c, p.id, rulesOf(c.app, c.spaceId))
      .flatMap((x) => x.rows)
      .find((x) => x.id === id);
    if (!g) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { fact: g };
  });
  r.add(research.removeFact, { guard: { feature: 88, action: 'correct' } }, async (c) => {
    needFull(c);
    const e = c.app.db.one<{ person_id: string; field: string }>(
      'SELECT person_id,field FROM evidence WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!e) throw new HttpError(404, 'Not found.', 'not_found');
    openPerson(c, e.person_id);
    c.app.db.run('DELETE FROM evidence WHERE id=?', c.params.id ?? '');
    note(c, 'research.fact_removed', e.person_id, { field: e.field });
    return { ok: true as const };
  });
  r.add(research.decide, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = openPerson(c, c.params.id ?? '');
    const { db } = c.app;
    const pick = i.evidenceId
      ? db.one<{ id: string; value: string }>(
          'SELECT id,value FROM evidence WHERE id=? AND person_id=? AND field=?',
          i.evidenceId,
          p.id,
          i.field,
        )
      : undefined;
    if (i.evidenceId && !pick) throw new HttpError(404, 'That fact is not here.', 'not_found');
    db.tx(() => {
      if (pick) {
        db.run(
          'INSERT INTO evidence_choice(person_id,field,space_id,evidence_id,by,at) VALUES(?,?,?,?,?,?) ON CONFLICT(person_id,field) DO UPDATE SET evidence_id=excluded.evidence_id, by=excluded.by, at=excluded.at',
          p.id,
          i.field,
          c.spaceId,
          pick.id,
          c.user.id,
          now(),
        );
        // Accepting a value also writes it on the person's page, where there is a place for it.
        if (i.field === 'Birth year') db.run('UPDATE people SET born=? WHERE id=?', pick.value.slice(0, 40), p.id);
        if (i.field === 'Died') db.run('UPDATE people SET died=? WHERE id=?', pick.value.slice(0, 40), p.id);
        if (i.field === 'Name') {
          db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', p.id, c.spaceId, p.name);
          for (const x of db.all<{ value: string }>('SELECT value FROM evidence WHERE person_id=? AND field=?', p.id, 'Name'))
            if (norm(x.value) !== norm(pick.value))
              db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', p.id, c.spaceId, x.value.slice(0, 120));
          db.run('UPDATE people SET name=? WHERE id=?', pick.value.slice(0, 120), p.id);
        }
        note(c, 'research.accepted', p.id, { field: i.field, value: pick.value });
      } else if (i.both) {
        db.run(
          'INSERT INTO evidence_choice(person_id,field,space_id,evidence_id,by,at) VALUES(?,?,?,NULL,?,?) ON CONFLICT(person_id,field) DO UPDATE SET evidence_id=NULL, by=excluded.by, at=excluded.at',
          p.id,
          i.field,
          c.spaceId,
          c.user.id,
          now(),
        );
        note(c, 'research.both', p.id, { field: i.field });
      } else {
        db.run('DELETE FROM evidence_choice WHERE person_id=? AND field=?', p.id, i.field);
        note(c, 'research.reopened', p.id, { field: i.field });
      }
    });
    return evidenceNow(c, p.id);
  });
  r.add(research.rules, { guard: { feature: 88, action: 'view' } }, async (c) => ({ rules: rulesOf(c.app, c.spaceId) }));
  r.add(research.setRules, { guard: { feature: 88, action: 'correct' } }, async (c, i) => {
    needFull(c);
    c.app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?,'research.rules',?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      c.spaceId,
      JSON.stringify(i),
    );
    note(c, 'research.rules', c.spaceId, i);
    return { rules: i };
  });

  // ---- proof report (S5-23) ----
  r.add(research.proof, { guard: { feature: 89, action: 'view' } }, async (c, i) => proofOf(c, openPerson(c, c.params.id ?? ''), i.field));
  r.add(research.saveProof, { guard: { feature: 89, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const p = openPerson(c, c.params.id ?? '');
    const fresh = proofOf(c, p, i.field);
    // Wording that equals the template is stored as "no change", so the template keeps following the facts.
    const stored = c.app.db.one<{ question: string | null; analysis: string | null; conclusion: string | null }>(
      'SELECT question,analysis,conclusion FROM proof_reports WHERE person_id=? AND field=?',
      p.id,
      i.field,
    );
    c.app.db.run('DELETE FROM proof_reports WHERE person_id=? AND field=?', p.id, i.field);
    const same = (cur: string | null, next: string, shown: string): string | null => (next === shown && cur === null ? null : next);
    c.app.db.run(
      'INSERT INTO proof_reports(person_id,field,space_id,question,analysis,conclusion,edited_by,edited_at) VALUES(?,?,?,?,?,?,?,?)',
      p.id,
      i.field,
      c.spaceId,
      same(stored?.question ?? null, i.question, fresh.question),
      same(stored?.analysis ?? null, i.analysis, fresh.analysis),
      same(stored?.conclusion ?? null, i.conclusion, fresh.conclusion),
      c.user.id,
      now(),
    );
    note(c, 'research.proof_edited', p.id, { field: i.field });
    return proofOf(c, p, i.field);
  });
  r.add(research.checkProof, { guard: { feature: 89, action: 'approve' } }, async (c, i) => {
    const p = openPerson(c, c.params.id ?? '');
    const row = c.app.db.one<{ edited_by: string | null }>(
      'SELECT edited_by FROM proof_reports WHERE person_id=? AND field=?',
      p.id,
      i.field,
    );
    if (i.checked && row?.edited_by === c.user.id)
      throw new HttpError(409, 'A second person must check this report. You wrote the last change.', 'second_person');
    if (!row) c.app.db.run('INSERT INTO proof_reports(person_id,field,space_id) VALUES(?,?,?)', p.id, i.field, c.spaceId);
    c.app.db.run(
      'UPDATE proof_reports SET checked_by=?, checked_at=? WHERE person_id=? AND field=?',
      i.checked ? c.user.id : null,
      i.checked ? now() : null,
      p.id,
      i.field,
    );
    note(c, i.checked ? 'research.proof_checked' : 'research.proof_unchecked', p.id, { field: i.field });
    return proofOf(c, p, i.field);
  });
  r.add(research.proofFile, { guard: { feature: 89, action: 'run' }, raw: true }, async (c, i) => {
    const p = openPerson(c, c.params.id ?? '');
    const rep = proofOf(c, p, i.field);
    note(c, 'export.proof', p.id, { field: i.field, format: i.format });
    await sendReport(c, proofBlocks(c, rep), i.format, `Proof report ${rep.person.name} ${i.field}`);
  });

  // ---- merging two profiles (S5-22) ----
  r.add(research.pairs, { guard: { feature: 85, action: 'view' } }, async (c) => {
    const { db } = c.app;
    const rows = db
      .all<PerRow>(
        'SELECT id,name,born,died,deceased,minor,opened,face_permission,notes,sample,created,merged_into FROM people WHERE space_id=? AND merged_into IS NULL ORDER BY name LIMIT 1500',
        c.spaceId,
      )
      .filter((p) => !isMasked(c, p));
    const skip = new Set(
      db
        .all<{ a_id: string; b_id: string }>('SELECT a_id,b_id FROM not_same WHERE space_id=?', c.spaceId)
        .map((x) => `${x.a_id}|${x.b_id}`),
    );
    const buckets = new Map<string, PerRow[]>();
    for (const p of rows) {
      // Grouped by how the surname sounds, so Walsh, Welsh and Walshe are compared with each other.
      const k = soundex(surname(p.name));
      buckets.set(k, [...(buckets.get(k) ?? []), p]);
    }
    const out: { a: Side; b: Side; reasons: string[] }[] = [];
    for (const list of buckets.values())
      for (let x = 0; x < list.length && out.length < 50; x++)
        for (let y = x + 1; y < list.length && out.length < 50; y++) {
          const a = list[x];
          const b = list[y];
          if (!a || !b || skip.has(pairKey(a.id, b.id).join('|'))) continue;
          const why = reasonsFor(c, a, b);
          // A shared surname and a shared place are not enough (a husband and wife have both): the given names must look alike too.
          const likely = (why.includes('Same surname') || why.includes(SOUNDS)) && givenAlike(a.name, b.name) && why.length >= 2;
          if (likely) out.push({ a: side(c, a), b: side(c, b), reasons: why });
        }
    return { pairs: out, dismissed: skip.size };
  });
  r.add(research.mergeView, { guard: { feature: 85, action: 'view' } }, async (c, i) => {
    if (i.a === i.b) throw new HttpError(400, 'Choose two different people.', 'bad_merge');
    const a = openPerson(c, i.a);
    const b = openPerson(c, i.b);
    return {
      a: side(c, a),
      b: side(c, b),
      reasons: reasonsFor(c, a, b),
      rules: rulesOf(c.app, c.spaceId),
      may: { merge: mayDo(c, 85, 'correct') === 'full', dismiss: mayDo(c, 85, 'correct') !== null },
    };
  });
  r.add(research.notSame, { guard: { feature: 85, action: 'correct' } }, async (c, i) => {
    if (i.a === i.b) throw new HttpError(400, 'Choose two different people.', 'bad_merge');
    openPerson(c, i.a);
    openPerson(c, i.b);
    const [x, y] = pairKey(i.a, i.b);
    c.app.db.run('INSERT OR IGNORE INTO not_same(space_id,a_id,b_id,by,at) VALUES(?,?,?,?,?)', c.spaceId, x, y, c.user.id, now());
    note(c, 'research.not_same', x, { other: y });
    return { ok: true as const };
  });
  r.add(research.merge, { guard: { feature: 85, action: 'correct' } }, async (c, i) => {
    needFull(c);
    const { db } = c.app;
    if (i.keep === i.remove) throw new HttpError(400, 'Choose two different people.', 'bad_merge');
    const keep = openPerson(c, i.keep);
    const gone = openPerson(c, i.remove);
    if (rulesOf(c.app, c.spaceId).askBeforeMerging && !i.confirmed)
      throw new HttpError(409, 'This workspace asks you to confirm a merge first.', 'confirm_needed');
    if (isAncestor(c, keep.id, gone.id) || isAncestor(c, gone.id, keep.id))
      throw new HttpError(409, 'One of them is a parent or grandparent of the other, so they cannot be the same person.', 'loop');
    const pickOf = (k: 'keep' | 'remove') => (k === 'keep' ? keep : gone);
    const after = {
      name: pickOf(i.take.name).name,
      born: pickOf(i.take.born).born,
      died: pickOf(i.take.died).died,
      notes: pickOf(i.take.notes).notes,
      // The safer of the two is kept: still a minor, still treated as deceased only if both agree, and face permission only if both gave it.
      minor: keep.minor || gone.minor ? 1 : 0,
      deceased: keep.deceased && gone.deceased ? 1 : 0,
      face_permission: keep.face_permission && gone.face_permission ? 1 : 0,
    };
    const before = {
      name: keep.name,
      born: keep.born,
      died: keep.died,
      notes: keep.notes,
      minor: keep.minor,
      deceased: keep.deceased,
      face_permission: keep.face_permission,
    };
    const snap: Snap = {
      before,
      after,
      events: [],
      links: [],
      droppedLinks: [],
      addedSpellings: [],
      evidence: [],
      choices: [],
      droppedChoices: [],
      projects: [],
      droppedProjects: [],
    };
    const mergeId = newId();
    db.tx(() => {
      const spell = (variant: string): void => {
        if (!variant.trim() || norm(variant) === norm(after.name)) return;
        if (
          db.run('INSERT OR IGNORE INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', keep.id, c.spaceId, variant.slice(0, 120)) > 0
        )
          snap.addedSpellings.push(variant.slice(0, 120));
      };
      spell(keep.name);
      spell(gone.name);
      for (const s of db.all<{ variant: string }>('SELECT variant FROM spellings WHERE person_id=?', gone.id)) spell(s.variant);
      db.run(
        'UPDATE people SET name=?,born=?,died=?,notes=?,minor=?,deceased=?,face_permission=? WHERE id=?',
        after.name,
        after.born,
        after.died,
        after.notes,
        after.minor,
        after.deceased,
        after.face_permission,
        keep.id,
      );
      for (const e of db.all<{ id: string }>('SELECT id FROM events WHERE person_id=?', gone.id)) snap.events.push(e.id);
      db.run('UPDATE events SET person_id=? WHERE person_id=?', keep.id, gone.id);
      for (const l of db.all<LinkRow>(
        'SELECT id,space_id,from_id,to_id,kind,state FROM links WHERE from_id=? OR to_id=?',
        gone.id,
        gone.id,
      )) {
        const from = l.from_id === gone.id ? keep.id : l.from_id;
        const to = l.to_id === gone.id ? keep.id : l.to_id;
        const dup = db.one('SELECT 1 AS x FROM links WHERE from_id=? AND to_id=? AND kind=? AND id<>?', from, to, l.kind, l.id);
        if (from === to || dup) {
          snap.droppedLinks.push(l);
          db.run('DELETE FROM links WHERE id=?', l.id);
        } else {
          snap.links.push({ id: l.id, side: l.from_id === gone.id ? 'from' : 'to' });
          db.run('UPDATE links SET from_id=?, to_id=? WHERE id=?', from, to, l.id);
        }
      }
      for (const e of db.all<{ id: string }>('SELECT id FROM evidence WHERE person_id=?', gone.id)) snap.evidence.push(e.id);
      db.run('UPDATE evidence SET person_id=? WHERE person_id=?', keep.id, gone.id);
      for (const ch of db.all<{ field: string; evidence_id: string | null; by: string; at: string; space_id: string }>(
        'SELECT field,evidence_id,by,at,space_id FROM evidence_choice WHERE person_id=?',
        gone.id,
      )) {
        if (db.one('SELECT 1 AS x FROM evidence_choice WHERE person_id=? AND field=?', keep.id, ch.field)) {
          snap.droppedChoices.push(ch);
          db.run('DELETE FROM evidence_choice WHERE person_id=? AND field=?', gone.id, ch.field);
        } else {
          snap.choices.push({ field: ch.field, evidence_id: ch.evidence_id });
          db.run('UPDATE evidence_choice SET person_id=? WHERE person_id=? AND field=?', keep.id, gone.id, ch.field);
        }
      }
      for (const m of db.all<{ project_id: string }>('SELECT project_id FROM research_people WHERE person_id=?', gone.id)) {
        if (db.one('SELECT 1 AS x FROM research_people WHERE project_id=? AND person_id=?', m.project_id, keep.id))
          snap.droppedProjects.push(m.project_id);
        else snap.projects.push(m.project_id);
      }
      db.run('UPDATE OR IGNORE research_people SET person_id=? WHERE person_id=?', keep.id, gone.id);
      db.run('DELETE FROM research_people WHERE person_id=?', gone.id);
      db.run('UPDATE research_notes SET person_id=? WHERE person_id=?', keep.id, gone.id);
      db.run('UPDATE people SET merged_into=? WHERE id=?', keep.id, gone.id);
      db.run(
        'INSERT INTO merges(id,space_id,keep_id,gone_id,snapshot,by,at) VALUES(?,?,?,?,?,?,?)',
        mergeId,
        c.spaceId,
        keep.id,
        gone.id,
        JSON.stringify(snap),
        c.user.id,
        now(),
      );
      note(c, 'research.merged', keep.id, { removed: gone.id, removedName: gone.name, merge: mergeId });
    });
    return { mergeId, person: wordsOf(c, loadPerson(c, keep.id)) };
  });
  r.add(research.merges, { guard: { feature: 85, action: 'view' } }, async (c) => {
    const { db } = c.app;
    const rows = db.all<{
      id: string;
      keep_id: string;
      gone_id: string;
      by: string;
      at: string;
      undone_at: string | null;
      undone_by: string | null;
    }>('SELECT id,keep_id,gone_id,by,at,undone_at,undone_by FROM merges WHERE space_id=? ORDER BY at DESC LIMIT 20', c.spaceId);
    const name = (id: string): string => {
      const p = db.one<PerRow>(
        'SELECT id,name,born,died,deceased,minor,opened,face_permission,notes,sample,created,merged_into FROM people WHERE id=?',
        id,
      );
      return p ? wordsOf(c, p).name : 'A person who was removed';
    };
    return {
      merges: rows.map((m) => ({
        id: m.id,
        keepId: m.keep_id,
        keepName: name(m.keep_id),
        goneName: name(m.gone_id),
        by: userName(c.app, m.by),
        at: m.at,
        undoneBy: m.undone_by ? userName(c.app, m.undone_by) : null,
        undoneAt: m.undone_at,
      })),
    };
  });
  r.add(research.undoMerge, { guard: { feature: 85, action: 'correct' } }, async (c) => {
    needFull(c);
    const { db } = c.app;
    const m = db.one<{ id: string; keep_id: string; gone_id: string; snapshot: string; undone_at: string | null }>(
      'SELECT id,keep_id,gone_id,snapshot,undone_at FROM merges WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!m) throw new HttpError(404, 'That merge is not here.', 'not_found');
    if (m.undone_at) throw new HttpError(409, 'That merge was already undone.', 'already_undone');
    const keep = loadPerson(c, m.keep_id);
    const gone = loadPerson(c, m.gone_id);
    if (keep.merged_into || gone.merged_into !== keep.id)
      throw new HttpError(409, 'These profiles have changed since the merge, so it cannot be undone from here.', 'changed');
    if (isMasked(c, keep) || isMasked(c, gone))
      throw new HttpError(403, 'This person may be alive. Only an Admin can change them.', 'living');
    const snap = Snap.parse(JSON.parse(m.snapshot)); // our own record, written by the merge above
    db.tx(() => {
      db.run('UPDATE people SET merged_into=NULL WHERE id=?', gone.id);
      // A field goes back only if nobody has changed it since the merge.
      for (const f of ['name', 'born', 'died', 'notes', 'minor', 'deceased', 'face_permission'] as const)
        if (keep[f] === snap.after[f]) db.run(`UPDATE people SET ${f}=? WHERE id=?`, snap.before[f], keep.id); // scan-ok: f comes from the fixed list above
      for (const id of snap.events) db.run('UPDATE events SET person_id=? WHERE id=? AND person_id=?', gone.id, id, keep.id);
      for (const l of snap.links)
        db.run(
          `UPDATE links SET ${l.side === 'from' ? 'from_id' : 'to_id'}=? WHERE id=? AND ${l.side === 'from' ? 'from_id' : 'to_id'}=?`,
          gone.id,
          l.id,
          keep.id,
        ); // scan-ok: the column comes from a fixed pair
      for (const l of snap.droppedLinks)
        if (db.one('SELECT 1 AS x FROM people WHERE id=?', l.from_id) && db.one('SELECT 1 AS x FROM people WHERE id=?', l.to_id))
          db.run(
            'INSERT OR IGNORE INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,?)',
            l.id,
            l.space_id,
            l.from_id,
            l.to_id,
            l.kind,
            l.state,
          );
      for (const v of snap.addedSpellings) db.run('DELETE FROM spellings WHERE person_id=? AND variant=?', keep.id, v);
      for (const id of snap.evidence) db.run('UPDATE evidence SET person_id=? WHERE id=? AND person_id=?', gone.id, id, keep.id);
      for (const ch of snap.choices)
        db.run(
          'UPDATE evidence_choice SET person_id=? WHERE person_id=? AND field=? AND evidence_id IS ?',
          gone.id,
          keep.id,
          ch.field,
          ch.evidence_id,
        );
      for (const ch of snap.droppedChoices)
        if (ch.evidence_id === null || db.one('SELECT 1 AS x FROM evidence WHERE id=?', ch.evidence_id))
          db.run(
            'INSERT OR IGNORE INTO evidence_choice(person_id,field,space_id,evidence_id,by,at) VALUES(?,?,?,?,?,?)',
            gone.id,
            ch.field,
            ch.space_id,
            ch.evidence_id,
            ch.by,
            ch.at,
          );
      for (const pr of snap.projects)
        db.run('UPDATE research_people SET person_id=? WHERE project_id=? AND person_id=?', gone.id, pr, keep.id);
      for (const pr of snap.droppedProjects) db.run('INSERT OR IGNORE INTO research_people(project_id,person_id) VALUES(?,?)', pr, gone.id);
      db.run('UPDATE merges SET undone_at=?, undone_by=? WHERE id=?', now(), c.user.id, m.id);
      note(c, 'research.merge_undone', keep.id, { restored: gone.id, merge: m.id });
    });
    return { person: wordsOf(c, loadPerson(c, keep.id)) };
  });

  // ---- the workspace's name (the first-run guide) ----
  r.add(research.workspace, { guard: { self: true } }, async (c) => {
    const sp = c.app.db.one<{ name: string; sample: number }>('SELECT name,sample FROM spaces WHERE id=?', c.spaceId);
    return {
      name: sp?.name ?? '',
      sample: !!sp?.sample,
      may: { rename: decidePlatform(c.app, c.actor, 'roles.manage', 'admin').outcome === 'allow' },
    };
  });
  r.add(research.rename, { guard: { platform: 'roles.manage', action: 'admin' } }, async (c, i) => {
    const old = c.app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? '';
    c.app.db.run('UPDATE spaces SET name=? WHERE id=?', i.name, c.spaceId);
    note(c, 'workspace.renamed', c.spaceId, { from: old, to: i.name });
    return { name: i.name };
  });
}
