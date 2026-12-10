import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { ChangePassword, Guest, Invite, MfaEnrol, NotFound, Reset, SpacePicker } from './pages/auth.tsx';
import { Forgot, MfaCode, PricingPage, OpenPage, SignIn, SignUp, Sso } from './pages/authBoards.tsx';
import { AllFeatures, AreaPage, HomePage } from './pages/home.tsx';
import { FeaturePage } from './pages/feature.tsx';
import { AddPage } from './pages/addAnything.tsx';
import { Landing } from './pages/landing.tsx';
import { FirstRun, SettingsBoard, SocialStep } from './pages/socialStep.tsx';
import { BoardPage, FeatureBoard, FileBoardPage } from './pages/board.tsx';
import { BOARD_ROUTES } from './boardRoutes.ts';
import { navigate, match, useRoute } from './router.tsx';
import { SessionLoading, SessionProvider, useSession } from './session.tsx';
import { RouteFrame } from './features/RouteFrame.tsx';
import { Shell } from './shell.tsx';
import { ErrorState, Skeleton, ToastHost } from './ui.tsx';

const DevKitPage = lazy(() => import('./features/devkit/DevKitPage.tsx').then((m) => ({ default: m.DevKitPage })));
const CollectionPage = lazy(() => import('./features/archives/CollectionPage.tsx').then((m) => ({ default: m.CollectionPage })));
const CollectionsPage = lazy(() => import('./features/archives/CollectionsPage.tsx').then((m) => ({ default: m.CollectionsPage })));
const ReadingRoomPage = lazy(() => import('./features/archives/ReadingRoomPage.tsx').then((m) => ({ default: m.ReadingRoomPage })));
const AccessRulesPage = lazy(() => import('./features/archives/AccessRulesPage.tsx').then((m) => ({ default: m.AccessRulesPage })));
const FirstRunArchives = lazy(() => import('./features/archives/FirstRunArchives.tsx').then((m) => ({ default: m.FirstRunArchives })));
const RolesPage = lazy(() => import('./features/archives/admin/RolesPage.tsx').then((m) => ({ default: m.RolesPage })));
const CustomRolePage = lazy(() => import('./features/archives/admin/CustomRolePage.tsx').then((m) => ({ default: m.CustomRolePage })));
const PeoplePage = lazy(() => import('./features/archives/admin/PeoplePage.tsx').then((m) => ({ default: m.PeoplePage })));
const AuditPage = lazy(() => import('./features/archives/admin/AuditPage.tsx').then((m) => ({ default: m.AuditPage })));
const RequestsPage = lazy(() => import('./features/archives/admin/RequestsPage.tsx').then((m) => ({ default: m.RequestsPage })));
const WorkflowsPage = lazy(() => import('./features/archives/admin/WorkflowsPage.tsx').then((m) => ({ default: m.WorkflowsPage })));
const QueuePage = lazy(() => import('./features/archives/admin/QueuePage.tsx').then((m) => ({ default: m.QueuePage })));
const SharingPage = lazy(() => import('./features/archives/admin/SharingPage.tsx').then((m) => ({ default: m.SharingPage })));
const SessionsPage = lazy(() => import('./features/archives/admin/SessionsPage.tsx').then((m) => ({ default: m.SessionsPage })));
const KeysPage = lazy(() => import('./features/archives/admin/KeysPage.tsx').then((m) => ({ default: m.KeysPage })));
const ExportGatePage = lazy(() => import('./features/archives/admin/ExportGatePage.tsx').then((m) => ({ default: m.ExportGatePage })));
const SupportPage = lazy(() => import('./features/archives/admin/SupportPage.tsx').then((m) => ({ default: m.SupportPage })));
const PrivacyPage = lazy(() => import('./features/archives/admin/PrivacyPage.tsx').then((m) => ({ default: m.PrivacyPage })));
const CreditsPage = lazy(() => import('./features/archives/admin/CreditsPage.tsx').then((m) => ({ default: m.CreditsPage })));
const AdminAreaPage = lazy(() => import('./features/archives/admin/AdminAreaPage.tsx').then((m) => ({ default: m.AdminAreaPage })));
const TeamPage = lazy(() => import('./features/archives/TeamPage.tsx').then((m) => ({ default: m.TeamPage })));
const OperatorPage = lazy(() => import('./features/archives/OperatorPage.tsx').then((m) => ({ default: m.OperatorPage })));
const NavMatrixPage = lazy(() => import('./features/archives/admin/NavMatrixPage.tsx').then((m) => ({ default: m.NavMatrixPage })));
const ComparePage = lazy(() => import('./features/archives/ComparePage.tsx').then((m) => ({ default: m.ComparePage })));
const PublicShare = lazy(() => import('./pages/share.tsx').then((m) => ({ default: m.PublicShare })));
const A = {
  roles: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.RolesPage }))),
  members: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.MembersPage }))),
  requests: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.RequestsPage }))),
  audit: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.AuditPage }))),
  who: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.WhoCanLookPage }))),
};

function Routes(): ReactNode {
  const { path } = useRoute();
  const at = (p: string): Record<string, string> | null => match(p, path);
  let m: Record<string, string> | null;
  if (path === '/' || path === '/app') return <Redirect to="/app/home" />;
  if (path === '/app/home') return <HomePage />;
  if (path === '/app/add') return <AddPage />;
  if (path === '/app/settings') return <SettingsBoard />;
  if ((m = at('/app/area/:area'))) return <AreaPage area={m.area ?? ''} />;
  if (path === '/app/features') return <AllFeatures />;
  if ((m = at('/app/tools/:n')) && /^\d{1,3}$/.test(m.n ?? ''))
    return <FeatureBoard n={Number(m.n)} fallback={<FeaturePage n={Number(m.n)} />} />;
  if ((m = at('/app/files/:id'))) return <FileBoardPage id={m.id ?? ''} />;
  if (path === '/studio/collections') return <CollectionsPage />;
  if (path === '/studio/reading-room') return <ReadingRoomPage />;
  if (path === '/admin/access-rules') return <AccessRulesPage />;
  if ((m = at('/studio/collections/:id/compare'))) return <ComparePage id={m.id ?? ''} />;
  if ((m = at('/studio/collections/:id'))) return <CollectionPage id={m.id ?? ''} />;
  if (path === '/admin/users') return <AdminAreaPage section="users" />;
  if (path === '/admin/audit') return <AdminAreaPage section="audit" />;
  if (path === '/admin/usage') return <AdminAreaPage section="usage" />;
  if (path === '/studio/team') return <TeamPage />;
  if (path === '/operator') return <OperatorPage />;
  if (path === '/admin/navigation') return <NavMatrixPage />;
  if (path === '/admin/credits-by-role') return <CreditsPage />;
  if (path === '/admin/roles') return <RolesPage />;
  if (path === '/admin/roles/new') return <CustomRolePage />;
  if (path === '/admin/users/invite') return <PeoplePage />;
  if (path === '/admin/sharing') return <SharingPage />;
  if (path === '/admin/approvals/workflows') return <WorkflowsPage />;
  if (path === '/studio/review/approvals') return <QueuePage />;
  if (path === '/admin/requests') return <RequestsPage />;
  if (path === '/admin/audit/events') return <AuditPage />;
  if (path === '/admin/sessions') return <SessionsPage />;
  if (path === '/admin/api-keys') return <KeysPage />;
  if (path === '/admin/export-gate') return <ExportGatePage />;
  if (path === '/admin/support-access') return <SupportPage />;
  if (path === '/admin/privacy-rules') return <PrivacyPage />;
  if (path === '/admin/who-can-look') return <A.who />;
  for (const [pattern, id, shell] of BOARD_ROUTES) if (shell === 'side' && at(pattern)) return <BoardPage id={id} />;
  if ((m = at('/boards/:id')) && /^S\d{1,2}-\d{2}$/.test(m.id ?? '')) return <BoardPage id={m.id ?? ''} />;
  return <NotFound />;
}
const Redirect = ({ to }: { to: string }): ReactNode => {
  useEffect(() => navigate(to, true), [to]);
  return <Skeleton rows={2} />;
};

/** The pages that explain the sign-in (first run, who lands where, the motion sheets) have no menus and open to anyone: they are only sample words. */
const bareBoard = (path: string): string | undefined =>
  BOARD_ROUTES.find(([p, id, sh]) => sh === 'bare' && /^(S3-|S1-03$|S2-06$|S2-08$|S4-3[56]$)/.test(id) && match(p, path))?.[1];
const PUBLIC_PAGES = ['/pricing', '/signin', '/signin/sso', '/signin/social', '/signup', '/signup/organisation', '/forgot', '/guest'];

function Gate(): ReactNode {
  const { state } = useSession();
  const { path } = useRoute();
  const publicShare = match('/s/:token', path);
  useEffect(() => {
    document.title = 'ACTIGEN';
  }, []);
  // The reviewers' kit page. The server does not serve it in production, so there it never opens.
  if (path === '/dev/kit')
    return (
      <RouteFrame name="the design kit" resetKey={path}>
        <DevKitPage />
      </RouteFrame>
    );
  if (publicShare)
    return (
      <Suspense fallback={<SessionLoading />}>
        <PublicShare token={publicShare.token ?? ''} />
      </Suspense>
    );
  if (state.status === 'loading') return <SessionLoading />;
  if (state.status === 'broken')
    return (
      <main className="auth">
        <ErrorState error={state.error} onRetry={() => window.location.reload()} />
      </main>
    );
  if (state.status === 'out') {
    const inv = match('/invite/:token', path);
    const rst = match('/reset/:token', path);
    if (inv) return <Invite token={inv.token ?? ''} />;
    if (rst) return <Reset token={rst.token ?? ''} />;
    if (path === '/') return <Landing />;
    if (path === '/pricing') return <PricingPage />;
    if (path === '/forgot') return <Forgot />;
    if (path === '/guest') return <Guest />;
    if (path === '/signin') return <SignIn />;
    if (path === '/signin/sso') return <Sso />;
    if (path === '/signin/social') return <SocialStep />;
    if (path === '/signup') return <SignUp org={false} />;
    if (path === '/signup/organisation') return <SignUp org />;
    const open = bareBoard(path);
    if (open) return <OpenPage id={open} />;
    return <Redirect to={`/signin${path !== '/app/home' ? `?next=${encodeURIComponent(path)}` : ''}`} />;
  }
  const me = state.me;
  if (me.stage === 'mfa') return me.mfa.enabled ? <MfaCode /> : <MfaEnrol />;
  if (me.mustChange) return <ChangePassword forced />;
  if (me.roleKind === 'support' && !me.spaceId)
    // Platform staff with no pass can open only the platform page (S5-29) or pick a space they hold a pass for.
    return path === '/operator' ? (
      <Shell>
        <RouteFrame name="the platform page" resetKey={path}>
          <OperatorPage />
        </RouteFrame>
      </Shell>
    ) : (
      <SpacePicker />
    );
  if (PUBLIC_PAGES.includes(path)) return <Redirect to="/app/home" />;
  if (path === '/welcome')
    return me.accountType === 'archives' ? (
      <RouteFrame name="the first steps" resetKey={path}>
        <FirstRunArchives />
      </RouteFrame>
    ) : (
      <FirstRun />
    );
  const open = bareBoard(path);
  if (open) return <OpenPage id={open} />;
  return (
    <Shell>
      <RouteFrame name="this page" resetKey={path}>
        <Routes />
      </RouteFrame>
    </Shell>
  );
}
export function App(): ReactNode {
  return (
    <SessionProvider>
      <ToastHost>
        <Gate />
      </ToastHost>
    </SessionProvider>
  );
}
