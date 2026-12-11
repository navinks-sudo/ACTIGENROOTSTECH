import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { z } from 'zod';
import { audit } from './audit.ts';
import { actorOf, decideFeature, decidePlatform, isAction, refuse, type Verdict } from './authz.ts';
import type { App } from './context.ts';
import { newId, now } from './db.ts';
import { HttpError, clientIp, nonce, securityHeaders, sendJson } from './http.ts';
import { token } from './crypto.ts';
import type { Ctx, PubCtx, RouteDef, Routes } from './router.ts';
import { readSession, sessionToken } from './session.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};
const API = '/api/';

async function serveStatic(app: App, req: IncomingMessage, res: ServerResponse, pathname: string): Promise<void> {
  const base = resolve(app.cfg.webDir);
  let rel: string;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, 'Bad address.', 'bad_address');
  }
  // The reviewers' kit page (/dev/kit) and its code do not exist in production.
  if (app.cfg.env === 'production' && (rel === '/dev' || rel.startsWith('/dev/') || rel.startsWith('/assets/devkit-')))
    throw new HttpError(404, 'Not found.', 'not_found');
  const file = resolve(join(base, rel));
  if (file !== base && !file.startsWith(base + sep)) throw new HttpError(404, 'Not found.', 'not_found');
  const st = await stat(file).catch(() => null);
  if (st?.isFile()) {
    const hashed = file.startsWith(join(base, 'assets') + sep) || file.startsWith(join(base, 'fonts') + sep);
    const headers = {
      ...securityHeaders(null, app.cfg),
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    // One byte range, so a video can start and be scrubbed (Safari will not play one without it).
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2]) && req.method !== 'HEAD') {
      const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) {
        res.writeHead(416, { ...headers, 'Content-Range': `bytes */${st.size}` });
        return void res.end();
      }
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': String(end - start + 1) });
      pipeline(createReadStream(file, { start, end }), res, () => {});
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Length': String(st.size) });
    if (req.method === 'HEAD') return void res.end();
    pipeline(createReadStream(file), res, () => {});
    return;
  }
  if (extname(rel)) throw new HttpError(404, 'Not found.', 'not_found');
  // A page address of the app: send the shell. Every response gets its own nonce.
  const html = await readFile(join(base, 'index.html'), 'utf8').catch(() => null);
  if (html === null) throw new HttpError(404, 'The web app has not been built yet.', 'not_built');
  const n = nonce();
  const body = html.replace(/<(script|link|style)\b/g, `<$1 nonce="${n}"`);
  res.writeHead(200, { ...securityHeaders(n, app.cfg), 'Content-Type': TYPES['.html'] ?? 'text/html', 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** A person's first try at something that needs approval: ask once, remind on repeats, or use an approved request once. */
function approvalGate(c: Ctx, v: Verdict, action: string): { proceed: true } | { proceed: false; body: unknown } {
  const { app } = c;
  const no = v.featureNo ?? 0;
  const t = app.clock();
  const ok = app.db.one<{ id: string }>(
    "SELECT id FROM requests WHERE kind='action' AND requester=? AND space_id=? AND feature_no=? AND action=? AND status='approved' AND (expires IS NULL OR expires>?) ORDER BY created LIMIT 1",
    c.user.id,
    c.spaceId,
    no,
    action,
    t,
  );
  if (ok) {
    app.db.run("UPDATE requests SET status='used' WHERE id=?", ok.id);
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'approval.used',
      target: `feature ${no} ${action}`,
      rid: c.rid,
    });
    return { proceed: true };
  }
  let pending = app.db.one<{ id: string }>(
    "SELECT id FROM requests WHERE kind='action' AND requester=? AND space_id=? AND feature_no=? AND action=? AND status='pending'",
    c.user.id,
    c.spaceId,
    no,
    action,
  );
  if (!pending) {
    const id = newId();
    app.db.run(
      "INSERT INTO requests(id,space_id,kind,requester,feature_no,action,status,expires,created) VALUES(?,?,'action',?,?,?,'pending',?,?)",
      id,
      c.spaceId,
      c.user.id,
      no,
      action,
      t + 7 * 86_400_000,
      now(),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'approval.asked',
      target: `feature ${no} ${action}`,
      rid: c.rid,
    });
    pending = { id };
  }
  return { proceed: false, body: { approval: { id: pending.id, status: 'pending', approver: v.approver, feature: no, action } } };
}

async function runRoute(app: App, route: RouteDef, base: PubCtx): Promise<{ status: number; body: unknown }> {
  const g = route.guard;
  if ('public' in g) return { status: 200, body: await route.exec(base) };
  const raw = sessionToken(app, base.req);
  const found = readSession(app, raw, route.passive);
  if (!found || !raw) throw new HttpError(401, 'Please sign in.', 'signed_out');
  const { session, user } = found;
  if (base.req.method !== 'GET' && !require_csrf(base.req, session.csrf))
    throw new HttpError(403, 'Request refused. Reload the page and try again.', 'csrf');
  const actor = actorOf(app, user, typeof base.req.headers['x-space-id'] === 'string' ? base.req.headers['x-space-id'] : undefined);
  const c: Ctx = { ...base, user, session, token: raw, actor, spaceId: actor.spaceId ?? '', verdict: null, limited: null };
  if ('stage' in g) return { status: 200, body: await route.exec(c) };
  if (session.stage !== 'full') throw new HttpError(401, 'Finish signing in first.', 'mfa_required');
  if (user.must_change) throw new HttpError(403, 'Choose your own password first.', 'must_change');
  if ('self' in g) return { status: 200, body: await route.exec(c) };
  const action = g.action;
  if (!isAction(action)) throw new HttpError(500, 'Something went wrong on our side.', 'server');
  if (actor.kind === 'support' && !actor.spaceId)
    throw new HttpError(403, 'Platform staff need an open pass from the space administrator.', 'break_glass_required', {
      approver: 'Admin',
      can_request: false,
    });
  if (actor.kind === 'support' && !c.spaceId) throw new HttpError(403, 'No space chosen.', 'break_glass_required');
  let v: Verdict;
  if ('feature' in g) {
    const no = g.feature === 'n' ? Number(c.params.n) : g.feature;
    if (!Number.isInteger(no)) throw new HttpError(404, 'Not found.', 'not_found');
    if (!app.db.one('SELECT 1 AS x FROM features WHERE no=?', no)) throw new HttpError(404, 'Not found.', 'not_found');
    v = decideFeature(app, actor, no, action);
  } else v = decidePlatform(app, actor, g.platform, action);
  c.verdict = v;
  if (actor.kind === 'support')
    audit(app.db, {
      space: c.spaceId,
      actor: user.id,
      role: actor.baseRole,
      action: 'support.access',
      target: `${base.req.method ?? 'GET'} ${base.req.url?.split('?')[0] ?? ''}`,
      rid: c.rid,
    });
  if (v.outcome === 'deny') {
    if (action !== 'view')
      audit(app.db, {
        space: c.spaceId,
        actor: user.id,
        role: actor.baseRole,
        action: 'denied',
        target: v.key,
        detail: { level: v.level },
        rid: c.rid,
      });
    refuse(app, actor, v);
  }
  if (v.outcome === 'request') {
    const r = approvalGate(c, v, v.featureNo === null ? `${v.key}:${action}` : action);
    if (!r.proceed) return { status: 202, body: r.body };
  }
  if (v.outcome === 'limited') c.limited = v.detail || 'Part of this is allowed for your role.';
  return { status: 200, body: await route.exec(c) };
}
function require_csrf(req: IncomingMessage, expected: string): boolean {
  const given = req.headers['x-csrf-token'];
  return typeof given === 'string' && given.length === expected.length && given === expected;
}

export function createHandler(app: App, routes: Routes): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res) => {
    const rid = token(9);
    const t0 = performance.now();
    let status = 500;
    let routeName = '-';
    try {
      const url = URL.parse(req.url ?? '/', 'http://local');
      if (!url || url.host !== 'local') throw new HttpError(400, 'Bad address.', 'bad_address');
      const method = req.method ?? 'GET';
      if (url.pathname.startsWith('/dev-idp/')) {
        // The pretend sign-in provider exists only when the owner switches it on, on this computer (the settings refuse it anywhere else).
        if (!app.cfg.social.devIdp) throw new HttpError(404, 'Not found.', 'not_found');
        routeName = 'dev-idp';
        status = 200;
        return await (await import('./social/devIdp.ts')).devIdp(app, req, res, url);
      }
      if (!url.pathname.startsWith(API)) {
        routeName = 'static';
        if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Not allowed.', 'method');
        status = 200;
        return await serveStatic(app, req, res, url.pathname);
      }
      const ip = clientIp(req, app.cfg);
      if (!app.limiter.hit(`api:${ip}`, app.cfg.apiPerMinute, 60_000))
        throw new HttpError(429, 'Too many requests. Wait a minute.', 'rate_limited', {
          retry_after: app.limiter.retryAfter(`api:${ip}`, 60_000),
        });
      const m = routes.match(method === 'HEAD' ? 'GET' : method, url.pathname);
      // A post from another site is refused, except to the one address that is meant to receive it (Apple's sign-in answer).
      if (method !== 'GET' && method !== 'HEAD' && !(m && m !== 'method' && m.route.crossSite)) {
        const site = req.headers['sec-fetch-site'];
        if (typeof site === 'string' && !['same-origin', 'none'].includes(site)) throw new HttpError(403, 'Request refused.', 'cross_site');
        const origin = req.headers.origin;
        if (typeof origin === 'string' && !sameOrigin(app.cfg, origin)) throw new HttpError(403, 'Request refused.', 'cross_site');
      }
      if (m === null) throw new HttpError(404, 'Not found.', 'not_found');
      if (m === 'method') throw new HttpError(405, 'Not allowed.', 'method');
      routeName = m.route.name;
      const base: PubCtx = { app, req, res, params: m.params, query: url.searchParams, ip, rid, headers: {} };
      const out = await runRoute(app, m.route, base);
      status = out.status;
      if (m.route.raw && res.headersSent) return;
      sendJson(res, app.cfg, out.status, out.body, base.headers);
    } catch (e) {
      const known = e instanceof HttpError;
      if (!known && !(e instanceof z.ZodError)) logError(app, rid, routeName, e);
      status = known ? e.status : e instanceof z.ZodError ? 400 : 500;
      if (res.headersSent) return void res.destroy();
      const extra: Record<string, string> = status === 413 ? { Connection: 'close' } : {};
      if (known && typeof e.extra.retry_after === 'number') extra['Retry-After'] = String(e.extra.retry_after);
      else if (!known) req.resume();
      sendJson(
        res,
        app.cfg,
        status,
        known
          ? { error: e.message, code: e.code, ...e.extra }
          : {
              error: e instanceof z.ZodError ? 'Please check what you entered.' : 'Something went wrong on our side.',
              code: known ? e.code : 'server',
            },
        extra,
      );
    } finally {
      if (app.cfg.env !== 'test')
        console.log(JSON.stringify({ t: now(), rid, route: routeName, status, ms: Math.round(performance.now() - t0) }));
    }
  };
}
function logError(app: App, rid: string, route: string, e: unknown): void {
  // The stack stays in this log. The person sees a plain sentence and the request id.
  if (app.cfg.env !== 'test') console.error(JSON.stringify({ t: now(), rid, route, error: e instanceof Error ? e.message : 'unknown' }));
}
export function makeServer(app: App, routes: Routes): Server {
  const server = createServer((req, res) => void createHandler(app, routes)(req, res));
  server.requestTimeout = 120_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5_000;
  return server;
}

/** The app's own address. On this computer (local mode) localhost and 127.0.0.1 on the same port are the same place, so either is accepted. */
export function sameOrigin(cfg: { origin: string; env: string }, origin: string): boolean {
  if (origin === cfg.origin) return true;
  if (cfg.env !== 'local') return false;
  const twin = (o: string): string => o.replace('://localhost:', '://127.0.0.1:');
  return twin(origin) === twin(cfg.origin);
}
