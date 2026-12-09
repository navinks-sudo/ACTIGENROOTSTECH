import {
  Activity,
  AudioLines,
  BarChart3,
  Camera,
  Clock,
  CreditCard,
  FileText,
  FlaskConical,
  Flag,
  Home,
  Image,
  KeyRound,
  LayoutGrid,
  LifeBuoy,
  ListChecks,
  LogOut,
  Menu,
  Network,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Users,
  Video,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { admin } from '../../shared/contract/admin.ts';
import type { NavItem } from '../../shared/contract/auth.ts';
import { features } from '../../shared/contract/features.ts';
import { call } from './api.ts';
import { BreakGlassBanner } from './access.tsx';
import { label, t } from './messages.ts';
import { Link, navigate, useRoute } from './router.tsx';
import { useMe, useSession } from './session.tsx';
import { Blade, Button, Skeleton, useData } from './ui.tsx';

const Upload = lazy(() => import('./pages/upload.tsx').then((m) => ({ default: m.UploadPanel })));

const ICONS: Record<string, LucideIcon> = {
  'nav.home': Home,
  'nav.documents': FileText,
  'nav.photos': Image,
  'nav.videos': Video,
  'nav.audio': AudioLines,
  'nav.tree': Network,
  'nav.timelines': Clock,
  'nav.tools': Wrench,
  'nav.search': Search,
  'nav.share': Share2,
  'nav.credits': CreditCard,
  'nav.settings': Settings,
  'nav.features': LayoutGrid,
  'admin.roles': ShieldCheck,
  'admin.invite': Users,
  'admin.sharing': Share2,
  'admin.workflows': ListChecks,
  'admin.approvals': ListChecks,
  'admin.requests': Flag,
  'admin.audit': Activity,
  'admin.sessions': Camera,
  'admin.apikeys': KeyRound,
  'admin.exportgate': ShieldCheck,
  'admin.support': LifeBuoy,
  'admin.privacy': ShieldCheck,
  'admin.credits': BarChart3,
};
const iconFor = (k: string): LucideIcon => ICONS[k] ?? FlaskConical;

function NavLinks({ items, onPick }: { items: NavItem[]; onPick?: () => void }): ReactNode {
  const { path } = useRoute();
  const groups: ['main' | 'yours' | 'admin', string][] = [
    ['main', ''],
    ['yours', t('nav.yours')],
    ['admin', t('nav.admin')],
  ];
  return (
    <>
      {groups.map(([g, title]) => {
        const list = items.filter((i) => i.group === g);
        if (!list.length) return null;
        return (
          <div key={g} role="group" aria-label={title || t('nav.main')}>
            {title ? <h6>{title}</h6> : null}
            {list.map((i) => {
              const I = iconFor(i.key);
              return (
                <Link
                  key={i.key}
                  to={i.to}
                  className="navlink"
                  aria-label={label(i.key)}
                  aria-current={path === i.to || (i.to.length > 8 && path.startsWith(i.to + '/')) ? 'page' : undefined}
                  onClick={onPick}
                >
                  <I size={18} aria-hidden />
                  <span className="t">{label(i.key)}</span>
                  {i.count !== undefined ? <span className="n">{i.count}</span> : null}
                </Link>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

export function Shell({ children }: { children: ReactNode }): ReactNode {
  const me = useMe();
  const { signOut, enterSpace } = useSession();
  const { path } = useRoute();
  const [add, setAdd] = useState(false);
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const canSearch = me.nav.some((n) => n.key === 'nav.search');
  const canCredits = me.nav.some((n) => n.key === 'nav.credits');
  // The "Add anything" button is shown only if the server would let this person add something.
  const up = useData(() => call(features.detail, {}, { n: 1 }).catch(() => null), me.role + (me.spaceId ?? ''));
  const canAdd = up.data !== null && up.data.can.run !== 'deny';
  const rail = me.accountType !== null && me.accountType !== 'individual';
  useEffect(() => {
    document.getElementById('page-title')?.focus({ preventScroll: true });
    setMenu(false);
    setDrawer(false);
  }, [path]);
  const submit = (e: React.SyntheticEvent): void => {
    e.preventDefault();
    if (q.trim().length >= 2) navigate(`/app/search?q=${encodeURIComponent(q.trim())}`);
  };
  const initials = me.name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className={`shell${rail ? ' shell--rail' : ''}`}>
      <a className="skip" href="#main">
        {t('shell.skip')}
      </a>
      <nav className="side" aria-label={t('shell.nav')}>
        <Link to="/app/home" className="logo" aria-label={t('shell.home')}>
          <img src={rail ? '/brand/actigen-symbol.png' : '/brand/actigen-logo.png'} alt="ACTIGEN" />
        </Link>
        <NavLinks items={me.nav} />
      </nav>
      <header className="top">
        {canSearch ? (
          <form onSubmit={submit} role="search">
            <Search size={16} aria-hidden />
            <input
              className="inp"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('shell.search')}
              aria-label={t('shell.search')}
              maxLength={100}
            />
          </form>
        ) : (
          <div className="grow" />
        )}
        <div className="grow" />
        {me.sample ? <span className="pill pill--mut">{t('shell.sample')}</span> : null}
        {canCredits && me.balance ? (
          <Link to="/app/credits" className="pill pill--teal" aria-label={t('shell.credits', { n: me.balance.available })}>
            {t('shell.credits', { n: me.balance.available })}
          </Link>
        ) : null}
        {canAdd ? (
          <Button kind="primary" icon={Plus} onClick={() => setAdd(true)}>
            {t('shell.add')}
          </Button>
        ) : null}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="avatar"
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={t('shell.account', { name: me.name })}
            onClick={() => setMenu((v) => !v)}
          >
            {initials}
          </button>
          {menu ? (
            <div className="menu" role="menu">
              <div style={{ padding: '4px 8px' }}>
                <b>{me.name}</b>
                <p className="mut sm">
                  {me.roleLabel} · {me.spaceName}
                </p>
              </div>
              {me.roleKind === 'support' ? (
                <Button kind="quiet" onClick={() => void enterSpace(null)}>
                  {t('support.leave')}
                </Button>
              ) : null}
              <Link to="/app/settings" className="btn btn--quiet">
                <Settings size={16} aria-hidden />
                {t('nav.settings')}
              </Link>
              <Button kind="quiet" icon={LogOut} onClick={() => void signOut()}>
                {t('shell.signOut')}
              </Button>
            </div>
          ) : null}
        </div>
      </header>
      <main id="main" className="main">
        {me.roleKind === 'support' ? (
          <div style={{ marginBottom: 16 }}>
            <SupportBanner />
          </div>
        ) : null}
        {children}
      </main>
      {me.sample ? <div className="sample-tag">{t('shell.sampleContent')}</div> : null}
      <nav className="tabbar" aria-label={t('shell.tabs')}>
        <Link to="/app/home" aria-current={path === '/app/home' ? 'page' : undefined}>
          <Home size={20} aria-hidden />
          {t('nav.home')}
        </Link>
        {canAdd ? (
          <button type="button" onClick={() => setAdd(true)}>
            <Plus size={20} aria-hidden />
            {t('shell.addShort')}
          </button>
        ) : (
          <Link to="/app/features">
            <LayoutGrid size={20} aria-hidden />
            {t('nav.features')}
          </Link>
        )}
        {canSearch ? (
          <Link to="/app/search" aria-current={path === '/app/search' ? 'page' : undefined}>
            <Search size={20} aria-hidden />
            {t('nav.search')}
          </Link>
        ) : (
          <Link to="/app/settings">
            <Settings size={20} aria-hidden />
            {t('nav.settings')}
          </Link>
        )}
        <Link to="/app/features" aria-current={path === '/app/features' ? 'page' : undefined}>
          <LayoutGrid size={20} aria-hidden />
          {t('nav.features')}
        </Link>
        <button type="button" onClick={() => setDrawer(true)}>
          <Menu size={20} aria-hidden />
          {t('shell.menu')}
        </button>
      </nav>
      {add ? (
        <Blade title={t('shell.add')} onClose={() => setAdd(false)}>
          <Suspense fallback={<Skeleton />}>
            <Upload onDone={() => undefined} />
          </Suspense>
        </Blade>
      ) : null}
      {drawer ? (
        <Blade title={t('shell.menu')} onClose={() => setDrawer(false)}>
          <nav aria-label={t('shell.nav')} className="stack">
            <NavLinks items={me.nav} onPick={() => setDrawer(false)} />
            <Button icon={LogOut} onClick={() => void signOut()}>
              {t('shell.signOut')}
            </Button>
          </nav>
        </Blade>
      ) : null}
    </div>
  );
}

function SupportBanner(): ReactNode {
  const me = useMe();
  const { enterSpace } = useSession();
  const q = useData(() => call(admin.supportSpaces), me.spaceId ?? '');
  const until = q.data?.spaces.find((s) => s.id === me.spaceId)?.until ?? null;
  return <BreakGlassBanner until={until} onEnd={() => void enterSpace(null)} />;
}
