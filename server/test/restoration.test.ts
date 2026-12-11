// Module 3 restoration: the Restorer interface (stub, http, engine down), the two views per account type and role, copies made in the
// browser, review, another space, and the original never changing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { restoration, type CopyHeader } from '../../shared/contract/restoration.ts';
import { filePath } from '../src/files.ts';
import { tick } from '../src/pipeline.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const FileId = z.object({ file: z.object({ id: z.string() }) });
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const ORIGINAL = Buffer.concat([PNG, Buffer.from('original page bytes')]);
const CLEANED = Buffer.concat([PNG, Buffer.from('cleaned copy bytes')]);
const evaluation = (score: number) => ({ score, problems: [], measures: { skew_deg: 0 } });
const header = (o: Partial<CopyHeader> = {}): CopyHeader => ({
  profile: 'document',
  decision: 'enhanced',
  label: 'Cleaned',
  options: { colourise: false, strength: 'normal' },
  report: {
    before: evaluation(48),
    after: evaluation(78),
    attempts: 4,
    steps: [
      {
        seq: 1,
        op: 'deskew',
        params: { deg: 1.8 },
        engine: 'Own code in your browser',
        version: '1',
        ms: 40,
        confidence: null,
        kept: true,
        attempt: 0,
        score: null,
      },
    ],
    warnings: [],
    reason: '',
    engine: { kind: 'browser', model: 'Own code in your browser', version: '1' },
  },
  ...o,
});
async function saveCopy(h: Harness, p: Person, fileId: string, head: CopyHeader, bytes: Buffer | null = CLEANED) {
  const res = await fetch(`${h.base}/api/restoration/files/${fileId}/pages/1/copies`, {
    method: 'POST',
    headers: {
      cookie: p.cookie,
      'x-csrf-token': p.csrf,
      'content-type': 'application/octet-stream',
      'x-report': encodeURIComponent(JSON.stringify(head)),
    },
    body: bytes ? new Uint8Array(bytes) : undefined,
  });
  return { status: res.status, body: (await res.json()) as unknown };
}
const getImage = async (h: Harness, p: Person, url: string): Promise<{ status: number; bytes: Buffer }> => {
  const res = await fetch(h.base + url, { headers: { cookie: p.cookie } });
  return { status: res.status, bytes: Buffer.from(await res.arrayBuffer()) };
};
const views = async (h: Harness, p: Person, id: string, view: 'simple' | 'studio') =>
  call(h, p, 'GET', `/api/restoration/files/${id}?view=${view}`);

describe('Restoration with the pass-through stub: views, roles, copies, review', () => {
  let h: Harness;
  type Who = 'owner' | 'relative' | 'admin' | 'operator' | 'checker' | 'viewer' | 'archivist' | 'reader' | 'stranger';
  const ids = {} as Record<'fam' | 'ent' | 'arc', string>;
  const who = {} as Record<Who, Person>;
  const add = async (p: Person): Promise<string> =>
    FileId.parse((await upload(h, p, 1, 'register.png', ORIGINAL, { 'x-living': 'no', 'x-kind': 'paper' })).body).file.id;
  before(async () => {
    h = await start();
    const fam = newSpace(h, 'individual');
    const ent = newSpace(h, 'enterprise');
    const arc = newSpace(h, 'archives');
    const oth = newSpace(h, 'enterprise');
    who.owner = await person(h, fam, 'Admin', 'Family owner');
    who.relative = await person(h, fam, 'Viewer', 'Relative');
    who.admin = await person(h, ent, 'Admin', 'Helen');
    who.operator = await person(h, ent, 'Operator', 'Marcus');
    who.checker = await person(h, ent, 'Checker', 'Priya');
    who.viewer = await person(h, ent, 'Viewer', 'Tom');
    who.archivist = await person(h, arc, 'Admin', 'Archivist');
    who.reader = await person(h, arc, 'Viewer', 'Reader');
    who.stranger = await person(h, oth, 'Admin', 'Olga');
    ids.fam = await add(who.owner);
    ids.ent = await add(who.admin);
    ids.arc = await add(who.archivist);
  });
  after(() => h.close());

  it('the stub measures nothing and gives back the original, labelled Original; nothing is kept', async () => {
    const ev = await call(h, who.admin, 'POST', '/api/restoration/evaluate', { fileId: ids.ent, profile: 'document' });
    assert.equal(ev.status, 200, JSON.stringify(ev.body));
    const e = restoration.evaluate.out.parse(ev.body);
    assert.equal(e.score, null);
    assert.equal(e.engine.kind, 'stub');
    const run = await call(h, who.admin, 'POST', '/api/restoration/run', { fileId: ids.ent, profile: 'certificate' });
    const r = restoration.run.out.parse(run.body);
    assert.equal(r.result.decision, 'skipped');
    assert.equal(r.result.label, 'Original');
    assert.equal(r.result.ref.of, 'original');
    assert.match(r.result.report.reason, /Not connected/);
    assert.equal(r.kept, null);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM restorations')?.n, 0);
  });

  it('a family account and a Viewer get the simple view only; Studio roles of enterprise and archives get the Studio view', async () => {
    assert.equal((await views(h, who.owner, ids.fam, 'simple')).status, 200);
    const fam = await views(h, who.owner, ids.fam, 'studio');
    assert.equal(fam.status, 403);
    assert.equal(z.object({ code: z.string() }).parse(fam.body).code, 'forbidden');
    assert.equal((await views(h, who.viewer, ids.ent, 'studio')).status, 403, 'Viewer: never the Studio scores');
    assert.equal((await views(h, who.reader, ids.arc, 'studio')).status, 403, 'archive reader: simple only');
    for (const [p, id] of [
      [who.admin, ids.ent],
      [who.operator, ids.ent],
      [who.checker, ids.ent],
      [who.archivist, ids.arc],
    ] as const)
      assert.equal((await views(h, p, id ?? '', 'studio')).status, 200);
  });

  it('a browser copy is kept beside the original; the original never changes; the simple view shows only picture and label', async () => {
    const before = sha(
      readFileSync(
        filePath(
          h.app,
          h.app.db.one<{ space_id: string }>('SELECT space_id FROM files WHERE id=?', ids.ent)?.space_id ?? '',
          ids.ent ?? '',
        ),
      ),
    );
    const s = await saveCopy(h, who.operator, ids.ent ?? '', header());
    assert.equal(s.status, 200, JSON.stringify(s.body));
    const res = restoration.saveCopy.out.parse(s.body).result;
    assert.equal(res.review, 'pending');
    assert.equal(res.label, 'Cleaned');
    const simple = restoration.results.out.parse((await views(h, who.viewer, ids.ent ?? '', 'simple')).body);
    assert.equal(simple.shown?.label, 'Cleaned');
    assert.deepEqual(simple.history, [], 'no scores, steps or model names in the simple view');
    assert.ok(!JSON.stringify(simple).includes('laplacian'));
    const img = await getImage(h, who.viewer, simple.shown?.image ?? '');
    assert.equal(img.status, 200);
    assert.deepEqual(img.bytes, CLEANED);
    const spaceId = h.app.db.one<{ space_id: string }>('SELECT space_id FROM files WHERE id=?', ids.ent)?.space_id ?? '';
    assert.equal(sha(readFileSync(filePath(h.app, spaceId, ids.ent ?? ''))), before);
    assert.equal(before, sha(ORIGINAL));
    const studio = restoration.results.out.parse((await views(h, who.admin, ids.ent ?? '', 'studio')).body);
    assert.equal(studio.history[0]?.report.before.score, 48);
    assert.equal(studio.history[0]?.report.steps[0]?.op, 'deskew');
  });

  it('a browser copy can never claim AI, a different engine, or a label that does not match', async () => {
    const id = ids.ent ?? '';
    assert.equal((await saveCopy(h, who.admin, id, header({ label: 'Restored with AI' }))).status, 400);
    assert.equal((await saveCopy(h, who.admin, id, header({ label: 'Original' }))).status, 400);
    const http = header();
    http.report.engine = { kind: 'http', model: 'x', version: '1' };
    assert.equal((await saveCopy(h, who.admin, id, http)).status, 400);
    assert.equal((await saveCopy(h, who.admin, id, header(), null)).status, 400, 'enhanced needs its picture');
    assert.equal((await saveCopy(h, who.admin, id, header(), Buffer.from('not a picture at all'))).status, 415);
    assert.equal(
      (await saveCopy(h, who.admin, id, header({ decision: 'skipped', label: 'Original' }))).status,
      400,
      'skipped keeps no picture',
    );
  });

  it('roles: a Checker and a Viewer cannot run; a Checker accepts or rejects; a reject shows the original again and keeps the history', async () => {
    const id = ids.ent ?? '';
    assert.equal((await saveCopy(h, who.checker, id, header())).status, 403);
    assert.equal((await saveCopy(h, who.viewer, id, header())).status, 403);
    assert.equal((await call(h, who.checker, 'POST', '/api/restoration/run', { fileId: id, profile: 'document' })).status, 403);
    const latest = restoration.results.out.parse((await views(h, who.admin, id, 'studio')).body).history[0];
    assert.ok(latest);
    assert.equal((await call(h, who.viewer, 'POST', `/api/restoration/results/${latest.id}/review`, { decision: 'reject' })).status, 403);
    const rej = await call(h, who.checker, 'POST', `/api/restoration/results/${latest.id}/review`, {
      decision: 'reject',
      note: 'Too dark',
    });
    assert.equal(rej.status, 200, JSON.stringify(rej.body));
    assert.equal(restoration.review.out.parse(rej.body).result.reviewedBy, 'Priya');
    const simple = restoration.results.out.parse((await views(h, who.viewer, id, 'simple')).body);
    assert.equal(simple.shown, null, 'the original is the shown copy again');
    assert.equal(
      (await getImage(h, who.viewer, `/api/restoration/results/${latest.id}/image`)).status,
      404,
      'a rejected copy is Studio only',
    );
    assert.equal((await getImage(h, who.admin, `/api/restoration/results/${latest.id}/image`)).status, 200);
    const studio = restoration.results.out.parse((await views(h, who.admin, id, 'studio')).body);
    assert.equal(studio.history[0]?.review, 'rejected');
    // a re-run is a new result; the earlier one stays in the history
    assert.equal((await saveCopy(h, who.operator, id, header({ options: { colourise: false, strength: 'strong' } }))).status, 200);
    const again = restoration.results.out.parse((await views(h, who.admin, id, 'studio')).body);
    assert.equal(again.history.length, 2);
    assert.equal(again.shown?.label, 'Cleaned');
  });

  it('a family owner cleans a picture; there is no Studio review, and the relative sees the cleaned copy', async () => {
    const s = await saveCopy(h, who.owner, ids.fam ?? '', header());
    assert.equal(restoration.saveCopy.out.parse(s.body).result.review, null);
    const seen = restoration.results.out.parse((await views(h, who.relative, ids.fam ?? '', 'simple')).body);
    assert.equal(seen.shown?.label, 'Cleaned');
    assert.equal(
      (await call(h, who.owner, 'POST', `/api/restoration/results/${seen.shown?.id}/review`, { decision: 'reject' })).status,
      403,
    );
  });

  it('another space cannot see, open, review or add to these results', async () => {
    const id = ids.ent ?? '';
    const rid = restoration.results.out.parse((await views(h, who.admin, id, 'studio')).body).history[0]?.id ?? '';
    assert.equal((await views(h, who.stranger, id, 'simple')).status, 404);
    assert.equal((await getImage(h, who.stranger, `/api/restoration/results/${rid}/image`)).status, 404);
    assert.equal((await call(h, who.stranger, 'POST', `/api/restoration/results/${rid}/review`, { decision: 'accept' })).status, 404);
    assert.equal((await saveCopy(h, who.stranger, id, header())).status, 404);
    assert.equal((await call(h, who.stranger, 'POST', '/api/restoration/run', { fileId: id, profile: 'document' })).status, 404);
  });

  it('the page run with the stub uses the original and says so', async () => {
    const r = await call(h, who.admin, 'POST', '/api/studio/runs', { fileIds: [ids.ent] });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    while ((await tick(h.app)) > 0);
    const row = h.app.db.one<{ not_cleaned: number; reason: string; measured: string }>(
      'SELECT not_cleaned, reason, measured FROM doc_pages WHERE file_id=? ORDER BY rowid DESC LIMIT 1',
      ids.ent,
    );
    assert.equal(row?.not_cleaned, 1);
    assert.equal(row?.measured, 'not_measured');
  });
});

/** A stand-in for the Module 3 service on this computer. */
function fakeService(mode: { run: 'enhanced' | 'no-asset' | 'kept' }): Promise<{ server: Server; url: string; seen: IncomingMessage[] }> {
  const seen: IncomingMessage[] = [];
  const server = createServer((req, res) => {
    seen.push(req);
    const send = (data: unknown): void => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, data, meta: { request_id: 'x', api_version: '1' } }));
    };
    req.resume();
    req.on('end', () => {
      if (req.url === '/v1/restoration/evaluate') return send({ score: 55, problems: ['skew'], measures: { skew_deg: 1.8 } });
      if (req.url === '/v1/restoration/run')
        return send(
          mode.run === 'kept'
            ? {
                decision: 'kept_original',
                label: 'Original',
                report: { before: 55, after: 52, attempts: 3, steps: [], reason: 'Result scores worse.' },
              }
            : {
                file_id: 'f',
                image_asset_id: mode.run === 'enhanced' ? 'a_new' : null,
                decision: 'enhanced',
                label: 'Cleaned',
                report: { before: 55, after: 78, attempts: 3, steps: ['orient 90', 'deskew -1.8', 'flatten_light 0.6'] },
              },
        );
      if (req.url === '/v1/restoration/assets/a_new') {
        res.writeHead(200, { 'content-type': 'image/png' });
        return res.end(CLEANED);
      }
      res.writeHead(404);
      res.end();
    });
  });
  return new Promise((ok) =>
    server.listen(0, '127.0.0.1', () => {
      const a = server.address();
      ok({ server, url: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`, seen });
    }),
  );
}

describe('Restoration over HTTP: the service, a broken answer, and the engine down', () => {
  it('the page run evaluates and restores through the service, and keeps the copy beside the original', async () => {
    const svc = await fakeService({ run: 'enhanced' });
    const h = await start({ ACTIGEN_RESTORER: 'http', ACTIGEN_RESTORER_URL: svc.url });
    try {
      const space = newSpace(h);
      const admin = await person(h, space, 'Admin');
      const id = FileId.parse((await upload(h, admin, 1, 'page.png', ORIGINAL, { 'x-living': 'no', 'x-kind': 'paper' })).body).file.id;
      assert.equal((await call(h, admin, 'POST', '/api/studio/runs', { fileIds: [id] })).status, 200);
      while ((await tick(h.app)) > 0);
      const row = h.app.db.one<{ not_cleaned: number; reason: string; measured: string }>(
        'SELECT not_cleaned, reason, measured FROM doc_pages WHERE file_id=? ORDER BY rowid DESC LIMIT 1',
        id,
      );
      assert.equal(row?.measured, 'engine');
      assert.equal(row?.not_cleaned, 0, row?.reason);
      assert.ok(
        svc.seen.every((r) => r.headers['x-org-id'] === space),
        'the organisation goes in X-Org-Id',
      );
      const studio = restoration.results.out.parse((await views(h, admin, id, 'studio')).body);
      assert.equal(studio.history[0]?.source, 'pipeline');
      assert.deepEqual(
        studio.history[0]?.report.steps.map((s) => s.op),
        ['orient', 'deskew', 'flatten_light'],
      );
      assert.deepEqual((await getImage(h, admin, studio.shown?.image ?? '')).bytes, CLEANED);
      assert.equal(sha(readFileSync(filePath(h.app, space, id))), sha(ORIGINAL), 'the original is untouched');
    } finally {
      await h.close();
      svc.server.close();
    }
  });

  it('"enhanced" with no picture is not believed; "kept_original" keeps the original with its reason', async () => {
    for (const mode of ['no-asset', 'kept'] as const) {
      const svc = await fakeService({ run: mode });
      const h = await start({ ACTIGEN_RESTORER: 'http', ACTIGEN_RESTORER_URL: svc.url });
      try {
        const space = newSpace(h);
        const admin = await person(h, space, 'Admin');
        const id = FileId.parse((await upload(h, admin, 1, 'page.png', ORIGINAL, { 'x-living': 'no' })).body).file.id;
        const r = restoration.run.out.parse((await call(h, admin, 'POST', '/api/restoration/run', { fileId: id, profile: 'photo' })).body);
        assert.equal(r.result.decision, 'kept_original', mode);
        assert.equal(r.result.label, 'Original');
        if (mode === 'no-asset') {
          assert.match(r.result.report.reason, /sent no picture/);
          assert.equal(r.kept, null, 'nothing stored as done');
        } else assert.equal(r.kept?.report.reason, 'Result scores worse.');
        assert.equal(restoration.results.out.parse((await views(h, admin, id, 'simple')).body).shown, null);
      } finally {
        await h.close();
        svc.server.close();
      }
    }
  });

  it('engine down: the run keeps the original and flags the page; nothing stops', async () => {
    const svc = await fakeService({ run: 'enhanced' });
    const url = svc.url;
    await new Promise((ok) => svc.server.close(ok));
    const h = await start({ ACTIGEN_RESTORER: 'http', ACTIGEN_RESTORER_URL: url });
    try {
      const space = newSpace(h);
      const admin = await person(h, space, 'Admin');
      const id = FileId.parse((await upload(h, admin, 1, 'page.png', ORIGINAL, { 'x-living': 'no' })).body).file.id;
      const r = restoration.run.out.parse((await call(h, admin, 'POST', '/api/restoration/run', { fileId: id, profile: 'document' })).body);
      assert.equal(r.result.decision, 'kept_original');
      assert.match(r.result.report.reason, /could not be reached/);
      assert.equal((await call(h, admin, 'POST', '/api/restoration/evaluate', { fileId: id, profile: 'document' })).status, 503);
      assert.equal((await call(h, admin, 'POST', '/api/studio/runs', { fileIds: [id] })).status, 200);
      while ((await tick(h.app)) > 0);
      const row = h.app.db.one<{ not_cleaned: number; reason: string; state: string }>(
        'SELECT not_cleaned, reason, state FROM doc_pages WHERE file_id=? ORDER BY rowid DESC LIMIT 1',
        id,
      );
      assert.equal(row?.not_cleaned, 1);
      assert.notEqual(row?.state, 'failed');
      assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM restorations')?.n, 0);
      assert.equal(sha(readFileSync(filePath(h.app, space, id))), sha(ORIGINAL));
    } finally {
      await h.close();
    }
  });
});
