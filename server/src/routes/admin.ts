import { z } from 'zod';
import { Account, admin } from '../../../shared/contract/admin.ts';
import { Level } from '../../../shared/schema.ts';
import { audit } from '../audit.ts';
import { featureLevel, platformLevel, type Actor } from '../authz.ts';
import { createUser } from '../accounts.ts';
import type { App } from '../context.ts';
import { hashPassword, sha256, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import { limitFor } from '../limits.ts';
import { navFor } from '../nav.ts';
import { temporaryPassword } from '../passwords.ts';
import type { Routes } from '../router.ts';
import { endUserSessions } from '../session.ts';
import { letter, notify } from '../mail.ts';

export const RANK: Record<Level, number> = { Hidden: 0, 'Request approval': 1, 'View only': 2, Limited: 3, Full: 4 };
const lvl = (v: string): Level => {
  const r = Level.safeParse(v);
  return r.success ? r.data : 'Hidden';
};

export function roleLabel(app: App, spaceId: string | null, role: string): string {
  if (role.startsWith('custom:'))
    return app.db.one<{ name: string }>('SELECT name FROM custom_roles WHERE id=?', role.slice(7))?.name ?? 'Custom role';
  const type = spaceId ? app.db.one<{ account_type: string }>('SELECT account_type FROM spaces WHERE id=?', spaceId)?.account_type : null;
  const r = app.db.one<{ label_individual: string; label_studio: string }>(
    'SELECT label_individual,label_studio FROM roles WHERE key=?',
    role,
  );
  return (type === 'individual' ? r?.label_individual : r?.label_studio) ?? role;
}
/** The level a role has for a whole class of features in a space (the default, then the space's own change). */
export function classLevel(app: App, spaceId: string, role: string, classKey: string): { level: Level; changed: boolean; def: Level } {
  const def = lvl(
    app.db.one<{ level: string }>('SELECT level FROM class_defaults WHERE class_key=? AND role=?', classKey, role)?.level ?? 'Hidden',
  );
  const ov = app.db.one<{ level: string }>(
    'SELECT level FROM space_overrides WHERE space_id=? AND role=? AND class_key=?',
    spaceId,
    role,
    classKey,
  );
  return { level: ov ? lvl(ov.level) : def, changed: !!ov, def };
}
/** A role someone may be given in this space: one of the customer roles, or a custom role of the space. An Operator cannot hand out Admin. */
export function validRole(app: App, a: Actor, role: string): void {
  if (role.startsWith('custom:')) {
    if (!app.db.one('SELECT 1 AS x FROM custom_roles WHERE id=? AND space_id=?', role.slice(7), a.spaceId))
      throw new HttpError(404, 'That role is not here.', 'not_found');
    return;
  }
  const r = app.db.one<{ kind: string }>('SELECT kind FROM roles WHERE key=?', role);
  if (!r || r.kind !== 'customer') throw new HttpError(400, 'That role cannot be given here.', 'bad_role');
  if (role === 'Admin' && a.baseRole !== 'Admin') throw new HttpError(403, 'Only an Admin can make another Admin.', 'not_allowed');
}
const countUsers = (app: App, space: string, role: string): number =>
  app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM users WHERE space_id=? AND role=?', space, role)?.n ?? 0;
const admins = (app: App, space: string): number =>
  app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE space_id=? AND role='Admin' AND status='active'", space)?.n ?? 0;

const PRESETS = [
  { key: 'Admin', summary: 'Everything, including roles, people and settings.' },
  { key: 'Operator', summary: 'Adds, reads and corrects. Asks before big steps.' },
  { key: 'Checker', summary: 'Checks other people\u2019s work and approves it.' },
  { key: 'Viewer', summary: 'Looks, does not change.' },
];

export function adminRoutes(r: Routes): void {
  r.add(admin.roles, { guard: { platform: 'roles.manage', action: 'view' } }, async (c) => {
    const { app } = c;
    const sp = c.spaceId;
    const roles = app.db.all<{ key: string; rank: number }>("SELECT key,rank FROM roles WHERE kind='customer' ORDER BY rank");
    const classes = app.db.all<{ key: string; label: string; locked: number }>('SELECT key,label,locked FROM classes ORDER BY label');
    const custom = app.db.all<{ id: string; name: string; base: string; cells: string }>(
      'SELECT id,name,base,cells FROM custom_roles WHERE space_id=? ORDER BY name',
      sp,
    );
    return {
      roles: [
        ...roles.map((x) => ({
          key: x.key,
          label: roleLabel(app, sp, x.key),
          rank: x.rank,
          custom: false,
          base: x.key,
          users: countUsers(app, sp, x.key),
        })),
        ...custom.map((x) => ({
          key: `custom:${x.id}`,
          label: x.name,
          rank: 99,
          custom: true,
          base: x.base,
          users: countUsers(app, sp, `custom:${x.id}`),
        })),
      ],
      classes: classes.map((k) => ({
        key: k.key,
        label: k.label,
        locked: !!k.locked,
        cells: Object.fromEntries(
          roles.map((x) => {
            const l = classLevel(app, sp, x.key, k.key);
            return [x.key, { level: l.level, changed: l.changed, default: l.def }];
          }),
        ),
      })),
      custom: custom.map((x) => ({
        id: x.id,
        name: x.name,
        base: x.base,
        cells: z.record(z.string(), Level).catch({}).parse(JSON.parse(x.cells)),
        users: countUsers(app, sp, `custom:${x.id}`),
      })),
      presets: PRESETS.map((p) => ({ ...p, label: roleLabel(app, sp, p.key) })),
      mine: Object.fromEntries(classes.map((k) => [k.key, classLevel(app, sp, c.actor.baseRole, k.key).level])),
    };
  });

  r.add(admin.setCell, { guard: { platform: 'roles.manage', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    const role = app.db.one<{ kind: string }>('SELECT kind FROM roles WHERE key=?', i.role);
    const cls = app.db.one<{ locked: number }>('SELECT locked FROM classes WHERE key=?', i.classKey);
    if (!role || role.kind !== 'customer' || !cls) throw new HttpError(404, 'Not found.', 'not_found');
    if (i.role === 'Admin') throw new HttpError(403, 'The Admin role cannot be changed, so no one is locked out.', 'locked');
    if (cls.locked) throw new HttpError(403, 'This kind of record is always private. It cannot be opened up.', 'locked');
    const cur = classLevel(app, c.spaceId, i.role, i.classKey);
    if (RANK[i.level] > RANK[classLevel(app, c.spaceId, c.actor.baseRole, i.classKey).level])
      throw new HttpError(403, 'You cannot give more than you have.', 'too_much');
    if (i.level === cur.def)
      app.db.run('DELETE FROM space_overrides WHERE space_id=? AND role=? AND class_key=?', c.spaceId, i.role, i.classKey);
    else
      app.db.run(
        'INSERT INTO space_overrides(space_id,role,class_key,level,by,at) VALUES(?,?,?,?,?,?) ON CONFLICT(space_id,role,class_key) DO UPDATE SET level=excluded.level, by=excluded.by, at=excluded.at',
        c.spaceId,
        i.role,
        i.classKey,
        i.level,
        c.user.id,
        now(),
      );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'role.cell',
      target: `${i.role} / ${i.classKey}`,
      detail: { from: cur.level, to: i.level },
      rid: c.rid,
    });
    return { ok: true as const };
  });

  r.add(admin.addCustom, { guard: { platform: 'roles.manage', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    if (!app.db.one("SELECT 1 AS x FROM roles WHERE key=? AND kind='customer'", i.base))
      throw new HttpError(400, 'Choose a normal role to start from.', 'bad_role');
    const keys = new Set(app.db.all<{ key: string }>('SELECT key FROM classes').map((k) => k.key));
    const classes = app.db.all<{ key: string; locked: number }>('SELECT key,locked FROM classes');
    const cells: Record<string, Level> = {};
    for (const k of classes) {
      const base = classLevel(app, c.spaceId, i.base, k.key).level;
      const mine = classLevel(app, c.spaceId, c.actor.baseRole, k.key).level;
      const asked = i.cells[k.key] ?? base;
      // Never more than the person making the role has, and never more than the starting role for the always-private kinds.
      if (RANK[asked] > RANK[mine] || (k.locked && RANK[asked] > RANK[base]))
        throw new HttpError(403, 'A role cannot have more than the person who makes it.', 'too_much', { class: k.key });
      cells[k.key] = asked;
    }
    for (const k of Object.keys(i.cells)) if (!keys.has(k)) throw new HttpError(400, 'Unknown kind of record.', 'bad_class');
    const id = newId();
    try {
      app.db.run(
        'INSERT INTO custom_roles(id,space_id,name,base,cells,created_by,created) VALUES(?,?,?,?,?,?,?)',
        id,
        c.spaceId,
        i.name,
        i.base,
        JSON.stringify(cells),
        c.user.id,
        now(),
      );
    } catch {
      throw new HttpError(409, 'A role with that name already exists.', 'duplicate');
    }
    audit(app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'role.custom.add', target: i.name, rid: c.rid });
    return { id };
  });

  r.add(admin.removeCustom, { guard: { platform: 'roles.manage', action: 'admin' } }, async (c) => {
    const id = c.params.id ?? '';
    if (!c.app.db.one('SELECT 1 AS x FROM custom_roles WHERE id=? AND space_id=?', id, c.spaceId))
      throw new HttpError(404, 'Not found.', 'not_found');
    if (countUsers(c.app, c.spaceId, `custom:${id}`) > 0)
      throw new HttpError(409, 'People still have this role. Move them first.', 'in_use');
    c.app.db.run('DELETE FROM custom_roles WHERE id=?', id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'role.custom.remove', target: id, rid: c.rid });
    return { ok: true as const };
  });

  // What the menu looks like for a role, without signing in as that role (S10-16).
  r.add(admin.navPreview, { guard: { platform: 'roles.manage', action: 'view' } }, async (c) => {
    const { app } = c;
    const role = c.params.role ?? '';
    validRole(app, { ...c.actor, baseRole: 'Admin' }, role);
    const base = role.startsWith('custom:')
      ? (app.db.one<{ base: string }>('SELECT base FROM custom_roles WHERE id=?', role.slice(7))?.base ?? 'Viewer')
      : role;
    const fake: Actor = {
      user: { ...c.user, role },
      kind: 'customer',
      baseRole: base,
      customId: role.startsWith('custom:') ? role.slice(7) : null,
      spaceId: c.spaceId,
    };
    const items = navFor(app, fake);
    const total = app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM features')?.n ?? 0;
    const open = app.db
      .all<{ no: number }>('SELECT no FROM features')
      .filter((f) => featureLevel(app, fake, f.no).level !== 'Hidden').length;
    return { items: items.map((x) => ({ key: x.key, to: x.to, group: x.group })), hidden: total - open };
  });

  // Every role's menu in every kind of account (S10-16). The standard rules are used, so a rule this space changed is not applied here (Preview as, on the
  // roles page, shows the space's own).
  r.add(admin.navMatrix, { guard: { platform: 'roles.manage', action: 'view' } }, async (c) => {
    const { app } = c;
    const customer = ['Admin', 'Operator', 'Checker', 'Viewer'];
    const sets = [
      ['individual', [...customer, 'Guest']],
      ['enterprise', [...customer, 'Support']],
      ['archives', [...customer, 'Support']],
    ] as const;
    return {
      accounts: sets.map(([account, roles]) => ({
        account,
        rows: roles.map((role) => {
          const row = app.db.one<{ kind: Actor['kind']; label_individual: string; label_studio: string }>(
            'SELECT kind,label_individual,label_studio FROM roles WHERE key=?',
            role,
          );
          const kind = row?.kind ?? 'customer';
          // A made-up person id, so the Admin's own approved requests cannot add anything to another role's menu.
          const fake: Actor = { user: { ...c.user, id: 'preview', role }, kind, baseRole: role, customId: null, spaceId: null };
          const items = kind === 'support' ? [] : navFor(app, fake, account);
          return {
            role,
            label: (account === 'individual' ? row?.label_individual : row?.label_studio) ?? role,
            items: items.map((x) => ({ key: x.key, to: x.to, group: x.group })),
            note: kind === 'support' ? 'No menu until the Admin opens a pass.' : '',
          };
        }),
      })),
    };
  });

  // The people who check (S5-28): Checker accounts, what each has accepted, and the invitations still open.
  r.add(admin.team, { guard: { feature: 154, action: 'view' } }, async (c) => {
    const { app } = c;
    const n = (sql: string, ...p: string[]): number => app.db.one<{ n: number }>(sql, ...p)?.n ?? 0;
    return {
      volunteers: app.db
        .all<{ id: string; name: string; email: string; role: string; status: string; last_seen: number | null }>(
          "SELECT u.id,u.name,u.email,u.role,u.status,u.last_seen FROM users u LEFT JOIN custom_roles r ON u.role='custom:'||r.id WHERE u.space_id=? AND (u.role='Checker' OR r.base='Checker') ORDER BY u.name",
          c.spaceId,
        )
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          roleLabel: roleLabel(app, c.spaceId, u.role),
          status: u.status,
          lastSeen: u.last_seen ? new Date(u.last_seen).toISOString() : null,
          // Records accepted, plus pages checked (a page check leaves an audit row, not a result).
          checked:
            n("SELECT COUNT(*) AS n FROM results WHERE space_id=? AND decided_by=? AND state='accepted'", c.spaceId, u.id) +
            n("SELECT COUNT(*) AS n FROM audit WHERE space_id=? AND actor=? AND action='page.checked'", c.spaceId, u.id),
        })),
      invited: app.db
        .all<{ email: string; expires: number }>(
          "SELECT email,expires FROM invites WHERE space_id=? AND status='open' AND role='Checker' AND expires>? ORDER BY created DESC",
          c.spaceId,
          app.clock(),
        )
        .map((v) => ({ email: v.email, expires: new Date(v.expires).toISOString() })),
    };
  });

  // The platform overview (S5-29), for ACTIGEN staff. It reads no customer content: counts, names and states only. A customer's own pages still need
  // the pass its Admin opens. The `self` guard lets a staff member in who has no space yet, so the check is made here and answers in plain words.
  r.add(admin.operator, { guard: { self: true } }, async (c) => {
    const { app } = c;
    if (platformLevel(app, c.actor, 'platform.operator').level !== 'Full')
      throw new HttpError(403, 'This page is for ACTIGEN staff only.', 'hidden', { can_request: false });
    const n = (sql: string, ...p: string[]): number => app.db.one<{ n: number }>(sql, ...p)?.n ?? 0;
    const t = app.clock();
    const hour = new Date(t - 3_600_000).toISOString();
    const day = new Date(t - 86_400_000).toISOString();
    const today = new Date(t).toISOString().slice(0, 10);
    return {
      tiles: {
        waiting: n("SELECT COUNT(*) AS n FROM jobs WHERE status IN ('queued','working','running')"),
        finishedLastHour: n("SELECT COUNT(*) AS n FROM jobs WHERE status='done' AND finished>=?", hour),
        failedLastHour: n("SELECT COUNT(*) AS n FROM jobs WHERE status='failed' AND finished>=?", hour),
        creditsToday: n("SELECT COALESCE(SUM(credits),0) AS n FROM ledger WHERE kind='settle' AND at>=?", today),
        failedLastDay: n("SELECT COUNT(*) AS n FROM jobs WHERE status='failed' AND finished>=?", day),
      },
      accounts: app.db
        .all<{ id: string; name: string; account_type: string; sample: number; status: string; files: number; bytes: number }>(
          'SELECT s.id,s.name,s.account_type,s.sample,s.status,COALESCE(u.used_files,0) AS files,COALESCE(u.used_bytes,0) AS bytes FROM spaces s LEFT JOIN space_usage u ON u.space_id=s.id ORDER BY s.name LIMIT 500',
        )
        .map((s) => ({
          id: s.id,
          name: s.name,
          accountType: Account.parse(s.account_type),
          sample: !!s.sample,
          files: s.files,
          people: n('SELECT COUNT(*) AS n FROM users WHERE space_id=?', s.id),
          state:
            s.status !== 'active'
              ? ('Turned off' as const)
              : s.bytes >= limitFor(app, s.id, 'limit.space_bytes', app.cfg.spaceQuotaBytes)
                ? ('Over quota' as const)
                : ('Healthy' as const),
        })),
      prices: app.db.all<{ kind: string; credits: number; per: string; label: string }>(
        'SELECT kind,credits,per,label FROM credit_prices ORDER BY credits',
      ),
    };
  });

  r.add(admin.members, { guard: { platform: 'members.invite', action: 'view' } }, async (c) => {
    const { app } = c;
    const t = app.clock();
    return {
      members: app.db
        .all<{
          id: string;
          name: string;
          email: string;
          role: string;
          status: string;
          mfa_enabled: number;
          last_seen: number | null;
          ends_at: number | null;
        }>('SELECT id,name,email,role,status,mfa_enabled,last_seen,ends_at FROM users WHERE space_id=? ORDER BY name', c.spaceId)
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          roleLabel: roleLabel(app, c.spaceId, u.role),
          status: u.status,
          mfa: !!u.mfa_enabled,
          lastSeen: u.last_seen ? new Date(u.last_seen).toISOString() : null,
          endsAt: u.ends_at ? new Date(u.ends_at).toISOString() : null,
        })),
      invites: app.db
        .all<{ token_hash: string; email: string; role: string; expires: number; status: string }>(
          "SELECT token_hash,email,role,expires,status FROM invites WHERE space_id=? AND status='open' ORDER BY created DESC",
          c.spaceId,
        )
        .map((v) => ({
          id: v.token_hash.slice(0, 16),
          email: v.email,
          role: v.role,
          roleLabel: roleLabel(app, c.spaceId, v.role),
          expires: new Date(v.expires).toISOString(),
          status: v.expires < t ? 'expired' : v.status,
        })),
    };
  });

  r.add(admin.invite, { guard: { platform: 'members.invite', action: 'run' } }, async (c, i) => {
    const { app } = c;
    validRole(app, c.actor, i.role);
    if (app.db.one('SELECT 1 AS x FROM users WHERE email=?', i.email))
      throw new HttpError(409, 'That e-mail already has a sign-in.', 'duplicate');
    const raw = token(32);
    const t = app.clock();
    app.db.run("DELETE FROM invites WHERE space_id=? AND email=? AND status='open'", c.spaceId, i.email);
    app.db.run(
      'INSERT INTO invites(token_hash,space_id,email,role,reach,mfa_required,ends_at,invited_by,expires,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      sha256(raw),
      c.spaceId,
      i.email,
      i.role,
      '[]',
      i.mfaRequired ? 1 : 0,
      i.endsInDays ? t + i.endsInDays * 86_400_000 : null,
      c.user.id,
      t + 7 * 86_400_000,
      'open',
      now(),
    );
    const link = `${app.cfg.origin}/invite/${raw}`;
    // Sent when e-mail is set up; the link is also shown to the person inviting, who can pass it on another way.
    const space = app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? 'a workspace';
    await notify(
      app,
      letter(
        i.email,
        `${c.user.name} invited you to ${space} on ACTIGEN`,
        [
          `${c.user.name} invited you to join ${space} on ACTIGEN.`,
          'The link works once, for 7 days. If you were not expecting this, you can ignore it.',
        ],
        { label: 'Accept the invitation', url: link },
      ),
    );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'invite.sent',
      target: i.email,
      detail: { role: i.role },
      rid: c.rid,
    });
    return { invited: true, approval: null, link };
  });
  r.add(admin.cancelInvite, { guard: { platform: 'members.invite', action: 'run' } }, async (c) => {
    const n = c.app.db.run(
      "UPDATE invites SET status='cancelled' WHERE space_id=? AND substr(token_hash,1,16)=? AND status='open'",
      c.spaceId,
      c.params.id ?? '',
    );
    if (n === 0) throw new HttpError(404, 'Not found.', 'not_found');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'invite.cancelled',
      target: c.params.id ?? '',
      rid: c.rid,
    });
    return { ok: true as const };
  });

  // Adding a person directly or resetting a password is written to the history of the space the person belongs to (finding 3).
  r.add(admin.addMember, { guard: { platform: 'members.invite', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    validRole(app, c.actor, i.role);
    if (app.db.one('SELECT 1 AS x FROM users WHERE email=?', i.email))
      throw new HttpError(409, 'That e-mail already has a sign-in.', 'duplicate');
    const pw = temporaryPassword();
    const id = await createUser(app, {
      email: i.email,
      name: i.name,
      spaceId: c.spaceId,
      role: i.role,
      password: pw,
      temporary: true,
      actor: { id: c.user.id, role: c.actor.baseRole },
    });
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'member.added',
      target: i.email,
      detail: { role: i.role, how: 'temporary password' },
      rid: c.rid,
    });
    return { id, temporaryPassword: pw, validHours: app.cfg.tempPasswordHours };
  });
  r.add(admin.resetMember, { guard: { platform: 'members.invite', action: 'admin' } }, async (c) => {
    const { app } = c;
    const target = app.db.one<{ id: string; email: string; name: string }>(
      'SELECT id,email,name FROM users WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!target) throw new HttpError(404, 'Not found.', 'not_found');
    if (target.id === c.user.id) throw new HttpError(400, 'Use "Change password" for your own.', 'self');
    const pw = temporaryPassword();
    const hash = await hashPassword(pw);
    app.db.tx(() => {
      app.db.run(
        'UPDATE users SET pass_hash=?, must_change=1, temp_until=? WHERE id=?',
        hash,
        app.clock() + app.cfg.tempPasswordHours * 3600_000,
        target.id,
      );
      endUserSessions(app, target.id);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'member.password_reset',
        target: target.email,
        rid: c.rid,
      });
    });
    // The password itself is never mailed: the Admin passes it on. The person is told it happened.
    await notify(
      app,
      letter(target.email, 'Your ACTIGEN password was reset', [
        `${c.user.name} reset your password. Ask them for the temporary one and choose your own the next time you sign in.`,
      ]),
    );
    return { temporaryPassword: pw, validHours: app.cfg.tempPasswordHours };
  });
  r.add(admin.editMember, { guard: { platform: 'members.invite', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    const t = app.db.one<{ id: string; role: string; status: string; email: string }>(
      'SELECT id,role,status,email FROM users WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!t) throw new HttpError(404, 'Not found.', 'not_found');
    if (t.id === c.user.id) throw new HttpError(400, 'You cannot change your own role or switch yourself off.', 'self');
    if (i.role) validRole(app, c.actor, i.role);
    if (t.role === 'Admin' && ((i.role && i.role !== 'Admin') || i.status === 'disabled') && admins(app, c.spaceId) <= 1)
      throw new HttpError(409, 'There must always be one Admin.', 'last_admin');
    app.db.tx(() => {
      if (i.role) app.db.run('UPDATE users SET role=? WHERE id=?', i.role, t.id);
      if (i.status) app.db.run('UPDATE users SET status=? WHERE id=?', i.status, t.id);
      if (i.status === 'disabled' || i.role) endUserSessions(app, t.id);
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'member.changed',
        target: t.email,
        detail: { role: i.role ?? null, status: i.status ?? null },
        rid: c.rid,
      });
    });
    return { ok: true as const };
  });

  r.add(admin.sharing, { guard: { platform: 'spaces.share', action: 'view' } }, async (c) => {
    const { app } = c;
    const cols = app.db.all<{ id: string; name: string; files: number }>(
      "SELECT c.id,c.name,(SELECT COUNT(*) FROM files f WHERE f.collection_id=c.id AND f.status='active') AS files FROM collections c WHERE c.space_id=? ORDER BY c.name",
      c.spaceId,
    );
    return {
      collections: cols.map((x) => ({
        ...x,
        access: app.db
          .all<{ userId: string; name: string; level: string }>(
            'SELECT a.user_id AS userId,u.name,a.level FROM collection_access a JOIN users u ON u.id=a.user_id WHERE a.collection_id=? ORDER BY u.name',
            x.id,
          )
          .map((a) => ({ ...a, level: lvl(a.level) })),
      })),
      members: app.db
        .all<{ id: string; name: string; role: string }>(
          "SELECT id,name,role FROM users WHERE space_id=? AND status='active' ORDER BY name",
          c.spaceId,
        )
        .map((u) => ({ ...u, role: roleLabel(app, c.spaceId, u.role) })),
    };
  });
  r.add(admin.setAccess, { guard: { platform: 'spaces.share', action: 'run' } }, async (c, i) => {
    const { app } = c;
    if (c.limited !== null)
      throw new HttpError(403, 'Your role can share family links only. An Admin sets who sees a collection.', 'not_allowed');
    if (!app.db.one('SELECT 1 AS x FROM collections WHERE id=? AND space_id=?', i.collectionId, c.spaceId))
      throw new HttpError(404, 'Not found.', 'not_found');
    if (!app.db.one('SELECT 1 AS x FROM users WHERE id=? AND space_id=?', i.userId, c.spaceId))
      throw new HttpError(404, 'Not found.', 'not_found');
    if (i.level === null) app.db.run('DELETE FROM collection_access WHERE collection_id=? AND user_id=?', i.collectionId, i.userId);
    else
      app.db.run(
        'INSERT INTO collection_access(space_id,collection_id,user_id,level) VALUES(?,?,?,?) ON CONFLICT(collection_id,user_id) DO UPDATE SET level=excluded.level',
        c.spaceId,
        i.collectionId,
        i.userId,
        i.level,
      );
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'sharing.changed',
      target: i.collectionId,
      detail: { user: i.userId, level: i.level },
      rid: c.rid,
    });
    return { ok: true as const };
  });
}
