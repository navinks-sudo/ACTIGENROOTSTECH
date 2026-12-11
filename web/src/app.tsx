import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { ChangePassword, Guest, Invite, MfaEnrol, NotFound, Reset, SpacePicker } from './pages/auth.tsx';
import { ConfirmEmail, Forgot, MfaCode, PricingPage, OpenPage, SignIn, SignUp, Sso, Verify } from './pages/authBoards.tsx';
import { DevMail } from './pages/devMail.tsx';
import { AllFeatures, AreaPage } from './pages/home.tsx';
import { Landing } from './pages/landing.tsx';
import { FirstRun, SocialStep } from './pages/socialStep.tsx';
import { BoardPage } from './pages/board.tsx';
import { BOARD_ROUTES } from './boardRoutes.ts';
import { TOOL_BOARDS } from './features/toolboards/boards.ts';
import { navigate, match, useRoute } from './router.tsx';
import { SessionLoading, SessionProvider, useMe, useSession } from './session.tsx';
import { RouteFrame } from './features/RouteFrame.tsx';
import { hasMenu } from './shell/access.ts';
import { personRoute } from './features/person/route.tsx';
import { rootsRoute } from './features/roots/routes.tsx';
import { ownToolPage } from './features/spacetools/routes.tsx';
import { isStudioPath } from './features/studio/index.ts';
import { Celebrate } from './motion/Celebrate.tsx';
import { Shell } from './shell.tsx';
import { ErrorState, Skeleton, ToastHost } from './ui.tsx';

const AddPage = lazy(() => import('./features/add/AddPage.tsx').then((m) => ({ default: m.AddPage })));
const RecordPage = lazy(() => import('./features/record/index.ts').then((m) => ({ default: m.RecordPage })));
const FilesPage = lazy(() => import('./features/files/FilesPage.tsx').then((m) => ({ default: m.FilesPage })));
const AlbumsPage = lazy(() => import('./features/photos/AlbumPages.tsx').then((m) => ({ default: m.AlbumsPage })));
const AlbumPage = lazy(() => import('./features/photos/AlbumPages.tsx').then((m) => ({ default: m.AlbumPage })));
const PeoplePage = lazy(() => import('./features/people/PeoplePage.tsx').then((m) => ({ default: m.PeoplePage })));
const FamilyAddPage = lazy(() => import('./features/family/AddPage.tsx').then((m) => ({ default: m.AddPage })));
const TimelinesPage = lazy(() => import('./features/timelines/TimelinesPage.tsx').then((m) => ({ default: m.TimelinesPage })));
const SearchPage = lazy(() => import('./features/search/SearchPage.tsx').then((m) => ({ default: m.SearchPage })));
const AskPage = lazy(() => import('./features/ask/AskPage.tsx').then((m) => ({ default: m.AskPage })));
const SharingPage = lazy(() => import('./features/sharing/SharingPage.tsx').then((m) => ({ default: m.SharingPage })));
const FeaturesPage = lazy(() => import('./features/plan/FeaturesPage.tsx').then((m) => ({ default: m.FeaturesPage })));
const PlanPage = lazy(() => import('./features/plan/PlanPage.tsx').then((m) => ({ default: m.PlanPage })));
const ToolsPage = lazy(() => import('./features/tools/ToolsPage.tsx').then((m) => ({ default: m.ToolsPage })));
const NoticesPage = lazy(() => import('./features/notices/NoticesPage.tsx').then((m) => ({ default: m.NoticesPage })));
const ToolBoard = lazy(() => import('./features/toolboards/ToolBoard.tsx').then((m) => ({ default: m.ToolBoard })));
const WhoCanLookPage = lazy(() => import('./features/space/WhoCanLookPage.tsx').then((m) => ({ default: m.WhoCanLookPage })));
const RequestAccessPage = lazy(() => import('./features/space/RequestAccessPage.tsx').then((m) => ({ default: m.RequestAccessPage })));
const HelpPage = lazy(() => import('./features/help/HelpPage.tsx').then((m) => ({ default: m.HelpPage })));
const HelpCorner = lazy(() => import('./features/help/HelpPage.tsx').then((m) => ({ default: m.HelpCorner })));
const CreditsPage = lazy(() => import('./features/credits/CreditsPage.tsx').then((m) => ({ default: m.CreditsPage })));
const SettingsRoute = lazy(() => import('./features/settings/SettingsPage.tsx').then((m) => ({ default: m.SettingsRoute })));
const FamilyToolPage = lazy(() =>
  import('./features/studio/feature/StudioFeaturePage.tsx').then((m) => ({ default: m.StudioFeaturePage })),
);
const HomePage = lazy(() => import('./features/home/HomePage.tsx').then((m) => ({ default: m.HomePage })));
const DevKitPage = lazy(() => import('./features/devkit/DevKitPage.tsx').then((m) => ({ default: m.DevKitPage })));
const SamplesReviewPage = lazy(() =>
  import('./features/samples/review/SamplesReviewPage.tsx').then((m) => ({ default: m.SamplesReviewPage })),
);
const CollectionPage = lazy(() => import('./features/archives/CollectionPage.tsx').then((m) => ({ default: m.CollectionPage })));
const CollectionsPage = lazy(() => import('./features/archives/CollectionsPage.tsx').then((m) => ({ default: m.CollectionsPage })));
const ReadingRoomPage = lazy(() => import('./features/archives/ReadingRoomPage.tsx').then((m) => ({ default: m.ReadingRoomPage })));
const AccessRulesPage = lazy(() => import('./features/archives/AccessRulesPage.tsx').then((m) => ({ default: m.AccessRulesPage })));
const FirstRunArchives = lazy(() => import('./features/archives/FirstRunArchives.tsx').then((m) => ({ default: m.FirstRunArchives })));
const FirstRunEnterprise = lazy(() =>
  import('./features/studio/firstrun/FirstRunEnterprise.tsx').then((m) => ({ default: m.FirstRunEnterprise })),
);
const RolesPage = lazy(() => import('./features/archives/admin/RolesPage.tsx').then((m) => ({ default: m.RolesPage })));
const CustomRolePage = lazy(() => import('./features/archives/admin/CustomRolePage.tsx').then((m) => ({ default: m.CustomRolePage })));
const AdminPeoplePage = lazy(() => import('./features/archives/admin/PeoplePage.tsx').then((m) => ({ default: m.PeoplePage })));
const AuditPage = lazy(() => import('./features/archives/admin/AuditPage.tsx').then((m) => ({ default: m.AuditPage })));
const RequestsPage = lazy(() => import('./features/archives/admin/RequestsPage.tsx').then((m) => ({ default: m.RequestsPage })));
const WorkflowsPage = lazy(() => import('./features/archives/admin/WorkflowsPage.tsx').then((m) => ({ default: m.WorkflowsPage })));
const QueuePage = lazy(() => import('./features/archives/admin/QueuePage.tsx').then((m) => ({ default: m.QueuePage })));
const AdminSharingPage = lazy(() => import('./features/archives/admin/SharingPage.tsx').then((m) => ({ default: m.SharingPage })));
const SessionsPage = lazy(() => import('./features/archives/admin/SessionsPage.tsx').then((m) => ({ default: m.SessionsPage })));
const KeysPage = lazy(() => import('./features/archives/admin/KeysPage.tsx').then((m) => ({ default: m.KeysPage })));
const ExportGatePage = lazy(() => import('./features/archives/admin/ExportGatePage.tsx').then((m) => ({ default: m.ExportGatePage })));
const SupportPage = lazy(() => import('./features/archives/admin/SupportPage.tsx').then((m) => ({ default: m.SupportPage })));
const PrivacyPage = lazy(() => import('./features/archives/admin/PrivacyPage.tsx').then((m) => ({ default: m.PrivacyPage })));
const AdminCreditsPage = lazy(() => import('./features/archives/admin/CreditsPage.tsx').then((m) => ({ default: m.CreditsPage })));
const AdminAreaPage = lazy(() => import('./features/archives/admin/AdminAreaPage.tsx').then((m) => ({ default: m.AdminAreaPage })));
const TeamPage = lazy(() => import('./features/archives/TeamPage.tsx').then((m) => ({ default: m.TeamPage })));
const OperatorPage = lazy(() => import('./features/archives/OperatorPage.tsx').then((m) => ({ default: m.OperatorPage })));
const NavMatrixPage = lazy(() => import('./features/archives/admin/NavMatrixPage.tsx').then((m) => ({ default: m.NavMatrixPage })));
const ComparePage = lazy(() => import('./features/archives/ComparePage.tsx').then((m) => ({ default: m.ComparePage })));
const StudioApp = lazy(() => import('./features/studio/StudioApp.tsx').then((m) => ({ default: m.StudioApp })));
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
  const me = useMe();
  const at = (p: string): Record<string, string> | null => match(p, path);
  let m: Record<string, string> | null;
  if (path === '/' || path === '/app') return <Redirect to="/app/home" />;
  // The Roots pages belong to an Individual account; other accounts keep the boards these addresses had before.
  const roots = me.accountType === 'individual' ? rootsRoute(path) : null;
  if (roots) return roots;
  const person = me.accountType === 'individual' ? personRoute(path) : null;
  if (person) return person;
  // An organisation or an archive sees a person in the Studio, with the evidence for each fact and link.
  if (me.accountType !== 'individual' && ((m = at('/app/people/:id')) || (m = at('/app/people/:id/:tab'))))
    return <Redirect to={`/studio/people/${m.id ?? ''}/evidence`} />;
  if (path === '/app/home') return <HomePage />;
  if (path === '/app/add') return <AddPage />;
  if (path === '/app/library') return <FilesPage area="documents" />;
  if (path === '/app/photos') return <FilesPage area="photos" />;
  if (path === '/app/videos') return <FilesPage area="videos" />;
  if (path === '/app/audio') return <FilesPage area="audio" />;
  if (path === '/app/albums/split') return <AlbumsPage />;
  if ((m = at('/app/albums/:id'))) return <AlbumPage id={m.id ?? ''} />;
  if (path === '/app/tree') return <PeoplePage />;
  if (path === '/app/tree/add') return <FamilyAddPage />;
  if (path === '/app/history') return <TimelinesPage />;
  if (path === '/app/search') return <SearchPage />;
  if (path === '/app/ask') return <AskPage />;
  if (path === '/app/share') return <SharingPage />;
  if (path === '/app/tools') return <ToolsPage />;
  if (path === '/app/notifications') return <NoticesPage />;
  if (path === '/app/space/who-can-look') return <WhoCanLookPage />;
  if ((m = at('/app/request-access/:item'))) return <RequestAccessPage item={m.item ?? ''} />;
  if (path === '/app/credits') return <CreditsPage />;
  if (path === '/app/help') return <HelpPage />;
  if (path === '/app/settings') return <SettingsRoute />;
  if ((m = at('/app/area/:area'))) return <AreaPage area={m.area ?? ''} />;
  if (path === '/app/plan') return me.accountType === 'individual' && hasMenu(me, '/app/plan') ? <PlanPage /> : <NotFound />;
  if (path === '/app/features') return me.accountType === 'individual' ? <FeaturesPage /> : <AllFeatures />;
  if ((m = at('/app/tools/:n')) && /^\d{1,3}$/.test(m.n ?? '')) return <FeaturePageFor n={Number(m.n)} />;
  if ((m = at('/app/files/:id')))
    return me.accountType === 'individual' ? <RecordPage id={m.id ?? ''} /> : <Redirect to={`/studio/files/${m.id ?? ''}/read`} />;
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
  if (path === '/admin/credits-by-role') return <AdminCreditsPage />;
  if (path === '/admin/roles') return <RolesPage />;
  if (path === '/admin/roles/new') return <CustomRolePage />;
  if (path === '/admin/users/invite') return <AdminPeoplePage />;
  if (path === '/admin/sharing') return <AdminSharingPage />;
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
  for (const [pattern, id, shell] of BOARD_ROUTES) {
    if (shell !== 'side' || !(m = at(pattern))) continue;
    return TOOL_BOARDS[id] ? <ToolBoard board={id} fileId={m.id} /> : <BoardPage id={id} />;
  }
  if ((m = at('/boards/:id')) && /^S\d{1,2}-\d{2}$/.test(m.id ?? '')) return <BoardPage id={m.id ?? ''} />;
  return <NotFound />;
}
/** A feature's own page: its own screen if it has one, otherwise the step-by-step tool page (the Studio's, for an organisation or an archive). */
function FeaturePageFor({ n }: { n: number }): ReactNode {
  const me = useMe();
  const own = ownToolPage(n);
  if (own) return own;
  // An organisation or an archive opens the working Studio page of the feature, not the drawing of it.
  if (me.accountType !== 'individual') return <Redirect to={`/studio/tools/${n}`} />;
  // A family account gets the same step-by-step tool page as the Studio, in its own app and words.
  return <FamilyToolPage params={{ n: String(n) }} series="S12" />;
}
const Redirect = ({ to }: { to: string }): ReactNode => {
  useEffect(() => navigate(to, true), [to]);
  return <Skeleton rows={2} />;
};

/** Canvas addresses of Studio pages that live at another address in the app: each opens the working page. */
const MOVED: [string, (p: Record<string, string>) => string][] = [
  ['/studio/files/:id/apply', (p) => `/studio/files/${p.id ?? ''}/edit`],
  ['/studio/files/:id/export', (p) => `/studio/files/${p.id ?? ''}/read`],
  ['/studio/cemeteries/:id', (p) => `/studio/projects/${p.id ?? ''}/stones`],
  ['/studio/headstones/:id', (p) => `/studio/stones/${p.id ?? ''}/edit`],
  ['/studio/headstones/:id/text', (p) => `/studio/stones/${p.id ?? ''}/transcription`],
  ['/admin/connections', () => '/studio/connections'],
  ['/studio/files/:id/tools', (p) => `/studio/files/${p.id ?? ''}/restoration`],
  ['/studio/audio/:id/repair', (p) => `/studio/audio/${p.id ?? ''}`],
  ['/studio/review/claims', () => '/studio/claims'],
  ['/admin/rules', () => '/studio/rules'],
];
const movedTo = (path: string): string | undefined => {
  for (const [pattern, to] of MOVED) {
    const p = match(pattern, path);
    if (p) return to(p);
  }
  return undefined;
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
  if (path === '/dev/samples')
    return (
      <RouteFrame name="the prepared results page" resetKey={path}>
        <SamplesReviewPage />
      </RouteFrame>
    );
  // The local mailbox (the server refuses it outside local and test runs), and the two e-mail links, which work signed in or not.
  if (path === '/dev/mail') return <DevMail />;
  const verify = match('/verify/:token', path);
  if (verify) return <Verify token={verify.token ?? ''} />;
  const newEmail = match('/email/:token', path);
  if (newEmail) return <ConfirmEmail token={newEmail.token ?? ''} />;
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
    // The second sign-in step opens by itself in the middle of a sign-in; on its own it starts at the sign-in page.
    if (path === '/signin/code') return <Redirect to="/signin" />;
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
  if (PUBLIC_PAGES.includes(path) || path === '/signin/code') return <Redirect to="/app/home" />;
  const moved = me.accountType === 'individual' ? undefined : movedTo(path);
  if (moved) return <Redirect to={moved} />;
  if (path === '/welcome')
    return (
      <>
        {me.accountType === 'archives' ? (
          <RouteFrame name="the first steps" resetKey={path}>
            <FirstRunArchives />
          </RouteFrame>
        ) : me.accountType === 'enterprise' ? (
          <RouteFrame name="the first steps" resetKey={path}>
            <FirstRunEnterprise />
          </RouteFrame>
        ) : (
          <>
            <FirstRun />
            {/* a confirmed account is a real milestone; the Studio and archives stay calm */}
            <Celebrate once={`welcome-${me.id}`} />
          </>
        )}
        <Suspense fallback={null}>
          <HelpCorner />
        </Suspense>
      </>
    );
  const open = bareBoard(path);
  if (open) return <OpenPage id={open} />;
  // An organisation's people work in the Studio: its first page is the project list, and its own pages have their own frame.
  if (me.accountType === 'enterprise' && (path === '/' || path === '/app' || path === '/app/home'))
    return <Redirect to="/studio/projects" />;
  if (me.accountType !== 'individual') {
    // A typed Studio address with no page (or a trailing slash) opens the first Studio page, never the family frame.
    if (path === '/studio' || path === '/studio/')
      return <Redirect to={me.accountType === 'archives' ? '/studio/collections' : '/studio/projects'} />;
    if (path.length > 1 && path.endsWith('/')) return <Redirect to={path.replace(/\/+$/, '')} />;
  }
  // Archives work in the same Studio pages as an organisation (people and faces, research, reading a file); their own collection pages stay below.
  if (me.accountType !== 'individual' && isStudioPath(path))
    return (
      <RouteFrame name="the Studio" resetKey={path}>
        <StudioApp />
      </RouteFrame>
    );
  // Every other page of an organisation or an archive (areas, search, settings, admin, a missing address) sits in the same Studio frame.
  if (me.accountType !== 'individual')
    return (
      <RouteFrame name="the Studio" resetKey={path}>
        <StudioApp>
          {/* the shared page styles (cards, fields, tables) of these pages apply inside .fr */}
          <div className="fr">
            <Routes />
          </div>
        </StudioApp>
      </RouteFrame>
    );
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
