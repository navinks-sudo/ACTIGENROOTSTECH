import { z } from 'zod';
import { FIELDS, WEIGHT_OF, type Fact, type Field, type Group, type Kind, type Rules } from '../../shared/contract/research.ts';
import { audit } from './audit.ts';
import { decideFeature } from './authz.ts';
import type { App } from './context.ts';
import { HttpError } from './http.ts';
import type { Ctx } from './router.ts';
import { outPerson, type PRow } from './routes/people.ts';
import { fileVisible } from './routes/features.ts';

// What the research screens share: finding a person, working out a person's facts and conflicts, the research rules, and the words used in the history.

export interface PerRow extends PRow {
  merged_into: string | null;
}
const PERSON = 'SELECT id,name,born,died,deceased,minor,opened,face_permission,notes,sample,created,merged_into FROM people';

export function loadPerson(c: Ctx, id: string): PerRow {
  const p = c.app.db.one<PerRow>(`${PERSON} WHERE id=? AND space_id=?`, id, c.spaceId);
  if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
  return p;
}
/** A person who might be alive is shown to the roles the space chose only as "Living person": research on them is closed to those roles. */
export function openPerson(c: Ctx, id: string): PerRow {
  const p = loadPerson(c, id);
  if (p.merged_into) throw new HttpError(404, 'That profile was merged into another one.', 'merged');
  if (outPerson(c.app, c.actor, p).masked)
    throw new HttpError(403, 'This person may be alive, so their research is closed to your role. An Admin can open them first.', 'living');
  return p;
}
export const isMasked = (c: Ctx, p: PerRow): boolean => outPerson(c.app, c.actor, p).masked;

/** What this person's role may do with a feature: the full right, a limited one (confirm or reject only), or none. */
export function mayDo(c: Ctx, feature: number, action: Parameters<typeof decideFeature>[3]): 'full' | 'limited' | null {
  const v = decideFeature(c.app, c.actor, feature, action).outcome;
  return v === 'allow' ? 'full' : v === 'limited' ? 'limited' : null;
}
/** Stops a Checker (a limited level) from changing things. Checkers confirm or reject; they do not add or merge. */
export function needFull(c: Ctx): void {
  if (c.limited !== null) throw new HttpError(403, 'Your role can confirm or reject here, but not add or change things.', 'not_allowed');
}
export function note(c: Ctx, action: string, target: string, detail: Record<string, unknown> = {}): void {
  audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action, target, detail, rid: c.rid });
}

const Bag = z.record(z.string(), z.unknown());
export const DEFAULT_RULES: Rules = { recordsBeatMemory: true, originalBeatsDerived: true, askBeforeMerging: true };
export function rulesOf(app: App, space: string): Rules {
  const raw = app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='research.rules'", space)?.value;
  try {
    const v = Bag.safeParse(raw ? JSON.parse(raw) : null);
    if (v.success) {
      const o = v.data;
      const pick = (k: keyof Rules): boolean => (typeof o[k] === 'boolean' ? o[k] : DEFAULT_RULES[k]);
      return {
        recordsBeatMemory: pick('recordsBeatMemory'),
        originalBeatsDerived: pick('originalBeatsDerived'),
        askBeforeMerging: pick('askBeforeMerging'),
      };
    }
  } catch {
    // a broken setting counts as the defaults
  }
  return DEFAULT_RULES;
}

export const norm = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

interface EvRow {
  id: string;
  field: Field;
  value: string;
  kind: Kind;
  file_id: string | null;
  cite: string;
  note: string;
  created_by: string;
  created: string;
}
const COUNT: Record<Kind, number> = { original: 3, derived: 2, caption: 2, told: 1 };
/** How much a kind of source counts when the rules are applied. The same rules are written beside the facts. */
const countOf = (k: Kind, r: Rules): number =>
  k === 'told' && !r.recordsBeatMemory ? 2 : k === 'original' && !r.originalBeatsDerived ? 2 : COUNT[k];

export const userName = (app: App, id: string | null): string =>
  id ? (app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone') : 'Someone';

/** The facts about one person, grouped by what they say, with the state of each group (single, agreed, conflict, settled, both). */
export function groupsFor(c: Ctx, personId: string, rules: Rules): Group[] {
  const { app } = c;
  const rows = app.db.all<EvRow>(
    'SELECT id,field,value,kind,file_id,cite,note,created_by,created FROM evidence WHERE person_id=? AND space_id=? ORDER BY created,id',
    personId,
    c.spaceId,
  );
  const choices = new Map(
    app.db
      .all<{ field: Field; evidence_id: string | null; by: string; at: string }>(
        'SELECT field,evidence_id,by,at FROM evidence_choice WHERE person_id=?',
        personId,
      )
      .map((x) => [x.field, x]),
  );
  const names = new Map<string, string>();
  const fileInfo = new Map<string, { name: string; ok: boolean }>();
  const fileOf = (id: string): { name: string; ok: boolean } => {
    const seen = fileInfo.get(id);
    if (seen) return seen;
    const f = app.db.one<{ name: string; living: string; collection_id: string | null }>(
      "SELECT name,living,collection_id FROM files WHERE id=? AND space_id=? AND status='active'",
      id,
      c.spaceId,
    );
    const v = f ? { name: f.name, ok: fileVisible(app, c.actor, f) } : { name: '', ok: false };
    fileInfo.set(id, v);
    return v;
  };
  const fact = (x: EvRow): Fact => {
    const f = x.file_id ? fileOf(x.file_id) : null;
    if (!names.has(x.created_by)) names.set(x.created_by, userName(app, x.created_by));
    return {
      id: x.id,
      value: x.value,
      kind: x.kind,
      weight: WEIGHT_OF[x.kind],
      file: f?.ok && x.file_id ? { id: x.file_id, name: f.name } : null,
      fileHidden: !!f && !f.ok,
      cite: x.cite,
      note: x.note,
      by: names.get(x.created_by) ?? 'Someone',
      at: x.created,
    };
  };
  const out: Group[] = [];
  for (const field of FIELDS) {
    const mine = rows.filter((r) => r.field === field);
    if (mine.length === 0) continue;
    const ch = choices.get(field) ?? null;
    const distinct = new Set(mine.map((r) => norm(r.value)));
    const status: Group['status'] = ch
      ? ch.evidence_id
        ? 'settled'
        : 'both'
      : mine.length === 1
        ? 'single'
        : distinct.size === 1
          ? 'agreed'
          : 'conflict';
    let suggested: string | null = null;
    if (status === 'conflict') {
      const total = new Map<string, { n: number; top: EvRow }>();
      for (const r of mine) {
        const k = norm(r.value);
        const cur = total.get(k);
        const w = countOf(r.kind, rules);
        total.set(k, { n: (cur?.n ?? 0) + w, top: cur && countOf(cur.top.kind, rules) >= w ? cur.top : r });
      }
      const ranked = [...total.values()].sort((a, b) => b.n - a.n);
      if (ranked[0] && (!ranked[1] || ranked[0].n > ranked[1].n)) suggested = ranked[0].top.id;
    }
    out.push({
      field,
      status,
      rows: mine.map(fact),
      choice: ch ? { evidenceId: ch.evidence_id, by: userName(app, ch.by), at: ch.at } : null,
      suggested,
    });
  }
  return out;
}
export const countsOf = (groups: readonly Group[]): { facts: number; open: number; settled: number } => ({
  facts: groups.length,
  open: groups.filter((g) => g.status === 'conflict').length,
  settled: groups.filter((g) => g.status === 'agreed' || g.status === 'settled' || g.status === 'both').length,
});

const SAY: Record<string, (d: Record<string, unknown>) => string> = {
  'research.fact_added': (d) => `added a ${s(d.field)} fact: ${s(d.value)}`,
  'research.fact_removed': (d) => `removed a ${s(d.field)} fact`,
  'research.accepted': (d) => `accepted ${s(d.value)} for ${s(d.field)}`,
  'research.both': (d) => `kept both values for ${s(d.field)}`,
  'research.reopened': (d) => `reopened ${s(d.field)}`,
  'research.merged': (d) => `merged in ${s(d.removedName)}`,
  'research.merge_undone': () => 'undid a merge',
  'research.proof_edited': (d) => `edited the proof report for ${s(d.field)}`,
  'research.proof_checked': (d) => `checked the proof report for ${s(d.field)}`,
  'research.proof_unchecked': (d) => `took back the check on the proof report for ${s(d.field)}`,
};
const s = (v: unknown): string => (typeof v === 'string' ? v : '');
/** The last changes to one person's research, in plain words. */
export function historyOf(c: Ctx, personId: string): { at: string; by: string; text: string }[] {
  return c.app.db
    .all<{ at: string; actor: string | null; action: string; detail: string }>(
      "SELECT at,actor,action,detail FROM audit WHERE space_id=? AND target=? AND action LIKE 'research.%' ORDER BY seq DESC LIMIT 8",
      c.spaceId,
      personId,
    )
    .flatMap((a) => {
      const say = SAY[a.action];
      if (!say) return [];
      let d: Record<string, unknown> = {};
      try {
        const v = Bag.safeParse(JSON.parse(a.detail));
        if (v.success) d = v.data;
      } catch {
        // an unreadable detail leaves the sentence short
      }
      return [{ at: a.at, by: userName(c.app, a.actor), text: say(d) }];
    });
}
