import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { newId, now } from '../src/db.ts';
import { backfillSamples, seedSample } from '../src/seed/sample.ts';
import { newSpace, start, type Harness } from './harness.ts';

describe('sample backfill (sex from the seed, event titles without "(Sample)")', () => {
  let h: Harness;
  let mine: string;
  before(async () => {
    h = await start();
    await seedSample(h.app, resolve(import.meta.dirname, 'no-such-folder'), 'Sample-Pass-2026-xyz!', null);
    // An old seed: every sample person unknown, and titles still marked.
    h.app.db.run("UPDATE people SET sex='unknown' WHERE sample=1");
    h.app.db.run(
      "UPDATE events SET title=title || ' (Sample)' WHERE space_id IN (SELECT id FROM spaces WHERE sample=1) AND title='Sailed to Boston'",
    );
    // Someone's own space with a person of the same name: never touched.
    mine = newSpace(h, 'individual');
    const p = newId();
    h.app.db.run(
      "INSERT INTO people(id,space_id,name,born,died,deceased,minor,sex,sample,created) VALUES(?,?,'Thomas Walsh','1898','',0,0,'unknown',0,?)",
      p,
      mine,
      now(),
    );
    h.app.db.run(
      "INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,1921,'Sailed to Boston (Sample)','Boston')",
      newId(),
      mine,
      p,
    );
  });
  after(() => h.close());

  const sexOf = (space: string, name: string): string | undefined =>
    h.app.db.one<{ sex: string }>(
      `SELECT sex FROM people WHERE name=? AND space_id=${space === 'walsh' ? "(SELECT id FROM spaces WHERE name='Walsh family (Sample)')" : '?'}`,
      ...(space === 'walsh' ? [name] : [name, space]),
    )?.sex;

  it('fills sex by name in the sample spaces only, tidies the titles, and a second run changes nothing', () => {
    // A sex someone already recorded is kept.
    h.app.db.run("UPDATE people SET sex='male' WHERE name='Mary Walsh' AND sample=1");
    const first = backfillSamples(h.app);
    assert.ok(first.people > 20, String(first.people));
    assert.equal(first.events, 1);
    assert.equal(sexOf('walsh', 'Thomas Walsh'), 'male');
    assert.equal(sexOf('walsh', 'Bridget Doherty'), 'female');
    assert.equal(sexOf('walsh', 'Mil Walsh'), 'unknown', 'the seed leaves Mil unknown');
    assert.equal(sexOf('walsh', 'Mary Walsh'), 'male', 'kept as recorded');
    assert.equal(
      h.app.db.one<{ sex: string }>("SELECT sex FROM people WHERE name='Edith Marlow' AND sample=1")?.sex,
      'female',
      'the organisation sample too',
    );
    assert.ok(h.app.db.one("SELECT 1 AS x FROM events WHERE title='Sailed to Boston' AND space_id<>?", mine));
    assert.equal(sexOf(mine, 'Thomas Walsh'), 'unknown', 'not a sample space: untouched');
    assert.ok(h.app.db.one("SELECT 1 AS x FROM events WHERE space_id=? AND title='Sailed to Boston (Sample)'", mine));
    assert.deepEqual(backfillSamples(h.app), { people: 0, events: 0 });
    assert.equal(h.app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audit WHERE action='seed.backfill'")?.n, 1);
  });
});
