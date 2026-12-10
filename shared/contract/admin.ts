import { z } from 'zod';
import { ep } from '../api.ts';
import { Action, Email, Empty, Id, Iso, Level, Name, Ok, Page, RoleKey, Text } from '../schema.ts';

const Cells = z.record(z.string().max(60), Level);
export const ClassRow = z.object({
  key: z.string(),
  label: z.string(),
  locked: z.boolean(),
  cells: z.record(z.string(), z.object({ level: Level, changed: z.boolean(), default: Level })),
});
export const RoleInfo = z.object({
  key: z.string(),
  label: z.string(),
  rank: z.number().int(),
  custom: z.boolean(),
  base: z.string(),
  users: z.number().int(),
});
export const RolesOut = z.object({
  roles: z.array(RoleInfo),
  classes: z.array(ClassRow),
  custom: z.array(z.object({ id: Id, name: z.string(), base: z.string(), cells: Cells, users: z.number().int() })),
  presets: z.array(z.object({ key: z.string(), label: z.string(), summary: z.string() })),
  mine: z.record(z.string(), Level),
});
export const Member = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  role: z.string(),
  roleLabel: z.string(),
  status: z.string(),
  mfa: z.boolean(),
  lastSeen: Iso.nullable(),
  endsAt: Iso.nullable(),
});
export const InviteRow = z.object({
  id: z.string(),
  email: z.string(),
  role: z.string(),
  roleLabel: z.string(),
  expires: Iso,
  status: z.string(),
});
export const Approval = z.object({ id: Id, status: z.string(), approver: z.string(), feature: z.number().int(), action: z.string() });
export const Pending = z.object({ approval: Approval.nullable() });

export const RequestRow = z.object({
  id: Id,
  kind: z.enum(['action', 'access']),
  requester: z.string(),
  requesterRole: z.string(),
  feature: z.number().int(),
  featureName: z.string(),
  action: z.string(),
  wants: z.string(),
  days: z.number().int(),
  reason: z.string(),
  status: z.string(),
  decidedBy: z.string().nullable(),
  created: Iso,
  mine: z.boolean(),
});
export const AuditRow = z.object({
  seq: z.number().int(),
  at: Iso,
  actor: z.string(),
  role: z.string(),
  action: z.string(),
  target: z.string(),
  detail: z.string(),
  rid: z.string(),
});
export const SessionRow = z.object({
  id: z.string(),
  user: z.string(),
  device: z.string(),
  ip: z.string(),
  created: Iso,
  seen: Iso,
  current: z.boolean(),
});
export const KeyRow = z.object({
  id: Id,
  name: z.string(),
  prefix: z.string(),
  scopes: z.array(z.string()),
  created: Iso,
  lastUsed: Iso.nullable(),
  revoked: z.boolean(),
});
export const SupportGrant = z.object({
  id: Id,
  supportName: z.string(),
  supportEmail: z.string(),
  reason: z.string(),
  expires: Iso,
  ended: Iso.nullable(),
  active: z.boolean(),
  created: Iso,
});
export const SCOPES = ['files.read', 'files.add', 'people.read', 'people.write', 'search.read', 'export.read'] as const;

export const Account = z.enum(['individual', 'enterprise', 'archives']);
const NavItems = z.array(z.object({ key: z.string(), to: z.string(), group: z.string() }));
export const Volunteer = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  roleLabel: z.string(),
  status: z.string(),
  lastSeen: Iso.nullable(),
  /** Pages checked plus catalogue records accepted by this person. */
  checked: z.number().int(),
});

export const admin = {
  roles: ep('GET', '/api/admin/roles', Empty, RolesOut),
  setCell: ep('PUT', '/api/admin/roles/cell', z.object({ role: RoleKey, classKey: z.string().max(60), level: Level }), Ok),
  addCustom: ep('POST', '/api/admin/roles/custom', z.object({ name: Name, base: RoleKey, cells: Cells }), z.object({ id: Id })),
  removeCustom: ep('DELETE', '/api/admin/roles/custom/:id', Empty, Ok),
  navPreview: ep(
    'GET',
    '/api/admin/nav-preview/:role',
    Empty,
    z.object({ items: z.array(z.object({ key: z.string(), to: z.string(), group: z.string() })), hidden: z.number().int() }),
  ),

  // S10-16: the menu of every role in every kind of account, built by the same function that builds a real menu.
  navMatrix: ep(
    'GET',
    '/api/admin/nav-matrix',
    Empty,
    z.object({
      accounts: z.array(
        z.object({
          account: Account,
          rows: z.array(z.object({ role: z.string(), label: z.string(), items: NavItems, note: z.string() })),
        }),
      ),
    }),
  ),

  // S5-28: the people who check, with what each has checked.
  team: ep(
    'GET',
    '/api/admin/team',
    Empty,
    z.object({ volunteers: z.array(Volunteer), invited: z.array(z.object({ email: z.string(), expires: Iso })) }),
  ),

  // S5-29: for ACTIGEN staff only. Counts and names of accounts, never customer content.
  operator: ep(
    'GET',
    '/api/operator/overview',
    Empty,
    z.object({
      tiles: z.object({
        waiting: z.number().int(),
        finishedLastHour: z.number().int(),
        failedLastHour: z.number().int(),
        creditsToday: z.number().int(),
        failedLastDay: z.number().int(),
      }),
      accounts: z.array(
        z.object({
          id: Id,
          name: z.string(),
          accountType: Account,
          sample: z.boolean(),
          files: z.number().int(),
          people: z.number().int(),
          state: z.enum(['Healthy', 'Turned off', 'Over quota']),
        }),
      ),
      prices: z.array(z.object({ kind: z.string(), credits: z.number().int(), per: z.string(), label: z.string() })),
    }),
  ),

  members: ep('GET', '/api/admin/members', Empty, z.object({ members: z.array(Member), invites: z.array(InviteRow) })),
  invite: ep(
    'POST',
    '/api/admin/invites',
    z.object({
      email: Email,
      role: RoleKey,
      mfaRequired: z.boolean().default(false),
      endsInDays: z.number().int().min(1).max(3650).nullable().default(null),
    }),
    z.object({ invited: z.boolean(), approval: Approval.nullable(), link: z.string().nullable() }),
  ),
  cancelInvite: ep('DELETE', '/api/admin/invites/:id', Empty, Ok),
  addMember: ep(
    'POST',
    '/api/admin/members',
    z.object({ email: Email, name: Name, role: RoleKey }),
    z.object({ id: Id, temporaryPassword: z.string(), validHours: z.number().int() }),
  ),
  resetMember: ep('POST', '/api/admin/members/:id/reset', Empty, z.object({ temporaryPassword: z.string(), validHours: z.number().int() })),
  editMember: ep(
    'PATCH',
    '/api/admin/members/:id',
    z.object({ role: RoleKey.optional(), status: z.enum(['active', 'disabled']).optional() }),
    Ok,
  ),

  sharing: ep(
    'GET',
    '/api/admin/sharing',
    Empty,
    z.object({
      collections: z.array(
        z.object({
          id: Id,
          name: z.string(),
          files: z.number().int(),
          access: z.array(z.object({ userId: Id, name: z.string(), level: Level })),
        }),
      ),
      members: z.array(z.object({ id: Id, name: z.string(), role: z.string() })),
    }),
  ),
  setAccess: ep('PUT', '/api/admin/sharing', z.object({ collectionId: Id, userId: Id, level: Level.nullable() }), Ok),

  workflows: ep(
    'GET',
    '/api/admin/workflows',
    Empty,
    z.object({
      rules: z.array(
        z.object({ classKey: z.string(), classLabel: z.string(), action: z.string(), approver: z.string(), custom: z.boolean() }),
      ),
      approvers: z.array(z.string()),
    }),
  ),
  setWorkflow: ep(
    'PUT',
    '/api/admin/workflows',
    z.object({ classKey: z.string().max(60), action: Action, approver: RoleKey.nullable() }),
    Ok,
  ),
  queue: ep(
    'GET',
    '/api/admin/approvals',
    Empty,
    z.object({
      items: z.array(
        z.object({
          kind: z.enum(['result', 'page', 'request']),
          id: z.string(),
          featureNo: z.number().int(),
          title: z.string(),
          by: z.string(),
          at: Iso,
          fileId: Id.nullable(),
          /** The collection the file sits in, so an Archives draft can open on its own record. Null elsewhere. */
          collection: Id.nullable(),
          page: z.number().int(),
          mine: z.boolean(),
        }),
      ),
    }),
  ),

  requests: ep(
    'GET',
    '/api/requests',
    z.object({ scope: z.enum(['mine', 'inbox']).default('mine') }),
    z.object({ requests: z.array(RequestRow) }),
  ),
  ask: ep(
    'POST',
    '/api/requests',
    z.object({
      feature: z.number().int().min(1).max(161),
      wants: Level.default('View only'),
      days: z.number().int().min(1).max(90).default(7),
      reason: Text(500).min(3),
    }),
    z.object({ request: RequestRow }),
  ),
  cancelRequest: ep('DELETE', '/api/requests/:id', Empty, Ok),
  decideRequest: ep(
    'POST',
    '/api/admin/requests/:id/decision',
    z.object({ decision: z.enum(['approve', 'decline']), days: z.number().int().min(1).max(90).optional() }),
    z.object({ request: RequestRow }),
  ),

  audit: ep(
    'GET',
    '/api/admin/audit',
    Page.extend({ action: Text(60).optional(), actor: Text(80).optional() }),
    z.object({ rows: z.array(AuditRow), total: z.number().int(), limitedToYou: z.boolean() }),
  ),
  auditVerify: ep(
    'GET',
    '/api/admin/audit/verify',
    Empty,
    z.object({ intact: z.boolean(), brokenAt: z.number().int().nullable(), lines: z.number().int() }),
  ),

  sessions: ep('GET', '/api/sessions', Empty, z.object({ sessions: z.array(SessionRow), all: z.boolean() })),
  endSession: ep('DELETE', '/api/sessions/:id', Empty, Ok),

  keys: ep('GET', '/api/admin/api-keys', Empty, z.object({ keys: z.array(KeyRow), scopes: z.array(z.string()) })),
  addKey: ep(
    'POST',
    '/api/admin/api-keys',
    z.object({ name: Name, scopes: z.array(z.enum(SCOPES)).min(1).max(SCOPES.length) }),
    z.object({ key: KeyRow, secret: z.string() }),
  ),
  revokeKey: ep('DELETE', '/api/admin/api-keys/:id', Empty, Ok),

  exportGate: ep(
    'GET',
    '/api/admin/export-gate',
    Empty,
    z.object({ mode: z.enum(['roles', 'admin_only']), exportRoles: z.array(z.string()) }),
  ),
  setExportGate: ep('PUT', '/api/admin/export-gate', z.object({ mode: z.enum(['roles', 'admin_only']) }), Ok),

  support: ep(
    'GET',
    '/api/admin/support',
    Empty,
    z.object({
      grants: z.array(SupportGrant),
      staff: z.array(z.object({ id: Id, name: z.string(), email: z.string() })),
      defaultHours: z.number().int(),
      maxHours: z.number().int(),
    }),
  ),
  grantSupport: ep(
    'POST',
    '/api/admin/support',
    z.object({ staffId: Id, reason: Text(300).min(5), hours: z.number().int().min(1).max(24).optional(), consent: z.literal(true) }),
    z.object({ grant: SupportGrant }),
  ),
  endSupport: ep('DELETE', '/api/admin/support/:id', Empty, Ok),

  supportSpaces: ep(
    'GET',
    '/api/support/spaces',
    Empty,
    z.object({ spaces: z.array(z.object({ id: Id, name: z.string(), until: Iso, reason: z.string() })) }),
  ),
  privacy: ep(
    'GET',
    '/api/admin/privacy',
    Empty,
    z.object({
      livingYears: z.number().int(),
      minorAge: z.number().int(),
      hideFrom: z.array(z.string()),
      roles: z.array(z.string()),
      facePermissionAdminOnly: z.literal(true),
    }),
  ),
  setPrivacy: ep('PUT', '/api/admin/privacy', z.object({ hideFrom: z.array(RoleKey).max(20) }), Ok),
  whoCanLook: ep(
    'GET',
    '/api/admin/who-can-look',
    Empty,
    z.object({
      people: z.array(
        z.object({
          id: Id,
          name: z.string(),
          roleLabel: z.string(),
          areas: z.array(z.object({ area: z.string(), count: z.number().int() })),
          collections: z.array(z.string()),
          seesLiving: z.boolean(),
        }),
      ),
    }),
  ),
};
