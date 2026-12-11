import { z } from 'zod';
import { ACTIONS, Level, type Action } from '../../shared/schema.ts';
import type { App } from './context.ts';
import { HttpError } from './http.ts';
import type { UserRow } from './session.ts';
import { FAMILY_FEATURES, FAMILY_KEY } from '../../shared/familyFeatures.ts';

export type Guard =
  | { public: true }
  | { stage: true } // signed in, even if the second step or a password change is still pending
  | { self: true } // any fully signed-in person acting on their own account
  | { feature: number | 'n'; action: Action } // a numbered feature; 'n' takes it from the address
  | { platform: string; action: Action }; // a platform key from the roles table (roles.manage, audit.read ...)

export interface Actor {
  user: UserRow;
  kind: 'customer' | 'guest' | 'support';
  baseRole: string;
  customId: string | null;
  spaceId: string | null;
}
export interface Verdict {
  outcome: 'allow' | 'limited' | 'request' | 'deny';
  level: Level;
  detail: string;
  featureNo: number | null;
  key: string;
  approver: string;
}
const RANK: Record<Level, number> = { Hidden: 0, 'Request approval': 1, 'View only': 2, Limited: 3, Full: 4 };
const CustomCells = z.record(z.string(), z.string());

export function actorOf(app: App, user: UserRow, spaceHeader: string | undefined): Actor {
  const t = app.clock();
  let baseRole = user.role;
  let customId: string | null = null;
  if (user.role.startsWith('custom:')) {
    customId = user.role.slice(7);
    const cr = app.db.one<{ base: string }>('SELECT base FROM custom_roles WHERE id=?', customId);
    baseRole = cr?.base ?? 'Viewer';
  }
  const kind = app.db.one<{ kind: Actor['kind'] }>('SELECT kind FROM roles WHERE key=?', baseRole)?.kind ?? 'customer';
  let spaceId = user.space_id;
  if (kind === 'support') {
    // Platform staff reach a space only while its Admin has an open pass for them.
    spaceId = null;
    if (spaceHeader) {
      const g = app.db.one(
        'SELECT id FROM support_grants WHERE space_id=? AND support_user=? AND ended IS NULL AND expires>?',
        spaceHeader,
        user.id,
        t,
      );
      if (g) spaceId = spaceHeader;
    }
  }
  return { user, kind, baseRole, customId, spaceId };
}

const levelOf = (v: string): Level => {
  const r = Level.safeParse(v);
  return r.success ? r.data : 'Hidden';
};

/** The level a person has for one feature: the matrix cell, then the space's change for the class, then any approved access request. */
/** True when this space is an organisation or archive that has not switched the family features on. */
export function familyOff(app: App, spaceId: string): boolean {
  const t = app.db.one<{ account_type: string }>('SELECT account_type FROM spaces WHERE id=?', spaceId)?.account_type;
  if (!t || t === 'individual') return false;
  return app.db.one<{ value: string }>('SELECT value FROM space_settings WHERE space_id=? AND key=?', spaceId, FAMILY_KEY)?.value !== 'on';
}
export function featureLevel(app: App, a: Actor, no: number): { level: Level; detail: string } {
  const f = app.db.one<{ class_key: string }>('SELECT class_key FROM features WHERE no=?', no);
  if (!f) return { level: 'Hidden', detail: '' };
  const cell = app.db.one<{ level: string; detail: string }>(
    'SELECT level,detail FROM feature_permissions WHERE feature_no=? AND role=?',
    no,
    a.baseRole,
  );
  let level = levelOf(cell?.level ?? 'Hidden');
  let detail = cell?.detail ?? '';
  if (a.customId) {
    const cr = app.db.one<{ cells: string }>('SELECT cells FROM custom_roles WHERE id=?', a.customId);
    const cells = CustomCells.safeParse(JSON.parse(cr?.cells ?? '{}'));
    const own = cells.success ? cells.data[f.class_key] : undefined;
    if (own) level = levelOf(own);
  } else if (a.spaceId) {
    const def = app.db.one<{ level: string }>('SELECT level FROM class_defaults WHERE class_key=? AND role=?', f.class_key, a.baseRole);
    const ov = app.db.one<{ level: string }>(
      'SELECT level FROM space_overrides WHERE space_id=? AND role=? AND class_key=?',
      a.spaceId,
      a.baseRole,
      f.class_key,
    );
    if (ov && def && def.level === level) level = levelOf(ov.level);
  }
  const g = app.db.one<{ level: string }>(
    "SELECT level FROM grants WHERE user_id=? AND feature_no=? AND expires>? ORDER BY CASE level WHEN 'Full' THEN 4 WHEN 'Limited' THEN 3 WHEN 'View only' THEN 2 ELSE 1 END DESC LIMIT 1",
    a.user.id,
    no,
    app.clock(),
  );
  if (g && RANK[levelOf(g.level)] > RANK[level]) {
    level = levelOf(g.level);
    detail = 'Given by an approved request';
  }
  if (FAMILY_FEATURES.has(no) && a.spaceId && familyOff(app, a.spaceId))
    return { level: 'Hidden', detail: 'A family feature, switched off for this organisation. An Admin can switch it on in All features.' };
  return { level, detail };
}
export function platformLevel(app: App, a: Actor, key: string): { level: Level; detail: string } {
  const c = app.db.one<{ level: string; detail: string }>(
    'SELECT level,detail FROM platform_permissions WHERE key=? AND role=?',
    key,
    a.baseRole,
  );
  return { level: levelOf(c?.level ?? 'Hidden'), detail: c?.detail ?? '' };
}

export function outcomeFor(app: App, a: Actor, level: Level, action: Action): Verdict['outcome'] {
  const row = app.db.one<{ outcome: Verdict['outcome'] }>('SELECT outcome FROM level_actions WHERE level=? AND action=?', level, action);
  const out = row?.outcome ?? 'deny';
  // The export gate (S10-11): when the space has set it to Admin only, nobody else may even ask.
  if (
    action === 'export' &&
    out === 'request' &&
    a.spaceId &&
    app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='export.gate'", a.spaceId)?.value ===
      'admin_only'
  )
    return 'deny';
  if (out === 'deny' || out === 'request') return out;
  // approve / export / admin need the role to hold that verb at all (Admin: all three; Checker: approve)
  if (action === 'approve' || action === 'export' || action === 'admin') {
    if (!app.db.one('SELECT 1 AS x FROM role_verbs WHERE role=? AND verb=?', a.baseRole, action)) return 'deny';
  }
  return out;
}

export function decideFeature(app: App, a: Actor, no: number, action: Action): Verdict {
  const { level, detail } = featureLevel(app, a, no);
  const cls = app.db.one<{ approver: string }>('SELECT c.approver FROM classes c JOIN features f ON f.class_key=c.key WHERE f.no=?', no);
  const key = `${app.db.one<{ class_key: string }>('SELECT class_key FROM features WHERE no=?', no)?.class_key ?? 'feature'}.${action === 'view' ? 'view' : action}`;
  return { outcome: outcomeFor(app, a, level, action), level, detail, featureNo: no, key, approver: cls?.approver ?? 'Admin' };
}
export function decidePlatform(app: App, a: Actor, key: string, action: Action): Verdict {
  const { level, detail } = platformLevel(app, a, key);
  return { outcome: outcomeFor(app, a, level, action), level, detail, featureNo: null, key, approver: 'Admin' };
}

export const canAskForAccess = (app: App, a: Actor): boolean => platformLevel(app, a, 'requests.create').level === 'Full';

/** Throws the refusal the screen turns into a request-access card (never a dead end). */
export function refuse(app: App, a: Actor, v: Verdict): never {
  const ask = canAskForAccess(app, a);
  if (v.level === 'Hidden')
    throw new HttpError(403, 'This is not part of your role.', 'hidden', {
      needs: v.key,
      approver: v.approver,
      can_request: ask,
      feature: v.featureNo,
    });
  throw new HttpError(403, 'Your role can look at this but not do that.', 'not_allowed', {
    needs: v.key,
    approver: v.approver,
    can_request: ask,
    level: v.level,
    feature: v.featureNo,
  });
}
export const isAction = (v: string): v is Action => ACTIONS.some((a) => a === v);
