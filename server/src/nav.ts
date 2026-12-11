import type { Me, NavItem } from '../../shared/contract/auth.ts';
import type { Level } from '../../shared/schema.ts';
import { featureLevel, platformLevel, type Actor } from './authz.ts';
import type { App } from './context.ts';
import { balanceOf } from './credits.ts';
import type { UserRow } from './session.ts';

const ADMIN_PAGES: { key: string; to: string; platform: string }[] = [
  { key: 'admin.overview', to: '/admin/users', platform: 'members.invite' },
  { key: 'admin.roles', to: '/admin/roles', platform: 'roles.manage' },
  { key: 'admin.invite', to: '/admin/users/invite', platform: 'members.invite' },
  { key: 'admin.sharing', to: '/admin/sharing', platform: 'spaces.share' },
  { key: 'admin.workflows', to: '/admin/approvals/workflows', platform: 'approvals.configure' },
  { key: 'admin.approvals', to: '/studio/review/approvals', platform: 'approvals.decide' },
  { key: 'admin.requests', to: '/admin/requests', platform: 'requests.decide' },
  { key: 'admin.audit', to: '/admin/audit/events', platform: 'audit.read' },
  { key: 'admin.sessions', to: '/admin/sessions', platform: 'sessions.manage' },
  { key: 'admin.apikeys', to: '/admin/api-keys', platform: 'apikeys.manage' },
  { key: 'admin.exportgate', to: '/admin/export-gate', platform: 'export.gate' },
  { key: 'admin.support', to: '/admin/support-access', platform: 'support.grant' },
  { key: 'admin.privacy', to: '/admin/privacy-rules', platform: 'privacy.rules' },
  { key: 'admin.credits', to: '/admin/credits-by-role', platform: 'billing.manage' },
];
const AREAS = ['documents', 'photos', 'videos', 'audio', 'tree', 'timelines'] as const;

// Where each area of the person's own menu opens (the canvas route map).
const AREA_TO: Record<(typeof AREAS)[number], string> = {
  documents: '/app/library',
  photos: '/app/photos',
  videos: '/app/videos',
  audio: '/app/audio',
  tree: '/app/tree',
  timelines: '/app/history',
};
const AREA_LINKS = AREAS.map((area) => ({ key: `nav.${area}`, to: AREA_TO[area], area }));

/**
 * The pages of the Roots look that the Individual menu adds. A page shows only if the role may open at least one of its tools (the same rule as its screen).
 * Paths and tool numbers follow Agent R2's registry (web/src/features/roots/pages.ts). built: false = the screen is not in this build yet, so no link is shown (no dead links). All seven pages are built since the Roots pages were merged.
 */
const ROOTS_PAGES: { key: string; to: string; tools: number[]; group: 'main' | 'yours'; built: boolean }[] = [
  { key: 'nav.research', to: '/app/research', tools: [86, 88, 89, 90, 104, 105, 146], group: 'main', built: true },
  { key: 'nav.profiles', to: '/app/profiles', tools: [71, 73, 74, 75, 90], group: 'main', built: true },
  { key: 'nav.stories', to: '/app/stories', tools: [107, 108, 109, 110, 116, 117, 118, 119], group: 'main', built: true },
  { key: 'nav.memoryfun', to: '/app/memory-fun', tools: [121, 122, 123, 124, 125, 126, 150], group: 'main', built: true },
  { key: 'nav.lens', to: '/app/time-lens', tools: [127, 128, 129, 130, 131, 132], group: 'main', built: true },
  { key: 'nav.capture', to: '/app/phone-capture', tools: [2, 3, 6, 9], group: 'yours', built: true },
  { key: 'nav.connect', to: '/app/connect', tools: [137, 142, 151, 160], group: 'yours', built: true },
];

/** The individual-account menus exactly as the canvas draws them (S10-16). Each item still appears only if the same request would be allowed. */
function individualMenu(app: App, a: Actor, perArea: Map<string, number>): NavItem[] {
  const ok = (lv: Level): boolean => lv !== 'Hidden';
  const area = (name: string): NavItem[] =>
    AREA_LINKS.filter((l) => l.area === name && (perArea.get(l.area) ?? 0) > 0).map((l) => ({
      key: l.key,
      to: l.to,
      group: 'main' as const,
    }));
  const home: NavItem = { key: 'nav.home', to: '/app/home', group: 'main' };
  const search = (key: string): NavItem[] =>
    ok(featureLevel(app, a, 96).level) ? [{ key, to: '/app/ask', group: key === 'nav.searchShort' ? 'main' : 'yours' }] : [];
  const share = (key: string): NavItem[] => (ok(featureLevel(app, a, 142).level) ? [{ key, to: '/app/share', group: 'yours' }] : []);
  const credits: NavItem[] = ok(platformLevel(app, a, 'billing.manage').level)
    ? [{ key: 'nav.credits', to: '/app/credits', group: 'yours' }]
    : [];
  const settings: NavItem = { key: 'nav.settings', to: '/app/settings', group: 'yours' };
  const all = ['documents', 'photos', 'videos', 'audio', 'tree', 'timelines'].flatMap(area);
  // The Features page opens for everyone with a space; it is listed for the two roles whose menu has room for it. Plan & billing needs the same right as Credits & plan.
  const roots = (group: 'main' | 'yours'): NavItem[] =>
    ROOTS_PAGES.filter((p) => p.built && p.group === group && p.tools.some((n) => ok(featureLevel(app, a, n).level))).map((p) => ({
      key: p.key,
      to: p.to,
      group,
    }));
  const catalogue: NavItem = { key: 'nav.catalogue', to: '/app/features', group: 'yours' };
  // every tool the role may open, grouped, each one click away (the same tools a file's Tools button lists)
  const tools: NavItem[] = [...perArea.values()].some((c) => c > 0) ? [{ key: 'nav.toolbox', to: '/app/tools', group: 'main' }] : [];
  const plan: NavItem[] = ok(platformLevel(app, a, 'billing.manage').level) ? [{ key: 'nav.plan', to: '/app/plan', group: 'admin' }] : [];
  if (a.baseRole === 'Admin')
    return [
      home,
      ...all,
      ...roots('main'),
      ...tools,
      ...search('nav.search'),
      ...share('nav.share'),
      ...roots('yours'),
      catalogue,
      ...credits,
      settings,
      ...plan,
    ];
  if (a.baseRole === 'Operator')
    return [home, ...all, ...roots('main'), ...tools, ...search('nav.search'), ...share('nav.shareView'), ...roots('yours'), catalogue];
  if (a.baseRole === 'Checker') {
    const out: NavItem[] = [];
    if (ok(featureLevel(app, a, 153).level)) out.push({ key: 'nav.check', to: '/app/tools/153', group: 'main' });
    out.push(...search('nav.searchShort'));
    if (ok(featureLevel(app, a, 144).level)) out.push({ key: 'nav.history', to: '/app/tools/144', group: 'main' });
    return out;
  }
  return [home, ...['tree', 'photos'].flatMap(area), ...tools, ...search('nav.search')];
}

/** The menu lists only what the role can open (S10-16). A link is shown only if the same request would be allowed. */
export function navFor(app: App, a: Actor, forAccount?: 'individual' | 'enterprise' | 'archives'): NavItem[] {
  const out: NavItem[] = [];
  const visible = (lv: Level): boolean => lv !== 'Hidden';
  const perArea = new Map<string, number>();
  for (const f of app.db.all<{ no: number; area: string }>('SELECT no,area FROM features')) {
    if (visible(featureLevel(app, a, f.no).level)) perArea.set(f.area, (perArea.get(f.area) ?? 0) + 1);
  }
  // `forAccount` builds the menu a role would have in another kind of account (S10-16), with the standard rules and no space.
  const hasSpace = forAccount !== undefined || a.spaceId !== null;
  const acct =
    forAccount ??
    (a.spaceId !== null
      ? app.db.one<{ account_type: string }>('SELECT account_type FROM spaces WHERE id=?', a.spaceId)?.account_type
      : undefined);
  if (acct === 'individual' && a.kind === 'customer') return individualMenu(app, a, perArea);
  if (hasSpace) {
    out.push({ key: 'nav.home', to: '/app/home', group: 'main' });
    // An archive works in collections: staff open the catalogue, and everyone with a view of collections gets the reading room.
    if (acct === 'archives') {
      if (visible(featureLevel(app, a, 159).level)) out.push({ key: 'nav.collections', to: '/studio/collections', group: 'main' });
      if (visible(featureLevel(app, a, 156).level)) out.push({ key: 'nav.readingroom', to: '/studio/reading-room', group: 'main' });
      if (visible(featureLevel(app, a, 154).level)) out.push({ key: 'nav.team', to: '/studio/team', group: 'main' });
      // The Studio's people page: the tree intake with evidence, duplicates, face permission. The family tree itself stays under its area.
      if (visible(featureLevel(app, a, 76).level)) out.push({ key: 'nav.people', to: '/studio/people', group: 'main' });
    }
    for (const area of AREAS)
      if ((perArea.get(area) ?? 0) > 0)
        out.push({ key: `nav.${area}`, to: `/app/area/${area}`, group: 'main', count: perArea.get(area) ?? 0 });
    if (perArea.get('tools')) out.push({ key: 'nav.tools', to: '/app/area/tools', group: 'main', count: perArea.get('tools') ?? 0 });
    if (visible(featureLevel(app, a, 96).level)) out.push({ key: 'nav.search', to: '/app/search', group: 'yours' });
    if (visible(featureLevel(app, a, 142).level)) out.push({ key: 'nav.share', to: '/app/share', group: 'yours' });
    if (visible(platformLevel(app, a, 'billing.manage').level)) out.push({ key: 'nav.credits', to: '/app/credits', group: 'yours' });
    out.push({ key: 'nav.settings', to: '/app/settings', group: 'yours' });
    for (const p of ADMIN_PAGES) if (visible(platformLevel(app, a, p.platform).level)) out.push({ key: p.key, to: p.to, group: 'admin' });
    if (acct === 'archives' && visible(platformLevel(app, a, 'privacy.rules').level))
      out.push({ key: 'admin.access', to: '/admin/access-rules', group: 'admin' });
    out.push({ key: 'nav.features', to: '/app/features', group: 'yours' });
  }
  return out;
}

export function buildMe(app: App, user: UserRow, a: Actor, csrf: string, stage: 'mfa' | 'full'): Me {
  const space = a.spaceId ?? user.space_id;
  const sp = space
    ? app.db.one<{ name: string; account_type: 'individual' | 'enterprise' | 'archives'; sample: number }>(
        'SELECT name,account_type,sample FROM spaces WHERE id=?',
        space,
      )
    : undefined;
  const roleRow = app.db.one<{ label_individual: string; label_studio: string }>(
    'SELECT label_individual,label_studio FROM roles WHERE key=?',
    a.baseRole,
  );
  const custom = a.customId ? app.db.one<{ name: string }>('SELECT name FROM custom_roles WHERE id=?', a.customId) : undefined;
  const roleLabel = custom?.name ?? (sp?.account_type === 'individual' ? roleRow?.label_individual : roleRow?.label_studio) ?? user.role;
  const platform: Record<string, Level> = {};
  for (const k of app.db.all<{ key: string }>('SELECT DISTINCT key FROM platform_permissions'))
    platform[k.key] = platformLevel(app, a, k.key).level;
  const bal = space && stage === 'full' && a.kind !== 'support' ? balanceOf(app.db, space) : null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel,
    baseRole: a.baseRole,
    roleKind: a.kind,
    spaceId: space,
    spaceName: sp?.name ?? '',
    accountType: sp?.account_type ?? null,
    sample: !!sp?.sample,
    csrf,
    stage,
    mustChange: !!user.must_change,
    mfa: {
      enabled: !!user.mfa_enabled,
      required: !!user.mfa_required || (app.cfg.adminMfa && (user.role === 'Admin' || user.role === 'Support')),
    },
    nav: stage === 'full' && !user.must_change ? navFor(app, a) : [],
    platform: stage === 'full' ? platform : {},
    engine: { connected: app.engine.connected, name: app.engine.name },
    scanner: { available: app.scanner.available, name: app.scanner.name },
    balance: bal ? { balance: bal.balance, available: bal.available } : null,
  };
}
