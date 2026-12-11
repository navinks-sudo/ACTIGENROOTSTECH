import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

const JPEG = Buffer.from(
  'ffd8' + 'ffe000104a46494600010100000100010000' + 'ffc00011080002000303011100021101031101' + 'ffda0008010100003f00112233' + 'ffd9',
  'hex',
);
const Made = z.object({ person: z.object({ id: z.string(), sex: z.string(), name: z.string() }) });
const Added = z.object({
  person: z.object({ id: z.string(), sex: z.string() }),
  links: z.array(z.object({ fromId: z.string(), toId: z.string(), kind: z.string() })),
});
const Cards = z.object({
  cards: z.array(z.object({ id: z.string(), place: z.string(), sources: z.number(), photos: z.number(), hints: z.number() })),
  home: z.string().nullable(),
});
const Tree = z.object({ people: z.array(z.object({ id: z.string(), sex: z.string() })), links: z.array(z.object({ kind: z.string() })) });

describe('the family tree viewer: sex, cards, home person, add a relative, PDF', () => {
  let h: Harness;
  let admin: Person;
  let operator: Person;
  let viewer: Person;
  const mk = async (name: string, born: string, died = '', sex?: string): Promise<string> =>
    Made.parse((await call(h, admin, 'POST', '/api/people', { name, born, died, deceased: !!died, ...(sex ? { sex } : {}) })).body).person
      .id;
  const rel = (p: Person, id: string, body: unknown): ReturnType<typeof call> => call(h, p, 'POST', `/api/people/${id}/relatives`, body);
  before(async () => {
    h = await start();
    const space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin', 'Ada Admin');
    operator = await person(h, space, 'Operator', 'Otto Operator');
    viewer = await person(h, space, 'Viewer', 'Vic Viewer');
  });
  after(() => h.close());

  it('keeps the recorded sex, and an edit that leaves it out does not change it', async () => {
    const id = await mk('Hugh Hughes', '1850', '1910', 'male');
    assert.equal((await call(h, admin, 'PATCH', `/api/people/${id}`, { notes: 'A farmer' })).status, 200);
    const got = z.object({ person: z.object({ sex: z.string() }) }).parse((await call(h, admin, 'GET', `/api/people/${id}`)).body);
    assert.equal(got.person.sex, 'male');
    assert.equal((await call(h, admin, 'POST', '/api/people', { name: 'X', sex: 'robot' })).status, 400);
    const ged = z.object({ text: z.string() }).parse((await call(h, admin, 'GET', '/api/tree/gedcom?living=1')).body).text;
    assert.ok(ged.includes('1 SEX M'), 'the tree file says the sex');
  });

  it('adds a father, mother, spouse, child and sibling in one step each, and refuses what cannot be', async () => {
    const kid = await mk('Kit Kearney', '1900', '1980');
    const dad = Added.parse(
      (await rel(admin, kid, { relation: 'father', person: { name: 'Dan Kearney', born: '1870', died: '1940' } })).body,
    );
    assert.equal(dad.person.sex, 'male', 'a new father is recorded as male unless said otherwise');
    assert.deepEqual(
      dad.links.map((l) => [l.fromId, l.toId, l.kind]),
      [[dad.person.id, kid, 'parent']],
    );
    const mum = Added.parse(
      (await rel(admin, kid, { relation: 'mother', person: { name: 'Meg Kearney', born: '1872', died: '1950' } })).body,
    );
    assert.equal(mum.person.sex, 'female');
    const sib = Added.parse(
      (await rel(operator, kid, { relation: 'sibling', person: { name: 'Sal Kearney', born: '1903', died: '1990' } })).body,
    );
    assert.equal(sib.links.length, 2, 'a sibling is the child of both parents');
    assert.ok(sib.links.every((l) => l.toId === sib.person.id && [dad.person.id, mum.person.id].includes(l.fromId)));
    const wife = Added.parse(
      (await rel(admin, kid, { relation: 'spouse', person: { name: 'Wren Walsh', born: '1902', died: '1985' } })).body,
    );
    assert.equal(wife.links[0]?.kind, 'partner');
    const child = Added.parse(
      (
        await rel(admin, kid, {
          relation: 'child',
          otherParentId: wife.person.id,
          person: { name: 'Cal Kearney', born: '1925', died: '2000' },
        })
      ).body,
    );
    assert.equal(child.links.length, 2, 'a child of the couple is linked to both');

    // An existing person, a loop, a duplicate, a sibling with no parent, and a viewer.
    assert.equal((await rel(admin, kid, { relation: 'child', existingId: dad.person.id })).status, 409, 'own ancestor');
    assert.equal((await rel(admin, kid, { relation: 'spouse', existingId: wife.person.id })).status, 409, 'already partners');
    assert.equal((await rel(admin, wife.person.id, { relation: 'spouse', existingId: kid })).status, 409, 'already partners either way');
    assert.equal((await rel(admin, kid, { relation: 'father', existingId: kid })).status, 400, 'not their own relative');
    const lone = await mk('Lone Lynch', '1800', '1860');
    assert.equal((await rel(admin, lone, { relation: 'sibling', person: { name: 'Lou Lynch' } })).status, 400, 'a sibling needs a parent');
    assert.equal((await rel(admin, lone, { relation: 'father' })).status, 400, 'someone must be chosen or named');
    assert.equal((await rel(admin, lone, { relation: 'spouse', existingId: kid, otherParentId: wife.person.id })).status, 400);
    const before = Tree.parse((await call(h, admin, 'GET', '/api/tree')).body).people.length;
    assert.equal((await rel(viewer, lone, { relation: 'father', person: { name: 'Vee' } })).status, 403, 'a viewer cannot add');
    assert.equal((await rel(admin, kid, { relation: 'child', existingId: dad.person.id })).status, 409);
    assert.equal(Tree.parse((await call(h, admin, 'GET', '/api/tree')).body).people.length, before, 'nothing half-saved after a refusal');
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await rel(other, kid, { relation: 'father', person: { name: 'Nope' } })).status, 404, 'not across spaces');
  });

  it('cards: counts only real rows, hints from waiting suggestions, nothing about a hidden person', async () => {
    const a = await mk('Rory Ryan', '1860', '1930', 'male');
    assert.equal((await call(h, admin, 'POST', `/api/people/${a}/events`, { year: 1860, title: 'Born', place: 'Cork' })).status, 200);
    assert.equal((await call(h, admin, 'POST', `/api/people/${a}/events`, { year: 1850, title: 'Moved', place: 'Kerry' })).status, 200);
    const job = await call(h, admin, 'POST', '/api/family/jobs', {
      from: 'typed',
      persons: [{ ref: 'r', name: 'Rory Ryan', born: '1860' }],
    });
    assert.equal(job.status, 200);
    const alive = await mk('Lena Living', '2001');
    const cards = Cards.parse((await call(h, admin, 'GET', '/api/tree/cards')).body);
    const card = cards.cards.find((c) => c.id === a);
    assert.equal(card?.place, 'Cork', 'the birth place wins over an earlier move');
    assert.equal(card?.sources, 0, 'no file, no source');
    assert.ok((card?.hints ?? 0) >= 1, 'the waiting suggestion names them');
    assert.equal(cards.home, null);

    const seen = Cards.parse((await call(h, viewer, 'GET', '/api/tree/cards')).body);
    assert.equal(seen.cards.find((c) => c.id === a)?.hints, card?.hints, 'a viewer who may open suggestions sees the same hint');
    const hiddenCard = seen.cards.find((c) => c.id === alive);
    assert.deepEqual([hiddenCard?.place, hiddenCard?.sources, hiddenCard?.hints], ['', 0, 0]);
    const asViewer = z.object({ person: z.object({ sex: z.string(), masked: z.boolean() }) });
    const p = asViewer.parse((await call(h, viewer, 'GET', `/api/people/${alive}`)).body).person;
    assert.deepEqual([p.masked, p.sex], [true, 'unknown']);
  });

  it('home person: per member, in this space only, and can be cleared', async () => {
    const a = await mk('Hana Home', '1900', '1970');
    assert.equal((await call(h, viewer, 'PUT', '/api/tree/home', { personId: a })).status, 200);
    assert.equal(Cards.parse((await call(h, viewer, 'GET', '/api/tree/cards')).body).home, a);
    assert.equal(Cards.parse((await call(h, admin, 'GET', '/api/tree/cards')).body).home, null, 'another member keeps their own');
    assert.equal((await call(h, viewer, 'PUT', '/api/tree/home', { personId: null })).status, 200);
    assert.equal(Cards.parse((await call(h, viewer, 'GET', '/api/tree/cards')).body).home, null);
    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'PUT', '/api/tree/home', { personId: a })).status, 404);
  });

  it('PDF: turns the drawn JPEG into a PDF for a role that may export, refuses anything else', async () => {
    const send = (p: Person, body: Buffer, type = 'image/jpeg'): Promise<Response> =>
      fetch(`${h.base}/api/tree/pdf?title=Walsh%20tree`, {
        method: 'POST',
        headers: { cookie: p.cookie, 'x-csrf-token': p.csrf, 'content-type': type },
        body: new Uint8Array(body),
      });
    const ok = await send(admin, JPEG);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('content-type'), 'application/pdf');
    assert.ok(
      Buffer.from(await ok.arrayBuffer())
        .subarray(0, 5)
        .toString() === '%PDF-',
    );
    assert.equal((await send(admin, Buffer.from('not a picture'))).status, 400);
    assert.equal((await send(admin, JPEG, 'image/png')).status, 415);
    assert.equal((await send(viewer, JPEG)).status, 403, 'a viewer may not export');
  });
});
