import { z } from 'zod';
import { admin, SCOPES } from '../../../shared/contract/admin.ts';
import { credits } from '../../../shared/contract/credits.ts';
import { Level } from '../../../shared/schema.ts';
import { audit, verifyChain } from '../audit.ts';
import { decidePlatform, featureLevel, refuse, type Actor } from '../authz.ts';
import type { Ctx } from '../router.ts';
import type { App } from '../context.ts';
import { balanceOf, spentThisMonth, personalLimit } from '../credits.ts';
import { sha256, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import { limitFor } from '../limits.ts';
import { hideList } from '../privacy.ts';
import type { Routes } from '../router.ts';
import { roleLabel } from './admin.ts';

const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString());
/** Used where one address serves two kinds of person: check the platform key by hand and give the same refusal the guard would. */
function need(c: Ctx, key: string, action: 'view' | 'run' | 'admin'): void {
  const v = decidePlatform(c.app, c.actor, key, action);
  if (v.outcome === 'deny' || v.outcome === 'request') refuse(c.app, c.actor, v);
}
interface ReqRow {
  id: string;
  kind: 'action' | 'access';
  requester: string;
  feature_no: number;
  action: string;
  wants: string;
  days: number;
  reason: string;
  status: string;
  decided_by: string | null;
  created: string;
  rname: string;
  rrole: string;
  fname: string | null;
}
const toReq = (r: ReqRow, me: string): z.infer<typeof admin.requests.out>['requests'][number] => ({
  id: r.id,
  kind: r.kind,
  requester: r.rname,
  requesterRole: r.rrole,
  feature: r.feature_no,
  featureName: r.fname ?? (r.action.includes(':') ? (r.action.split(':')[0] ?? '') : ''),
  action: r.action,
  wants: r.wants,
  days: r.days,
  reason: r.reason,
  status: r.status,
  decidedBy: r.decided_by,
  created: r.created,
  mine: r.requester === me,
});
const REQ_SQL =
  'SELECT q.id,q.kind,q.requester,q.feature_no,q.action,q.wants,q.days,q.reason,q.status,q.decided_by,q.created,u.name AS rname,u.role AS rrole,f.name AS fname FROM requests q JOIN users u ON u.id=q.requester LEFT JOIN features f ON f.no=q.feature_no';

export function governanceRoutes(r: Routes): void {
  r.add(admin.workflows, { guard: { platform: 'approvals.configure', action: 'view' } }, async (c) => {
    const { app } = c;
    const rules = app.db.all<{ key: string; label: string; approver: string }>('SELECT key,label,approver FROM classes ORDER BY label');
    const mine = new Map(
      app.db
        .all<{ class_key: string; action: string; approver: string }>(
          'SELECT class_key,action,approver FROM approval_rules WHERE space_id=?',
          c.spaceId,
        )
        .map((x) => [`${x.class_key}:${x.action}`, x.approver]),
    );
    const out: { classKey: string; classLabel: string; action: string; approver: string; custom: boolean }[] = [];
    for (const k of rules)
      for (const action of ['run', 'correct', 'approve', 'export'] as const) {
        const own = mine.get(`${k.key}:${action}`);
        out.push({ classKey: k.key, classLabel: k.label, action, approver: own ?? k.approver, custom: own !== undefined });
      }
    return { rules: out, approvers: ['Admin', 'Checker'] };
  });
  r.add(admin.setWorkflow, { guard: { platform: 'approvals.configure', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    if (!app.db.one('SELECT 1 AS x FROM classes WHERE key=?', i.classKey)) throw new HttpError(404, 'Not found.', 'not_found');
    if (i.approver === null)
      app.db.run('DELETE FROM approval_rules WHERE space_id=? AND class_key=? AND action=?', c.spaceId, i.classKey, i.action);
    else {
      if (!['Admin', 'Checker'].includes(i.approver)) throw new HttpError(400, 'Only an Admin or a Checker can approve.', 'bad_role');
      app.db.run(
        'INSERT INTO approval_rules(space_id,class_key,action,approver) VALUES(?,?,?,?) ON CONFLICT(space_id,class_key,action) DO UPDATE SET approver=excluded.approver',
        c.spaceId,
        i.classKey,
        i.action,
        i.approver,
      );
    }
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'workflow.changed',
      target: `${i.classKey}.${i.action}`,
      detail: { approver: i.approver },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(admin.queue, { guard: { feature: 153, action: 'view' } }, async (c) => {
    const { app } = c;
    const items: z.infer<typeof admin.queue.out>['items'] = [];
    for (const x of app.db.all<{
      id: string;
      feature_no: number;
      file_id: string | null;
      page: number;
      created_by: string;
      created: string;
      name: string;
      fname: string | null;
      cid: string | null;
      who: string;
    }>(
      "SELECT r.id,r.feature_no,r.file_id,r.page,r.created_by,r.created,f.name,fl.name AS fname,fl.collection_id AS cid,u.name AS who FROM results r JOIN features f ON f.no=r.feature_no JOIN users u ON u.id=r.created_by LEFT JOIN files fl ON fl.id=r.file_id WHERE r.space_id=? AND r.state='draft' ORDER BY r.created LIMIT 200",
      c.spaceId,
    ))
      items.push({
        kind: 'result',
        id: x.id,
        featureNo: x.feature_no,
        title: x.fname ? `${x.name}: ${x.fname}` : x.name,
        by: x.who,
        at: x.created,
        fileId: x.file_id,
        collection: x.cid,
        page: x.page,
        mine: x.created_by === c.user.id,
      });
    for (const x of app.db.all<{ file_id: string; page: number; by: string; at: string; fname: string; who: string }>(
      "SELECT t.file_id,t.page,t.by,t.at,f.name AS fname,u.name AS who FROM transcripts t JOIN files f ON f.id=t.file_id JOIN users u ON u.id=t.by WHERE t.space_id=? AND t.state='draft' AND f.status='active' ORDER BY t.at LIMIT 200",
      c.spaceId,
    ))
      items.push({
        kind: 'page',
        id: `${x.file_id}#${x.page}`,
        featureNo: 37,
        title: `${x.fname}, page ${x.page}`,
        by: x.who,
        at: x.at,
        fileId: x.file_id,
        collection: null,
        page: x.page,
        mine: x.by === c.user.id,
      });
    // pages a run left for a person with nothing typed yet (no reading engine): they wait here too
    for (const x of app.db.all<{ file_id: string; page: number; created_by: string; updated: number; fname: string; who: string }>(
      "SELECT d.file_id,d.page,d.created_by,d.updated,f.name AS fname,u.name AS who FROM doc_pages d JOIN files f ON f.id=d.file_id JOIN users u ON u.id=d.created_by WHERE d.space_id=? AND d.state='needs_review' AND f.status='active' AND NOT EXISTS(SELECT 1 FROM transcripts t WHERE t.file_id=d.file_id AND t.page=d.page AND t.state='draft') AND d.rowid=(SELECT x.rowid FROM doc_pages x WHERE x.file_id=d.file_id AND x.page=d.page ORDER BY x.rowid DESC LIMIT 1) ORDER BY d.updated LIMIT 200",
      c.spaceId,
    ))
      items.push({
        kind: 'page',
        id: `${x.file_id}#${x.page}`,
        featureNo: 37,
        title: `${x.fname}, page ${x.page}: nothing read yet`,
        by: x.who,
        at: new Date(x.updated).toISOString(),
        fileId: x.file_id,
        collection: null,
        page: x.page,
        mine: x.created_by === c.user.id,
      });
    if (c.limited === null)
      for (const x of app.db.all<ReqRow>(`${REQ_SQL} WHERE q.space_id=? AND q.status='pending' ORDER BY q.created LIMIT 200`, c.spaceId))
        items.push({
          kind: 'request',
          id: x.id,
          featureNo: x.feature_no,
          title: x.fname ?? x.action,
          by: x.rname,
          at: x.created,
          fileId: null,
          collection: null,
          page: 0,
          mine: x.requester === c.user.id,
        });
    return { items };
  });

  r.add(admin.requests, { guard: { self: true } }, async (c, i) => {
    const { app } = c;
    if (i.scope === 'inbox') need(c, 'requests.decide', 'view');
    const rows =
      i.scope === 'inbox'
        ? app.db.all<ReqRow>(
            `${REQ_SQL} WHERE q.space_id=? ORDER BY CASE q.status WHEN 'pending' THEN 0 ELSE 1 END, q.created DESC LIMIT 200`,
            c.spaceId,
          )
        : app.db.all<ReqRow>(`${REQ_SQL} WHERE q.space_id=? AND q.requester=? ORDER BY q.created DESC LIMIT 200`, c.spaceId, c.user.id);
    return { requests: rows.map((x) => toReq(x, c.user.id)) };
  });
  r.add(admin.ask, { guard: { platform: 'requests.create', action: 'run' } }, async (c, i) => {
    const { app } = c;
    const f = app.db.one<{ class_key: string }>('SELECT class_key FROM features WHERE no=?', i.feature);
    if (!f) throw new HttpError(404, 'Not found.', 'not_found');
    if (app.db.one('SELECT locked FROM classes WHERE key=? AND locked=1', f.class_key))
      throw new HttpError(403, 'This kind of record is always private. It cannot be asked for.', 'locked');
    if (
      app.db.one(
        "SELECT 1 AS x FROM requests WHERE requester=? AND feature_no=? AND kind='access' AND status='pending'",
        c.user.id,
        i.feature,
      )
    )
      throw new HttpError(409, 'You already asked. The Admin has not answered yet.', 'duplicate');
    const id = newId();
    app.db.run(
      "INSERT INTO requests(id,space_id,kind,requester,feature_no,action,wants,days,reason,status,expires,created) VALUES(?,?,'access',?,?,'view',?,?,?,'pending',?,?)",
      id,
      c.spaceId,
      c.user.id,
      i.feature,
      i.wants,
      i.days,
      i.reason,
      app.clock() + limitFor(app, c.spaceId, 'request.default_days', 7) * 86_400_000,
      now(),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'request.asked',
      target: `feature ${i.feature}`,
      rid: c.rid,
    });
    const row = app.db.one<ReqRow>(`${REQ_SQL} WHERE q.id=?`, id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { request: toReq(row, c.user.id) };
  });
  r.add(admin.cancelRequest, { guard: { self: true } }, async (c) => {
    const n = c.app.db.run(
      "UPDATE requests SET status='cancelled' WHERE id=? AND requester=? AND space_id=? AND status='pending'",
      c.params.id ?? '',
      c.user.id,
      c.spaceId,
    );
    if (n === 0) throw new HttpError(404, 'Not found.', 'not_found');
    return { ok: true as const };
  });
  r.add(admin.decideRequest, { guard: { platform: 'requests.decide', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    const q = app.db.one<ReqRow>(`${REQ_SQL} WHERE q.id=? AND q.space_id=?`, c.params.id ?? '', c.spaceId);
    if (!q) throw new HttpError(404, 'Not found.', 'not_found');
    if (q.status !== 'pending') throw new HttpError(409, 'That request was already answered.', 'already');
    if (q.requester === c.user.id) throw new HttpError(403, 'Someone else has to answer your own request.', 'self_approval');
    const status = i.decision === 'approve' ? 'approved' : 'declined';
    const days = i.days ?? (q.days || 7);
    app.db.tx(() => {
      app.db.run(
        'UPDATE requests SET status=?, decided_by=?, decided_at=?, expires=? WHERE id=?',
        status,
        c.user.id,
        now(),
        app.clock() + days * 86_400_000,
        q.id,
      );
      if (status === 'approved' && q.kind === 'access')
        app.db.run(
          'INSERT INTO grants(id,space_id,user_id,feature_no,level,expires,request_id) VALUES(?,?,?,?,?,?,?)',
          newId(),
          c.spaceId,
          q.requester,
          q.feature_no,
          Level.catch('View only').parse(q.wants),
          app.clock() + days * 86_400_000,
          q.id,
        );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: `request.${status}`,
        target: q.requester,
        detail: { feature: q.feature_no, days },
        rid: c.rid,
      });
    });
    const row = app.db.one<ReqRow>(`${REQ_SQL} WHERE q.id=?`, q.id);
    return { request: toReq(row ?? { ...q, status }, c.user.id) };
  });

  r.add(admin.audit, { guard: { platform: 'audit.read', action: 'view' } }, async (c, i) => {
    const { app } = c;
    const where = ['a.space_id=?'];
    const p: (string | number)[] = [c.spaceId];
    const limited = c.limited !== null || c.actor.baseRole !== 'Admin';
    if (limited) {
      where.push('a.actor=?');
      p.push(c.user.id);
    }
    if (i.action) {
      where.push("a.action LIKE ? ESCAPE '\\'");
      p.push(`${i.action.replace(/[%_\\]/g, '\\$&')}%`);
    }
    if (i.actor) {
      where.push("(u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')");
      const q = `%${i.actor.replace(/[%_\\]/g, '\\$&')}%`;
      p.push(q, q);
    }
    const from = `FROM audit a LEFT JOIN users u ON u.id=a.actor WHERE ${where.join(' AND ')}`;
    const rows = app.db.all<{
      seq: number;
      at: string;
      name: string | null;
      role: string | null;
      action: string;
      target: string;
      detail: string;
      request_id: string;
    }>(
      `SELECT a.seq,a.at,u.name,a.role,a.action,a.target,a.detail,a.request_id ${from} ORDER BY a.seq DESC LIMIT ? OFFSET ?`,
      ...p,
      i.limit,
      i.offset,
    );
    return {
      rows: rows.map((x) => ({
        seq: x.seq,
        at: x.at,
        actor: x.name ?? 'System',
        role: x.role ?? '',
        action: x.action,
        target: x.target,
        detail: x.detail,
        rid: x.request_id,
      })),
      total: app.db.one<{ n: number }>(`SELECT COUNT(*) AS n ${from}`, ...p)?.n ?? 0,
      limitedToYou: limited,
    };
  });
  r.add(admin.auditVerify, { guard: { platform: 'audit.read', action: 'admin' } }, async (c) => {
    const broken = verifyChain(c.app.db, c.spaceId);
    return {
      intact: broken === null,
      brokenAt: broken,
      lines: c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM audit WHERE space_id=?', c.spaceId)?.n ?? 0,
    };
  });

  r.add(admin.sessions, { guard: { platform: 'sessions.manage', action: 'view' } }, async (c) => {
    const all = c.actor.baseRole === 'Admin';
    const rows = c.app.db.all<{ id: string; name: string; device: string; ip: string; created: number; seen: number }>(
      `SELECT s.id,u.name,s.device,s.ip,s.created,s.seen FROM sessions s JOIN users u ON u.id=s.user_id WHERE ${all ? 'u.space_id=?' : 's.user_id=?'} ORDER BY s.seen DESC LIMIT 200`,
      all ? c.spaceId : c.user.id,
    );
    return {
      sessions: rows.map((s) => ({
        id: s.id,
        user: s.name,
        device: s.device,
        ip: s.ip,
        created: iso(s.created) ?? '',
        seen: iso(s.seen) ?? '',
        current: s.id === c.session.id,
      })),
      all,
    };
  });
  r.add(admin.endSession, { guard: { platform: 'sessions.manage', action: 'run' } }, async (c) => {
    const row = c.app.db.one<{ user_id: string; space_id: string | null }>(
      'SELECT s.user_id,u.space_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?',
      c.params.id ?? '',
    );
    const allowed = row && (row.user_id === c.user.id || (c.actor.baseRole === 'Admin' && row.space_id === c.spaceId));
    if (!row || !allowed) throw new HttpError(404, 'Not found.', 'not_found');
    c.app.db.run('DELETE FROM sessions WHERE id=?', c.params.id ?? '');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'session.ended',
      target: row.user_id,
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(admin.keys, { guard: { platform: 'apikeys.manage', action: 'view' } }, async (c) => ({
    keys: c.app.db
      .all<{ id: string; name: string; prefix: string; scopes: string; created: string; last_used: string | null; revoked: number | null }>(
        'SELECT id,name,prefix,scopes,created,last_used,revoked FROM api_keys WHERE space_id=? ORDER BY created DESC',
        c.spaceId,
      )
      .map((k) => ({
        id: k.id,
        name: k.name,
        prefix: k.prefix,
        scopes: z.array(z.string()).catch([]).parse(JSON.parse(k.scopes)),
        created: k.created,
        lastUsed: k.last_used,
        revoked: !!k.revoked,
      })),
    scopes: [...SCOPES],
  }));
  r.add(admin.addKey, { guard: { platform: 'apikeys.manage', action: 'admin' } }, async (c, i) => {
    const secret = `agk_${token(30)}`;
    const id = newId();
    const t = now();
    c.app.db.run(
      'INSERT INTO api_keys(id,space_id,name,prefix,key_hash,scopes,created_by,created) VALUES(?,?,?,?,?,?,?,?)',
      id,
      c.spaceId,
      i.name,
      secret.slice(0, 8),
      sha256(secret),
      JSON.stringify(i.scopes),
      c.user.id,
      t,
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'apikey.created',
      target: i.name,
      detail: { scopes: i.scopes },
      rid: c.rid,
    });
    return { key: { id, name: i.name, prefix: secret.slice(0, 8), scopes: i.scopes, created: t, lastUsed: null, revoked: false }, secret };
  });
  r.add(admin.revokeKey, { guard: { platform: 'apikeys.manage', action: 'admin' } }, async (c) => {
    if (
      c.app.db.run(
        'UPDATE api_keys SET revoked=? WHERE id=? AND space_id=? AND revoked IS NULL',
        c.app.clock(),
        c.params.id ?? '',
        c.spaceId,
      ) === 0
    )
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'apikey.revoked',
      target: c.params.id ?? '',
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(admin.exportGate, { guard: { platform: 'export.gate', action: 'view' } }, async (c) => ({
    mode:
      c.app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='export.gate'", c.spaceId)?.value ===
      'admin_only'
        ? ('admin_only' as const)
        : ('roles' as const),
    exportRoles: c.app.db.all<{ role: string }>("SELECT role FROM role_verbs WHERE verb='export'").map((x) => x.role),
  }));
  r.add(admin.setExportGate, { guard: { platform: 'export.gate', action: 'admin' } }, async (c, i) => {
    c.app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?, 'export.gate', ?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      c.spaceId,
      i.mode,
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'exportgate.changed',
      target: i.mode,
      rid: c.rid,
    });
    return { ok: true as const };
  });

  const grantOut = (
    app: App,
    g: { id: string; name: string; email: string; reason: string; expires: number; ended: number | null; created: string },
  ): z.infer<typeof admin.support.out>['grants'][number] => ({
    id: g.id,
    supportName: g.name,
    supportEmail: g.email,
    reason: g.reason,
    expires: iso(g.expires) ?? '',
    ended: iso(g.ended),
    active: g.ended === null && g.expires > app.clock(),
    created: g.created,
  });
  const GRANT_SQL =
    'SELECT g.id,u.name,u.email,g.reason,g.expires,g.ended,g.created FROM support_grants g JOIN users u ON u.id=g.support_user';
  r.add(admin.support, { guard: { platform: 'support.grant', action: 'view' } }, async (c) => ({
    grants: c.app.db
      .all<Parameters<typeof grantOut>[1]>(`${GRANT_SQL} WHERE g.space_id=? ORDER BY g.created DESC LIMIT 100`, c.spaceId)
      .map((g) => grantOut(c.app, g)),
    staff: c.app.db.all<{ id: string; name: string; email: string }>(
      "SELECT u.id,u.name,u.email FROM users u JOIN roles r ON r.key=u.role WHERE r.kind='support' AND u.status='active' ORDER BY u.name",
    ),
    defaultHours: limitFor(c.app, null, 'support_grant.default_hours', 1),
    maxHours: limitFor(c.app, null, 'support_grant.max_hours', 24),
  }));
  r.add(admin.grantSupport, { guard: { platform: 'support.grant', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    const staff = app.db.one<{ id: string }>(
      "SELECT u.id FROM users u JOIN roles r ON r.key=u.role WHERE u.id=? AND r.kind='support' AND u.status='active'",
      i.staffId,
    );
    if (!staff) throw new HttpError(404, 'Not found.', 'not_found');
    const max = limitFor(app, null, 'support_grant.max_hours', 24);
    const hours = Math.min(i.hours ?? limitFor(app, null, 'support_grant.default_hours', 1), max);
    const id = newId();
    app.db.tx(() => {
      app.db.run(
        'INSERT INTO support_grants(id,space_id,support_user,granted_by,reason,expires,created) VALUES(?,?,?,?,?,?,?)',
        id,
        c.spaceId,
        i.staffId,
        c.user.id,
        i.reason,
        app.clock() + hours * 3600_000,
        now(),
      );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'support.granted',
        target: i.staffId,
        detail: { hours, reason: i.reason },
        rid: c.rid,
      });
    });
    const g = app.db.one<Parameters<typeof grantOut>[1]>(`${GRANT_SQL} WHERE g.id=?`, id);
    if (!g) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return { grant: grantOut(app, g) };
  });
  r.add(admin.endSupport, { guard: { platform: 'support.grant', action: 'admin' } }, async (c) => {
    if (
      c.app.db.run(
        'UPDATE support_grants SET ended=? WHERE id=? AND space_id=? AND ended IS NULL',
        c.app.clock(),
        c.params.id ?? '',
        c.spaceId,
      ) === 0
    )
      throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'support.ended',
      target: c.params.id ?? '',
      rid: c.rid,
    });
    return { ok: true as const };
  });
  r.add(admin.supportSpaces, { guard: { stage: true } }, async (c) => {
    if (c.actor.kind !== 'support') return { spaces: [] };
    return {
      spaces: c.app.db
        .all<{ id: string; name: string; expires: number; reason: string }>(
          'SELECT s.id,s.name,g.expires,g.reason FROM support_grants g JOIN spaces s ON s.id=g.space_id WHERE g.support_user=? AND g.ended IS NULL AND g.expires>? ORDER BY g.expires',
          c.user.id,
          c.app.clock(),
        )
        .map((x) => ({ id: x.id, name: x.name, until: iso(x.expires) ?? '', reason: x.reason })),
    };
  });

  r.add(admin.privacy, { guard: { platform: 'privacy.rules', action: 'view' } }, async (c) => ({
    livingYears: limitFor(c.app, c.spaceId, 'privacy.living_years', 100),
    minorAge: limitFor(c.app, c.spaceId, 'privacy.minor_age', 18),
    hideFrom: hideList(c.app, c.spaceId),
    roles: c.app.db
      .all<{ key: string }>('SELECT key FROM roles ORDER BY rank')
      .map((x) => x.key)
      .filter((k) => k !== 'Admin'),
    facePermissionAdminOnly: true as const,
  }));
  r.add(admin.setPrivacy, { guard: { platform: 'privacy.rules', action: 'admin' } }, async (c, i) => {
    if (i.hideFrom.includes('Admin')) throw new HttpError(400, 'The Admin always sees everything in the space.', 'bad_role');
    c.app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?, 'privacy.hide_living_from', ?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      c.spaceId,
      JSON.stringify(i.hideFrom),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'privacy.changed',
      target: 'hide living',
      detail: { from: i.hideFrom },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(admin.whoCanLook, { guard: { platform: 'spaces.share', action: 'view' } }, async (c) => {
    const { app } = c;
    const features = app.db.all<{ no: number; area: string }>('SELECT no,area FROM features');
    const hide = hideList(app, c.spaceId);
    const people = app.db
      .all<{ id: string; name: string; role: string }>(
        "SELECT id,name,role FROM users WHERE space_id=? AND status='active' ORDER BY name",
        c.spaceId,
      )
      .map((u) => {
        const base = u.role.startsWith('custom:')
          ? (app.db.one<{ base: string }>('SELECT base FROM custom_roles WHERE id=?', u.role.slice(7))?.base ?? 'Viewer')
          : u.role;
        const fake: Actor = {
          user: { ...c.user, id: u.id, role: u.role },
          kind: 'customer',
          baseRole: base,
          customId: u.role.startsWith('custom:') ? u.role.slice(7) : null,
          spaceId: c.spaceId,
        };
        const counts = new Map<string, number>();
        for (const f of features) if (featureLevel(app, fake, f.no).level !== 'Hidden') counts.set(f.area, (counts.get(f.area) ?? 0) + 1);
        const cols = app.db.all<{ name: string }>(
          "SELECT c.name FROM collections c WHERE c.space_id=? AND (NOT EXISTS(SELECT 1 FROM collection_access x WHERE x.collection_id=c.id) OR EXISTS(SELECT 1 FROM collection_access y WHERE y.collection_id=c.id AND y.user_id=? AND y.level<>'Hidden') OR ?='Admin') ORDER BY c.name",
          c.spaceId,
          u.id,
          base,
        );
        return {
          id: u.id,
          name: u.name,
          roleLabel: roleLabel(app, c.spaceId, u.role),
          areas: [...counts].map(([area, count]) => ({ area, count })).sort((a, b) => a.area.localeCompare(b.area)),
          collections: cols.map((x) => x.name),
          seesLiving: !hide.includes(base),
        };
      });
    return { people };
  });

  // Credits by role (S10-17)
  r.add(credits.summary, { guard: { platform: 'billing.manage', action: 'view' } }, async (c) => {
    const { app } = c;
    const b = balanceOf(app.db, c.spaceId);
    const roles = app.db.all<{ key: string }>("SELECT key FROM roles WHERE kind='customer' ORDER BY rank");
    const limits = [
      ...roles.map((x) => ({
        subject: x.key,
        label: roleLabel(app, c.spaceId, x.key),
        kind: 'role' as const,
        monthly:
          app.db.one<{ monthly: number }>('SELECT monthly FROM credit_limits WHERE space_id=? AND subject=?', c.spaceId, x.key)?.monthly ??
          0,
        spent: app.db
          .all<{ id: string }>('SELECT id FROM users WHERE space_id=? AND role=?', c.spaceId, x.key)
          .reduce((n, u) => n + spentThisMonth(app.db, c.spaceId, u.id), 0),
      })),
      ...app.db
        .all<{ id: string; name: string; monthly: number }>(
          'SELECT u.id,u.name,l.monthly FROM credit_limits l JOIN users u ON u.id=l.subject WHERE l.space_id=?',
          c.spaceId,
        )
        .map((x) => ({
          subject: x.id,
          label: x.name,
          kind: 'person' as const,
          monthly: x.monthly,
          spent: spentThisMonth(app.db, c.spaceId, x.id),
        })),
    ];
    return {
      balance: b.balance,
      reserved: b.reserved,
      available: b.available,
      prices: z
        .array(z.object({ kind: z.string(), credits: z.number().int(), per: z.string(), label: z.string() }))
        .parse(app.db.all('SELECT kind,credits,per,label FROM credit_prices ORDER BY credits')),
      spentThisMonth: spentThisMonth(app.db, c.spaceId, c.user.id),
      myLimit: personalLimit(app.db, c.spaceId, c.user.id, c.actor.baseRole),
      limits,
      ledger: app.db
        .all<{ id: number; at: string; kind: 'grant' | 'hold' | 'settle' | 'release'; credits: number; name: string | null; ref: string }>(
          'SELECT l.id,l.at,l.kind,l.credits,u.name,l.ref FROM ledger l LEFT JOIN users u ON u.id=l.user_id WHERE l.space_id=? ORDER BY l.id DESC LIMIT 50',
          c.spaceId,
        )
        .map((x) => ({ id: x.id, at: x.at, kind: x.kind, credits: x.credits, who: x.name ?? 'The space', ref: x.ref.slice(0, 8) })),
      canChange: decidePlatform(app, c.actor, 'billing.manage', 'admin').outcome === 'allow',
    };
  });
  r.add(credits.setLimit, { guard: { platform: 'billing.manage', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    const isRole = !!app.db.one("SELECT 1 AS x FROM roles WHERE key=? AND kind='customer'", i.subject);
    if (!isRole && !app.db.one('SELECT 1 AS x FROM users WHERE id=? AND space_id=?', i.subject, c.spaceId))
      throw new HttpError(404, 'Not found.', 'not_found');
    app.db.run(
      'INSERT INTO credit_limits(space_id,subject,monthly) VALUES(?,?,?) ON CONFLICT(space_id,subject) DO UPDATE SET monthly=excluded.monthly',
      c.spaceId,
      i.subject,
      i.monthly,
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'credits.limit',
      target: i.subject,
      detail: { monthly: i.monthly },
      rid: c.rid,
    });
    return { ok: true as const };
  });
}
