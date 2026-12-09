import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { ChangePassword, Forgot, Guest, Invite, MfaCode, MfaEnrol, NotFound, Reset, SignIn, SpacePicker } from './pages/auth.tsx';
import { AllFeatures, AreaPage, HomePage } from './pages/home.tsx';
import { FeaturePage } from './pages/feature.tsx';
import { navigate, match, useRoute } from './router.tsx';
import { SessionLoading, SessionProvider, useSession } from './session.tsx';
import { Shell } from './shell.tsx';
import { ErrorState, Skeleton, ToastHost } from './ui.tsx';

const Library = lazy(() => import('./pages/library.tsx').then((m) => ({ default: m.FilePage })));
const Person = lazy(() => import('./pages/people.tsx').then((m) => ({ default: m.PersonPage })));
const Settings = lazy(() => import('./pages/account.tsx').then((m) => ({ default: m.SettingsPage })));
const PublicShare = lazy(() => import('./pages/share.tsx').then((m) => ({ default: m.PublicShare })));
const A = {
  roles: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.RolesPage }))),
  members: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.MembersPage }))),
  sharing: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.SharingPage }))),
  workflows: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.WorkflowsPage }))),
  approvals: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.ApprovalsPage }))),
  requests: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.RequestsPage }))),
  audit: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.AuditPage }))),
  sessions: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.SessionsPage }))),
  keys: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.ApiKeysPage }))),
  gate: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.ExportGatePage }))),
  support: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.SupportPage }))),
  privacy: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.PrivacyRulesPage }))),
  who: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.WhoCanLookPage }))),
  credits: lazy(() => import('./pages/admin.tsx').then((m) => ({ default: m.CreditsPage }))),
};

function Routes(): ReactNode {
  const { path, query } = useRoute();
  const at = (p: string): Record<string, string> | null => match(p, path);
  let m: Record<string, string> | null;
  if (path === '/' || path === '/app') return <Redirect to="/app/home" />;
  if (path === '/app/home') return <HomePage />;
  if ((m = at('/app/area/:area'))) return <AreaPage area={m.area ?? ''} />;
  if (path === '/app/features') return <AllFeatures />;
  if ((m = at('/app/tools/:n')) && /^\d{1,3}$/.test(m.n ?? '')) return <FeaturePage n={Number(m.n)} />;
  if ((m = at('/app/files/:id'))) return <Library id={m.id ?? ''} />;
  if ((m = at('/app/people/:id'))) return <Person id={m.id ?? ''} />;
  if (path === '/app/search')
    return <Redirect to={`/app/tools/96${query.get('q') ? `?q=${encodeURIComponent(query.get('q') ?? '')}` : ''}`} />;
  if (path === '/app/share') return <Redirect to="/app/tools/142" />;
  if (path === '/app/settings') return <Settings />;
  if (path === '/app/credits' || path === '/admin/credits-by-role') return <A.credits />;
  if (path === '/admin/roles') return <A.roles />;
  if (path === '/admin/users/invite') return <A.members />;
  if (path === '/admin/sharing') return <A.sharing />;
  if (path === '/admin/approvals/workflows') return <A.workflows />;
  if (path === '/studio/review/approvals') return <A.approvals />;
  if (path === '/admin/requests') return <A.requests />;
  if (path === '/admin/audit/events') return <A.audit />;
  if (path === '/admin/sessions') return <A.sessions />;
  if (path === '/admin/api-keys') return <A.keys />;
  if (path === '/admin/export-gate') return <A.gate />;
  if (path === '/admin/support-access') return <A.support />;
  if (path === '/admin/privacy-rules') return <A.privacy />;
  if (path === '/admin/who-can-look') return <A.who />;
  return <NotFound />;
}
const Redirect = ({ to }: { to: string }): ReactNode => {
  useEffect(() => navigate(to, true), [to]);
  return <Skeleton rows={2} />;
};

function Gate(): ReactNode {
  const { state } = useSession();
  const { path } = useRoute();
  const publicShare = match('/s/:token', path);
  useEffect(() => {
    document.title = 'ACTIGEN';
  }, []);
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
    if (path === '/forgot') return <Forgot />;
    if (path === '/guest') return <Guest />;
    if (path === '/signin') return <SignIn />;
    return <Redirect to={`/signin${path !== '/' && path !== '/app/home' ? `?next=${encodeURIComponent(path)}` : ''}`} />;
  }
  const me = state.me;
  if (me.stage === 'mfa') return me.mfa.enabled ? <MfaCode /> : <MfaEnrol />;
  if (me.mustChange) return <ChangePassword forced />;
  if (me.roleKind === 'support' && !me.spaceId) return <SpacePicker />;
  if (path === '/signin' || path === '/forgot' || path === '/guest') return <Redirect to="/app/home" />;
  return (
    <Shell>
      <Suspense fallback={<Skeleton rows={5} />}>
        <Routes />
      </Suspense>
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
