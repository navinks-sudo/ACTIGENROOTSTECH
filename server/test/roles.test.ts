// The generated role test: every cell of the matrix (161 features x 6 roles) is tried with all six actions over real HTTP.
// The expected answers are worked out from the data files only (matrix, level table, verbs), never from the server code.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { newId, now } from '../src/db.ts';
import { call, newSpace, person, SEED_DIR, start, type Harness, type Person } from './harness.ts';

const read = <S extends z.ZodType>(f: string, s: S): z.infer<S> => s.parse(JSON.parse(readFileSync(join(SEED_DIR, f), 'utf8')));
const matrix = read(
  'rbac_matrix.json',
  z.object({
    roles: z.array(z.string()),
    features: z.array(z.object({ n: z.number(), cells: z.record(z.string(), z.object({ level: z.string() })) })),
  }),
);
const verbs = read('role_verbs.json', z.record(z.string(), z.array(z.string())));
const table = read(
  'level_actions.json',
  z.object({ rows: z.array(z.object({ level: z.string(), action: z.string(), outcome: z.string() })) }),
);
const ACTIONS = ['view', 'run', 'correct', 'approve', 'export', 'admin'] as const;

function expected(role: string, level: string, action: string): 'allow' | 'limited' | 'request' | 'deny' {
  const o = table.rows.find((r) => r.level === level && r.action === action)?.outcome ?? 'deny';
  if ((o === 'allow' || o === 'limited') && ['approve', 'export', 'admin'].includes(action) && !verbs[role]?.includes(action))
    return 'deny';
  return z.enum(['allow', 'limited', 'request', 'deny']).parse(o);
}
const STATUS = { allow: 200, limited: 200, request: 202, deny: 403 } as const;

describe('generated role test: every cell of the matrix', () => {
  let h: Harness;
  let space: string;
  const people = new Map<string, Person>();
  const log: string[] = [];
  let checked = 0;
  before(async () => {
    h = await start();
    space = newSpace(h, 'enterprise');
    // the matrix itself is under test, so the family features (off for an organisation by default) are switched on
    h.app.db.run("INSERT INTO space_settings(space_id,key,value) VALUES(?,'features.family','on')", space);
    for (const role of matrix.roles) {
      const p = await person(h, role === 'Support' ? null : space, role);
      people.set(role, p);
    }
    h.app.db.run(
      'INSERT INTO support_grants(id,space_id,support_user,granted_by,reason,expires,created) VALUES(?,?,?,?,?,?,?)',
      newId(),
      space,
      people.get('Support')?.id ?? '',
      'test',
      'role test',
      Date.now() + 3600_000,
      now(),
    );
  });
  after(async () => {
    mkdirSync(join(import.meta.dirname, '..', '..', '..', 'evidence'), { recursive: true });
    writeFileSync(
      join(import.meta.dirname, '..', '..', '..', 'evidence', 'role-matrix-test.txt'),
      `Role matrix test, ${new Date().toISOString()}\nCells checked (feature x role): ${matrix.features.length * matrix.roles.length}\nAction checks over HTTP: ${checked}\nMismatches: ${log.length}\n${log.join('\n')}\n`,
    );
    await h.close();
  });

  it('allows exactly what each cell says and nothing more', async () => {
    const other = await person(h, space, 'Admin', 'Other Person');
    let cells = 0;
    for (const f of matrix.features) {
      for (const role of matrix.roles) {
        const level = f.cells[role]?.level ?? 'Hidden';
        const p = people.get(role);
        assert.ok(p, role);
        const headers: Record<string, string> = role === 'Support' ? { 'x-space-id': space } : {};
        cells++;
        for (const action of ACTIONS) {
          let reply;
          if (action === 'view') reply = await call(h, p, 'GET', `/api/features/${f.n}`, undefined, headers);
          else if (action === 'run') reply = await call(h, p, 'POST', `/api/features/${f.n}/jobs`, { fileIds: [] }, headers);
          else if (action === 'correct')
            reply = await call(h, p, 'POST', `/api/features/${f.n}/results`, { body: { text: 'typed' } }, headers);
          else if (action === 'approve') {
            const rid = newId();
            h.app.db.run(
              'INSERT INTO results(id,space_id,feature_no,page,body,source,state,created_by,created) VALUES(?,?,?,?,?,?,?,?,?)',
              rid,
              space,
              f.n,
              0,
              '{}',
              'person',
              'draft',
              other.id,
              now(),
            );
            reply = await call(h, p, 'POST', `/api/features/${f.n}/results/${rid}/decision`, { decision: 'accept' }, headers);
          } else if (action === 'export') reply = await call(h, p, 'GET', `/api/features/${f.n}/export`, undefined, headers);
          else reply = await call(h, p, 'PUT', `/api/features/${f.n}/settings`, { values: {} }, headers);
          const want = STATUS[expected(role, level, action)];
          checked++;
          if (reply.status !== want) log.push(`feature ${f.n} ${role} (${level}) ${action}: wanted ${want}, got ${reply.status}`);
        }
      }
    }
    assert.equal(cells, 966);
    assert.deepEqual(log, [], `${log.length} cells differ from the matrix`);
  });

  it('a refusal tells the screen who decides and whether to ask', async () => {
    const viewer = people.get('Viewer');
    const r = await call(h, viewer ?? null, 'POST', '/api/features/1/jobs', { fileIds: [] });
    assert.equal(r.status, 403);
    assert.match(JSON.stringify(r.body), /"needs":"capture\.run"/);
    assert.match(JSON.stringify(r.body), /"approver":"Admin"/);
    assert.match(JSON.stringify(r.body), /"can_request":true/);
  });

  it('platform staff without an open pass reach nothing', async () => {
    const support = people.get('Support');
    const visible = matrix.features
      .filter((f) => f.cells.Support?.level !== 'Hidden')
      .map((f) => f.n)
      .slice(0, 6);
    assert.ok(visible.length >= 4);
    for (const n of visible)
      assert.equal((await call(h, support ?? null, 'GET', `/api/features/${n}`, undefined, { 'x-space-id': space })).status, 200);
    h.app.db.run('UPDATE support_grants SET ended=?', Date.now());
    for (const n of visible)
      assert.equal((await call(h, support ?? null, 'GET', `/api/features/${n}`, undefined, { 'x-space-id': space })).status, 403);
  });

  it('a signed-out visitor and a bad session get 401, not data', async () => {
    assert.equal((await call(h, null, 'GET', '/api/features/1')).status, 401);
    const ghost: Person = { id: 'x', email: 'x', cookie: 'actigen=not-a-real-token', csrf: 'x' };
    assert.equal((await call(h, ghost, 'GET', '/api/features/1')).status, 401);
  });
});
