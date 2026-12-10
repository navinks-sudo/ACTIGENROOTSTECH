import { person, type HistoryRow } from '../../../shared/contract/person.ts';
import { audit } from '../audit.ts';
import { now } from '../db.ts';
import { HttpError } from '../http.ts';
import { notify } from '../notices.ts';
import { cell } from '../recordExport.ts';
import type { Routes } from '../router.ts';
import { loadFile } from './library.ts';
import { fileVisible } from './features.ts';
import { outPerson, SELECT, type PRow } from './people.ts';

const DAY = 24 * 3600_000;
/** What each audited change on a person is called in plain words. Anything not listed is not shown. */
const WHAT: Record<string, string> = {
  'person.added': 'added this person',
  'person.edited': 'changed the details',
  'person.opened': 'showed this person to everyone, even though they may be alive',
  'person.closed': 'hid this person again',
  'person.merged': 'joined another person into this one',
  'face.allowed': 'said faces may be found for this person',
  'face.withdrawn': 'took back the permission to find faces',
  'event.added': 'added an event',
  'event.removed': 'took an event off',
  'link.added': 'linked a relative',
  'link.removed': 'took away a link',
};
const linkWord = (detail: string): string => {
  try {
    const parsed: unknown = JSON.parse(detail);
    const kind = typeof parsed === 'object' && parsed !== null && 'kind' in parsed ? parsed.kind : null;
    return kind === 'partner' ? 'linked a partner' : 'linked a parent or a child';
  } catch {
    return 'linked a relative';
  }
};

/** The Person screen's own calls: change history, asking the Owner to show a private person, and the Library's list export. */
export function personRoutes(r: Routes): void {
  r.add(person.history, { guard: { platform: 'audit.read', action: 'view' } }, async (c) => {
    const { app } = c;
    const p = app.db.one<PRow>(`${SELECT} WHERE id=? AND space_id=? AND merged_into IS NULL`, c.params.id ?? '', c.spaceId);
    if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
    const limited = c.limited !== null || c.actor.baseRole !== 'Admin';
    // A person who may be alive and is hidden from this role has no history to read either.
    if (outPerson(app, c.actor, p).masked) return { rows: [], limitedToYou: limited };
    // A row belongs to this person when it is about them, one of their events or one of their links; a removed event or link is found by who it was for.
    const targets = [
      p.id,
      ...app.db.all<{ id: string }>('SELECT id FROM events WHERE person_id=?', p.id).map((e) => e.id),
      ...app.db
        .all<{ id: string }>('SELECT id FROM links WHERE space_id=? AND (from_id=? OR to_id=?)', c.spaceId, p.id, p.id)
        .map((l) => l.id),
    ];
    const marks = targets.map(() => '?').join(',');
    const shown = Object.keys(WHAT);
    const rows = app.db.all<{ at: string; actor: string; name: string | null; action: string; detail: string }>(
      `SELECT a.at,a.actor,u.name,a.action,a.detail FROM audit a LEFT JOIN users u ON u.id=a.actor
       WHERE a.space_id=? AND a.action IN (${shown.map(() => '?').join(',')})
         AND (a.target IN (${marks}) OR json_extract(a.detail,'$.person')=? OR json_extract(a.detail,'$.from')=? OR json_extract(a.detail,'$.to')=?)${limited ? ' AND a.actor=?' : ''}
       ORDER BY a.seq DESC LIMIT 40`,
      c.spaceId,
      ...shown,
      ...targets,
      p.id,
      p.id,
      p.id,
      ...(limited ? [c.user.id] : []),
    );
    const out: HistoryRow[] = rows.map((x) => ({
      at: x.at,
      who: x.name ?? 'Someone',
      mine: x.actor === c.user.id,
      what: x.action === 'link.added' ? linkWord(x.detail) : (WHAT[x.action] ?? 'made a change'),
    }));
    return { rows: out, limitedToYou: limited };
  });

  // Not a way round the rule: this only tells the Owner. Showing the person stays the Owner's own switch (people.open, feature 135).
  r.add(person.askShow, { guard: { feature: 76, action: 'view' } }, async (c) => {
    const { app } = c;
    const p = app.db.one<PRow>(`${SELECT} WHERE id=? AND space_id=? AND merged_into IS NULL`, c.params.id ?? '', c.spaceId);
    if (!p) throw new HttpError(404, 'That person is not here.', 'not_found');
    if (!outPerson(app, c.actor, p).masked) throw new HttpError(409, 'You can already see this person.', 'not_hidden');
    const since = new Date(app.clock() - DAY).toISOString();
    const done = app.db.one(
      "SELECT 1 AS x FROM audit WHERE space_id=? AND actor=? AND action='person.ask_show' AND target=? AND at>?",
      c.spaceId,
      c.user.id,
      p.id,
      since,
    );
    const owners = app.db.all<{ id: string }>(
      "SELECT id FROM users WHERE space_id=? AND role='Admin' AND status='active' AND id<>?",
      c.spaceId,
      c.user.id,
    );
    if (done) return { already: true, owners: owners.length };
    if (owners.length === 0) throw new HttpError(409, 'There is no Owner to ask in this space.', 'no_owner');
    for (const o of owners)
      notify(app, {
        space: c.spaceId,
        user: o.id,
        kind: 'request',
        title: `${c.user.name} asked to see ${p.name}`,
        body: 'This person may be alive, so they are hidden from some people. Open the page to show them or leave them hidden.',
        to: `/app/people/${p.id}`,
        action: 'Open the page',
      });
    audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'person.ask_show', target: p.id, rid: c.rid });
    return { already: false, owners: owners.length };
  });

  // The records ticked in the Library as a list. The same export rules as one record: the role and the export gate come from the guard,
  // and a record that might show someone alive is left out unless an Owner asks (an Owner may take it, as with one record).
  r.add(person.exportList, { guard: { feature: 151, action: 'export' } }, async (c, i) => {
    const { app } = c;
    const rows: string[][] = [['Name', 'Kind', 'Added', 'Pages', 'Note']];
    let left = 0;
    const kind: Record<string, string> = { paper: 'Paper', text: 'Text file', photo: 'Photo', tape: 'Recording', film: 'Film' };
    for (const id of new Set(i.ids)) {
      let f;
      try {
        f = loadFile(app, c.spaceId, id);
      } catch {
        left++;
        continue;
      }
      if (!fileVisible(app, c.actor, f) || (f.living !== 'no' && f.living !== 'opened' && c.actor.baseRole !== 'Admin')) {
        left++;
        continue;
      }
      rows.push([f.name, kind[f.kind] ?? f.kind, f.created.slice(0, 10), String(f.pages), f.note]);
    }
    if (rows.length === 1) throw new HttpError(403, 'None of those records can be taken out by you.', 'living');
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export.list',
      target: 'records',
      detail: { records: rows.length - 1, leftOut: left },
      rid: c.rid,
    });
    const text = String.fromCharCode(0xfeff) + rows.map((x) => x.map(cell).join(',')).join('\r\n') + '\r\n';
    return { filename: `records-${now().slice(0, 10)}.csv`, text, count: rows.length - 1, leftOut: left };
  });
}
