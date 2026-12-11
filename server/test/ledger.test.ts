// The coverage ledger and the guard on every route.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { buildRoutes } from '../src/create.ts';
import { call, start, type Harness } from './harness.ts';

const root = join(import.meta.dirname, '..', '..');
const PUBLIC = [
  'POST /api/auth/login',
  'GET /api/session/state',
  'POST /api/auth/forgot',
  'POST /api/auth/reset',
  'POST /api/auth/signup-local',
  'GET /api/auth/invite',
  'POST /api/auth/invite/accept',
  'POST /api/auth/guest',
  // what the sign-in page may offer (how mail goes out); no account data
  'GET /api/auth/options',
  // sign-up with e-mail confirmation: the same answer for known and unknown addresses; the link is the proof
  'POST /api/auth/signup',
  'POST /api/auth/signup/resend',
  'POST /api/auth/verify',
  // passkey sign-in: a one-use challenge, then the signed answer
  'POST /api/auth/passkey/options',
  'POST /api/auth/passkey',
  // a new e-mail address is confirmed by the link sent to it, in whichever browser it is opened
  'POST /api/account/email/confirm',
  // single sign-on: finding the organisation from the address, and the trip back from its service (tied to the browser by a cookie)
  'POST /api/auth/sso/start',
  'GET /api/auth/sso/callback',
  // the local mailbox: refused unless the server runs in local or test mode without SMTP
  'GET /api/dev/mail',
  // social sign-in: the trip to a provider and back, and the steps after it. Each one checks the cookie that ties it to the browser that started it
  'GET /api/auth/social/providers',
  'GET /api/auth/social/:provider/start',
  'GET /api/auth/social/:provider/callback',
  'POST /api/auth/social/apple/callback',
  'GET /api/auth/social/pending',
  'POST /api/auth/social/new',
  'POST /api/auth/social/link',
  'POST /api/auth/social/cancel',
  'GET /api/s/:token',
  'GET /api/s/:token/file',
  'GET /api/s/:token/sources/:n',
  // the sign-in boards and the sample pictures are drawn before anyone is signed in
  'GET /api/open/boards/:id',
  'GET /api/sample-assets/:name',
].sort();

describe('every route has a guard', () => {
  const routes = buildRoutes().list;
  it('only the listed routes are public, and every other route refuses a signed-out caller', async () => {
    const h = await start();
    try {
      const open = routes
        .filter((r) => 'public' in r.guard)
        .map((r) => r.name)
        .sort();
      assert.deepEqual(open, PUBLIC);
      for (const r of routes.filter((x) => !('public' in x.guard))) {
        const path = r.path.replace(/:[a-z]+/g, '3');
        const res = await call(h, null, r.method, path, r.method === 'GET' || r.method === 'DELETE' ? undefined : {});
        assert.equal(res.status, 401, `${r.name} answered ${res.status} to a signed-out caller`);
      }
      assert.ok(routes.length > 100, `${routes.length} routes`);
    } finally {
      await h.close();
    }
  });
  it('no two routes share a method and path', () => {
    const names = routes.map((r) => r.name);
    assert.equal(new Set(names).size, names.length);
  });
});

describe('the feature ledger matches the code', () => {
  let h: Harness;
  before(async () => {
    h = await start();
  });
  after(() => h.close());
  it('161 rows; every named endpoint is a real route; every named test file exists; the counts add up', () => {
    const names = new Set(buildRoutes().list.map((r) => r.name));
    const rows = h.app.db.all<{
      no: number;
      status: string;
      endpoints: string;
      tests: string;
      component: string;
      ai: number;
      status_note: string;
    }>('SELECT no,status,endpoints,tests,component,ai,status_note FROM features ORDER BY no');
    assert.equal(rows.length, 161);
    const count = { built: 0, built_except_ai: 0, not_built: 0 };
    for (const f of rows) {
      const eps = z.array(z.string()).parse(JSON.parse(f.endpoints));
      const tests = z.array(z.string()).parse(JSON.parse(f.tests));
      assert.ok(eps.length > 0, `feature ${f.no} names no endpoint`);
      for (const e of eps) assert.ok(names.has(e), `feature ${f.no}: ${e} is not a route`);
      for (const t of tests) assert.ok(existsSync(join(root, t)), `feature ${f.no}: ${t} does not exist`);
      assert.ok(f.status_note.length > 10, `feature ${f.no} has no note`);
      if (f.status === 'built') assert.equal(f.ai, 0, `feature ${f.no} is Built but needs the engine`);
      count[f.status as keyof typeof count]++;
    }
    assert.equal(count.built + count.built_except_ai + count.not_built, 161);
    console.log(`ledger: built ${count.built}, built except AI ${count.built_except_ai}, not built ${count.not_built}`);
  });
  it('every feature has its own route and a screen frame from the canvas', () => {
    const rows = h.app.db.all<{ route: string; s11: string; component: string }>('SELECT route,s11,component FROM features');
    assert.equal(new Set(rows.map((r) => r.route)).size, 161);
    assert.ok(rows.every((r) => r.s11.startsWith('S11-') && r.route.startsWith('/')));
  });
});
