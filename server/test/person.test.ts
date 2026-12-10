import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const Id = z.object({ person: z.object({ id: z.string() }) });
const mk = async (h: Harness, p: Person, name: string, born: string, died = ''): Promise<string> =>
  Id.parse((await call(h, p, 'POST', '/api/people', { name, born, died })).body).person.id;
const History = z.object({ rows: z.array(z.object({ who: z.string(), mine: z.boolean(), what: z.string() })), limitedToYou: z.boolean() });
const Exp = z.object({ filename: z.string(), text: z.string(), count: z.number(), leftOut: z.number() });

describe('the person screen: history, asking the Owner, list export', () => {
  let h: Harness;
  let space: string;
  let owner: Person;
  let member: Person;
  let viewer: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    owner = await person(h, space, 'Admin', 'Olive Owner');
    member = await person(h, space, 'Operator', 'Mo Member');
    viewer = await person(h, space, 'Viewer', 'Vi Viewer');
  });
  after(() => h.close());

  it('history: the Owner sees everyone, a member sees their own, a viewer is refused, a hidden person has none', async () => {
    const a = await mk(h, owner, 'Hugh Hughes', '1850', '1910');
    const b = await mk(h, owner, 'Hannah Hughes', '1855', '1930');
    assert.equal((await call(h, owner, 'POST', `/api/people/${a}/events`, { year: 1870, title: 'Born', place: 'Leeds' })).status, 200);
    assert.equal((await call(h, member, 'POST', '/api/links', { fromId: a, toId: b, kind: 'partner' })).status, 200);
    assert.equal(
      (await call(h, member, 'PATCH', `/api/people/${a}`, { name: 'Hugh Hughes', born: '1850', died: '1910', notes: 'A note' })).status,
      200,
    );

    const all = History.parse((await call(h, owner, 'GET', `/api/people/${a}/history`)).body);
    assert.equal(all.limitedToYou, false);
    const said = all.rows.map((r) => r.what);
    for (const w of ['added this person', 'added an event', 'linked a partner', 'changed the details'])
      assert.ok(said.includes(w), `${w} in ${said.join(' | ')}`);
    assert.ok(
      all.rows.some((r) => r.who === 'Mo Member' && !r.mine),
      'the member is named, and it is not mine',
    );

    // Things taken away stay in the history: the event and the link are gone, their rows are not.
    const gone = z
      .object({ event: z.object({ id: z.string() }) })
      .parse((await call(h, owner, 'POST', `/api/people/${b}/events`, { year: 1900, title: 'Moved' })).body);
    assert.equal((await call(h, owner, 'DELETE', `/api/events/${gone.event.id}`)).status, 200);
    const linkId = z
      .object({ link: z.object({ id: z.string() }) })
      .parse((await call(h, owner, 'POST', '/api/links', { fromId: b, toId: a, kind: 'parent' })).body).link.id;
    assert.equal((await call(h, owner, 'DELETE', `/api/links/${linkId}`)).status, 200);
    const later = History.parse((await call(h, owner, 'GET', `/api/people/${b}/history`)).body).rows.map((r) => r.what);
    for (const w of ['added an event', 'took an event off', 'linked a parent or a child', 'took away a link'])
      assert.ok(later.includes(w), `${w} in ${later.join(' | ')}`);
    assert.ok(
      History.parse((await call(h, owner, 'GET', `/api/people/${a}/history`)).body).rows.some((r) => r.what === 'took away a link'),
      'the other person of a removed link sees it too',
    );

    const own = History.parse((await call(h, member, 'GET', `/api/people/${a}/history`)).body);
    assert.equal(own.limitedToYou, true);
    assert.ok(own.rows.length >= 2 && own.rows.every((r) => r.mine), 'only their own changes');
    assert.ok(!own.rows.some((r) => r.what === 'added an event'), 'the Owner’s change is not shown to them');

    assert.equal((await call(h, viewer, 'GET', `/api/people/${a}/history`)).status, 403, 'a viewer has no audit rights');
    assert.equal((await call(h, owner, 'GET', '/api/people/00000000-0000-4000-8000-000000000000/history')).status, 404);

    const alive = await mk(h, owner, 'Lena Living', '2001');
    assert.deepEqual(History.parse((await call(h, member, 'GET', `/api/people/${alive}/history`)).body).rows, [], 'hidden from a member');
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/people/${a}/history`)).status, 404, 'not across spaces');
  });

  it('asking the Owner: only for a person who is hidden from you, once a day, and the Owner gets a notice', async () => {
    const alive = await mk(h, owner, 'Lena Living', '2001');
    const dead = await mk(h, owner, 'Dora Dead', '1800', '1870');
    const first = z
      .object({ already: z.boolean(), owners: z.number() })
      .parse((await call(h, member, 'POST', `/api/people/${alive}/ask-show`, {})).body);
    assert.deepEqual(first, { already: false, owners: 1 });
    const notes = h.app.db.all<{ title: string; to_path: string }>(
      "SELECT title,to_path FROM notices WHERE user_id=? AND kind='request'",
      owner.id,
    );
    assert.ok(notes.some((n) => n.title.includes('Mo Member asked to see Lena Living') && n.to_path === `/app/people/${alive}`));
    const again = z.object({ already: z.boolean() }).parse((await call(h, member, 'POST', `/api/people/${alive}/ask-show`, {})).body);
    assert.equal(again.already, true);
    assert.equal(
      h.app.db.all("SELECT 1 FROM notices WHERE user_id=? AND title LIKE '%Lena Living%'", owner.id).length,
      1,
      'one notice, not two',
    );
    assert.equal((await call(h, member, 'POST', `/api/people/${dead}/ask-show`, {})).status, 409, 'nothing to ask: already visible');
    assert.equal((await call(h, owner, 'POST', `/api/people/${alive}/ask-show`, {})).status, 409, 'the Owner is not hidden from');
    assert.equal(h.app.db.all("SELECT 1 FROM audit WHERE action='person.ask_show' AND target=?", alive).length, 1, 'the ask is audited');
    const other = await person(h, newSpace(h, 'individual'), 'Operator');
    assert.equal((await call(h, other, 'POST', `/api/people/${alive}/ask-show`, {})).status, 404, 'not across spaces');
  });

  it('list export: a spreadsheet of what was ticked, with the Owner-only rules, quoted cells, an audit line', async () => {
    const f1 = z.object({ file: z.object({ id: z.string() }) }).parse((await upload(h, owner, 1, '=HYPERLINK.png', PNG)).body).file.id;
    const f2 = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, owner, 1, 'Wedding, 1926.png', PNG, { 'x-living': 'yes' })).body).file.id;
    const r = Exp.parse(
      (await call(h, owner, 'POST', '/api/records/export-list', { ids: [f1, f2, f1, '00000000-0000-4000-8000-000000000000'] })).body,
    );
    assert.equal(r.count, 2, 'a repeated id counts once');
    assert.equal(r.leftOut, 1, 'an id that is not here is left out and counted');
    assert.ok(r.text.startsWith('﻿"Name"') || r.text.startsWith('﻿Name,Kind'), r.text.slice(0, 20));
    assert.ok(r.text.includes("'=HYPERLINK.png"), 'a cell that starts with = is defused');
    assert.ok(r.text.includes('"Wedding, 1926.png"'), 'a comma is quoted');
    assert.ok(/records-\d{4}-\d{2}-\d{2}\.csv/.test(r.filename));
    assert.equal(h.app.db.all("SELECT 1 FROM audit WHERE action='export.list'").length, 1);
    // A member must ask the Owner first (export needs approval); a viewer has no export at all.
    assert.equal((await call(h, member, 'POST', '/api/records/export-list', { ids: [f1] })).status, 202, 'a member asks the Owner first');
    assert.equal((await call(h, viewer, 'POST', '/api/records/export-list', { ids: [f1] })).status, 403);
    assert.equal(
      (await call(h, owner, 'POST', '/api/records/export-list', { ids: ['00000000-0000-4000-8000-000000000000'] })).status,
      403,
      'nothing to take',
    );
    assert.equal((await call(h, owner, 'POST', '/api/records/export-list', { ids: [] })).status, 400);
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'POST', '/api/records/export-list', { ids: [f1] })).status, 403, 'another space cannot take it');
  });
});
