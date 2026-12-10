import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { Job } from '../../shared/contract/family.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const J = z.object({ job: Job });
const fileOf = async (h: Harness, p: Person, name = 'baptism_sample.png'): Promise<string> =>
  z.object({ file: z.object({ id: z.string() }) }).parse((await upload(h, p, 1, name, PNG)).body).file.id;
// The spec's fixture: a made-up baptism in Module 1's record shape.
const baptism = (fileId: string): unknown => ({
  from: 'record',
  record: {
    doc_type: 'baptism',
    language: 'en',
    full_text: 'Baptised 4 May 1881 Mary, daughter of John Devlin and Ann Devlin, Parish of St Brigid (sample).',
    fields: [
      { name: 'child', value: 'Mary', box: [120, 80, 260, 110] },
      { name: 'father', value: 'John Devlin', box: [300, 80, 460, 110] },
      { name: 'mother', value: 'Ann Devlin', box: [490, 80, 640, 110] },
      { name: 'date', value: '1881-05-04', as_written: '4 May 1881', box: [40, 80, 110, 110] },
      { name: 'place', value: 'Parish of St Brigid (sample)', box: [120, 120, 420, 150] },
    ],
    source: { file_id: fileId, file: 'baptism_sample.jpg', page: 1 },
  },
});
const count = (h: Harness, space: string, table: string): number =>
  h.app.db.one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE space_id=?`, space)?.n ?? 0;
const all = (j: z.infer<typeof Job>): unknown => ({
  persons: j.persons.map((p) => ({ ref: p.ref, action: 'new' })),
  links: j.links.map((l) => ({ ref: l.ref, accept: true })),
  events: j.events.map((e) => ({ ref: e.ref, accept: true })),
});

describe('family tree intake (Module 2)', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin');
  });
  after(() => h.close());

  it('a baptism gives a child, two parents, two parent links and an event, each with the box it came from; nothing is saved before confirming', async () => {
    const file = await fileOf(h, admin);
    const r = await call(h, admin, 'POST', '/api/family/jobs', baptism(file));
    assert.equal(r.status, 200);
    const { job } = J.parse(r.body);
    assert.equal(job.status, 'awaiting_confirm');
    assert.deepEqual(job.persons.map((p) => p.name).sort(), ['Ann Devlin', 'John Devlin', 'Mary']);
    assert.deepEqual(
      job.links.map((l) => [l.from, l.to, l.kind]),
      [
        ['father', 'child', 'parent'],
        ['mother', 'child', 'parent'],
      ],
    );
    assert.deepEqual(job.links[1]?.seen?.box, [490, 80, 640, 110]);
    assert.equal(job.events[0]?.year, 1881);
    assert.equal(job.engine.kind, 'rules');
    assert.equal(count(h, space, 'people'), 0, 'nothing enters the tree without confirmation');

    const done = J.parse((await call(h, admin, 'POST', `/api/family/jobs/${job.id}/confirm`, all(job))).body).job;
    assert.equal(done.status, 'done');
    assert.deepEqual([done.added?.people, done.added?.links, done.added?.events], [3, 2, 1]);
    const mary = h.app.db.one<{ id: string }>("SELECT id FROM people WHERE space_id=? AND name='Mary'", space)?.id ?? '';
    const d = z
      .object({
        parents: z.array(z.object({ name: z.string() })),
        linkSources: z.array(z.object({ file: z.object({ id: z.string() }).nullable() })),
      })
      .parse((await call(h, admin, 'GET', `/api/people/${mary}`)).body);
    assert.deepEqual(d.parents.map((p) => p.name).sort(), ['Ann Devlin', 'John Devlin']);
    assert.equal(d.linkSources.length, 2);
    assert.equal(d.linkSources[0]?.file?.id, file, 'each link names the record that shows it');
    assert.ok(count(h, space, 'evidence') >= 3, 'facts are kept with their source');
    // a second confirm is refused, and nothing is added twice
    assert.equal((await call(h, admin, 'POST', `/api/family/jobs/${job.id}/confirm`, all(job))).status, 409);
    assert.equal(count(h, space, 'people'), 3);
    // nothing merges by itself: the same record again suggests the people already there
    const again = J.parse((await call(h, admin, 'POST', '/api/family/jobs', baptism(file))).body).job;
    assert.ok(again.persons.find((p) => p.ref === 'father')?.matches.some((m) => m.name === 'John Devlin'));
    assert.equal(count(h, space, 'people'), 3);
  });

  it('the same person chosen again keeps both dates when they disagree, and all rejected leaves the tree unchanged', async () => {
    const had = z
      .object({ person: z.object({ id: z.string() }) })
      .parse((await call(h, admin, 'POST', '/api/people', { name: 'Peter Walsh', born: '1850', died: '1910' })).body).person.id;
    const typed = {
      from: 'typed',
      persons: [
        { ref: 'a', name: 'Peter Welsh', born: '1851' },
        { ref: 'b', name: 'Nora Walsh' },
      ],
      relationships: [{ from: 'a', to: 'b', kind: 'partner' }],
    };
    const { job } = J.parse((await call(h, admin, 'POST', '/api/family/jobs', typed)).body);
    const m = job.persons.find((p) => p.ref === 'a')?.matches[0];
    assert.equal(m?.personId, had, 'Welsh is suggested as the Walsh already there');
    assert.ok(m?.reasons.length);
    const before = count(h, space, 'people');
    const none = J.parse(
      (
        await call(h, admin, 'POST', `/api/family/jobs/${job.id}/confirm`, {
          persons: [
            { ref: 'a', action: 'reject' },
            { ref: 'b', action: 'reject' },
          ],
          links: [{ ref: 'l1', accept: false }],
          events: [],
        })
      ).body,
    ).job;
    assert.equal(none.status, 'done');
    assert.equal(count(h, space, 'people'), before);

    const rec = J.parse(
      (
        await call(h, admin, 'POST', '/api/family/jobs', {
          from: 'record',
          record: {
            doc_type: 'birth',
            fields: [
              { name: 'child', value: 'Peter Walsh' },
              { name: 'date', value: '1851' },
            ],
            source: { file_id: await fileOf(h, admin) },
          },
        })
      ).body,
    ).job;
    const done = J.parse(
      (
        await call(h, admin, 'POST', `/api/family/jobs/${rec.id}/confirm`, {
          persons: [{ ref: 'child', action: 'same', personId: had }],
          links: [],
          events: [],
        })
      ).body,
    ).job;
    assert.equal(done.added?.disagreements, 1);
    assert.equal(
      h.app.db.one<{ born: string }>('SELECT born FROM people WHERE id=?', had)?.born,
      '1850',
      'the date already there is not overwritten',
    );
    const facts = h.app.db.all<{ value: string }>(
      "SELECT value FROM evidence WHERE person_id=? AND field='Birth year' ORDER BY value",
      had,
    );
    assert.deepEqual(
      facts.map((f) => f.value),
      ['1850', '1851'],
      'both kept, so the evidence page shows the disagreement',
    );
  });

  it('spoken words: only what was stated, the speaker is asked for, "might" is kept as a suggestion, other relatives go to the unclear list', async () => {
    const segments = [
      { from_ms: 0, to_ms: 6200, speaker: 'S1', text: 'My mother was Ann Devlin. Her husband was John Devlin.' },
      { from_ms: 6200, to_ms: 9000, text: 'He might have been her brother. Maybe her father was Tom Devlin.' },
    ];
    const { job } = J.parse((await call(h, admin, 'POST', '/api/family/jobs', { from: 'speech', segments })).body);
    assert.equal(job.needsSpeaker, true);
    assert.deepEqual(
      job.persons.map((p) => p.name),
      ['', 'Ann Devlin', 'John Devlin', 'Tom Devlin'],
    );
    const ann = job.persons.find((p) => p.name === 'Ann Devlin')?.ref;
    assert.ok(job.links.some((l) => l.from === ann && l.to === 'me' && l.kind === 'parent' && !l.uncertain));
    assert.ok(job.links.some((l) => l.kind === 'partner' && l.from === ann));
    const tom = job.links.find((l) => l.from === job.persons.find((p) => p.name === 'Tom Devlin')?.ref);
    assert.equal(tom?.uncertain, true);
    assert.equal(tom?.seen?.fromMs, 6200);
    assert.equal(job.unclear.length, 1);
    assert.match(job.unclear[0] ?? '', /brother/);

    // the person fixes a misheard word before saving
    const fixed = J.parse(
      (
        await call(h, admin, 'POST', `/api/family/jobs/${job.id}/transcript`, {
          segments: [{ from_ms: 0, to_ms: 6200, text: 'My mother was Anne Devlin.' }],
        })
      ).body,
    ).job;
    assert.deepEqual(
      fixed.persons.map((p) => p.name),
      ['', 'Anne Devlin'],
    );

    const done = J.parse(
      (
        await call(h, admin, 'POST', `/api/family/jobs/${job.id}/confirm`, {
          persons: [
            { ref: 'me', action: 'new', name: 'Rose Kelly' },
            { ref: 'p1', action: 'new' },
          ],
          links: [{ ref: 'l1', accept: true }],
          events: [],
        })
      ).body,
    ).job;
    assert.deepEqual([done.added?.people, done.added?.links], [2, 1]);
    const src = h.app.db.one<{ from_ms: number; quote: string }>('SELECT from_ms,quote FROM link_sources WHERE job_id=?', job.id);
    assert.equal(src?.quote, 'My mother was Anne Devlin.', 'the link keeps the moment it was said');

    // an uncertain link that is accepted is saved as a suggestion, not as a fact
    const maybe = J.parse(
      (
        await call(h, admin, 'POST', '/api/family/jobs', {
          from: 'speech',
          segments: [{ from_ms: 0, to_ms: 2000, text: "Maybe her husband was Leo Brady. Nell Brady's husband was Sam Brady." }],
        })
      ).body,
    ).job;
    assert.equal(maybe.unclear.length, 1, 'her, with nobody named before, is not guessed');
    const sure = J.parse((await call(h, admin, 'POST', `/api/family/jobs/${maybe.id}/confirm`, all(maybe))).body).job;
    assert.equal(sure.added?.links, 1);
  });

  it('roles and spaces: a Viewer can look but not add, a Checker cannot use speech, another space sees nothing', async () => {
    const file = await fileOf(h, admin);
    const { job } = J.parse((await call(h, admin, 'POST', '/api/family/jobs', baptism(file))).body);
    const viewer = await person(h, space, 'Viewer');
    assert.equal((await call(h, viewer, 'GET', '/api/family/jobs')).status, 200);
    assert.equal((await call(h, viewer, 'POST', '/api/family/jobs', baptism(file))).status, 403);
    assert.equal((await call(h, viewer, 'POST', `/api/family/jobs/${job.id}/confirm`, all(job))).status, 403);
    assert.equal((await call(h, viewer, 'DELETE', `/api/family/jobs/${job.id}`)).status, 403);

    const ent = newSpace(h, 'enterprise');
    const checker = await person(h, ent, 'Checker');
    const speech = { from: 'speech', segments: [{ from_ms: 0, to_ms: 1, text: 'My mother was Ann Devlin.' }] };
    assert.equal((await call(h, checker, 'POST', '/api/family/jobs', speech)).status, 403);

    const other = await person(h, newSpace(h, 'individual'), 'Admin');
    assert.equal((await call(h, other, 'GET', `/api/family/jobs/${job.id}`)).status, 404);
    assert.equal((await call(h, other, 'POST', `/api/family/jobs/${job.id}/confirm`, all(job))).status, 404);
    assert.equal((await call(h, other, 'POST', '/api/family/jobs', baptism(file))).status, 404, "another space's file is not there");
    assert.equal(z.object({ jobs: z.array(z.unknown()) }).parse((await call(h, other, 'GET', '/api/family/jobs')).body).jobs.length, 0);

    assert.equal((await call(h, admin, 'DELETE', `/api/family/jobs/${job.id}`)).status, 200);
    assert.equal((await call(h, admin, 'GET', `/api/family/jobs/${job.id}`)).status, 404);
  });

  it('refuses input that is not in the expected shape', async () => {
    const bad = async (body: unknown): Promise<number> => (await call(h, admin, 'POST', '/api/family/jobs', body)).status;
    assert.equal(await bad({ from: 'record', record: { doc_type: 'baptism', fields: [] } }), 400, 'no source file');
    assert.equal(await bad({ from: 'typed', persons: [] }), 400);
    assert.equal(
      await bad({ from: 'typed', persons: [{ ref: 'a', name: 'A' }], relationships: [{ from: 'a', to: 'x', kind: 'parent' }] }),
      400,
    );
    assert.equal(
      await bad({
        from: 'typed',
        persons: [
          { ref: 'a', name: 'A' },
          { ref: 'a', name: 'B' },
        ],
      }),
      400,
    );
    assert.equal(await bad({ from: 'speech', segments: [] }), 400);
    assert.equal(await bad({ from: 'fax' }), 400);
    const { job } = J.parse(
      (await call(h, admin, 'POST', '/api/family/jobs', { from: 'typed', persons: [{ ref: 'a', name: 'Una Byrne' }] })).body,
    );
    const c = await call(h, admin, 'POST', `/api/family/jobs/${job.id}/confirm`, {
      persons: [{ ref: 'zz', action: 'new' }],
      links: [],
      events: [],
    });
    assert.equal(c.status, 400);
    assert.equal(
      (await call(h, admin, 'POST', `/api/family/jobs/${job.id}/transcript`, { segments: [{ from_ms: 0, to_ms: 1, text: 'x' }] })).status,
      409,
    );
  });

  it('family at a glance counts people, generations, places and years, and leaves out people hidden as living', async () => {
    const s = newSpace(h, 'individual');
    const a = await person(h, s, 'Admin');
    const v = await person(h, s, 'Viewer');
    const mk = async (name: string, born: string, died = ''): Promise<string> =>
      z.object({ person: z.object({ id: z.string() }) }).parse((await call(h, a, 'POST', '/api/people', { name, born, died })).body).person
        .id;
    const g1 = await mk('Old One', '1820', '1890');
    const g2 = await mk('Mid One', '1850', '1920');
    const kid = await mk('New One', '2001');
    await call(h, a, 'POST', '/api/links', { fromId: g1, toId: g2, kind: 'parent' });
    await call(h, a, 'POST', '/api/links', { fromId: g2, toId: kid, kind: 'parent' });
    await call(h, a, 'POST', `/api/people/${g2}/events`, { year: 1871, title: 'Married', place: 'Cork' });
    await call(h, a, 'POST', `/api/people/${kid}/events`, { year: 2020, title: 'Moved', place: 'Dublin' });
    const G = z.object({
      people: z.number(),
      hidden: z.number(),
      generations: z.number(),
      years: z.object({ from: z.number(), to: z.number() }).nullable(),
      places: z.array(z.object({ name: z.string() })),
    });
    const own = G.parse((await call(h, a, 'GET', '/api/family/glance')).body);
    assert.deepEqual([own.people, own.generations, own.years?.from, own.places.length], [3, 3, 1820, 2]);
    const seen = G.parse((await call(h, v, 'GET', '/api/family/glance')).body);
    assert.deepEqual([seen.people, seen.hidden, seen.generations, seen.places.map((p) => p.name)], [2, 1, 2, ['Cork']]);
    assert.equal(seen.years?.to, 1920, 'a hidden person gives away no years');
  });

  it('the duplicate finder compares names that sound alike (Walsh, Welsh, Walshe) and never merges by itself', async () => {
    const s = newSpace(h, 'individual');
    const a = await person(h, s, 'Admin');
    for (const name of ['Mary Walshe', 'Mary Welsh']) await call(h, a, 'POST', '/api/people', { name, born: '1880', died: '1950' });
    const pairs = z
      .object({ pairs: z.array(z.object({ why: z.string() })) })
      .parse((await call(h, a, 'GET', '/api/people-duplicates')).body).pairs;
    assert.equal(pairs.length, 1);
    assert.match(pairs[0]?.why ?? '', /sounds the same/);
    assert.equal(count(h, s, 'people'), 2);
  });
});
