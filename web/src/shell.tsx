import { LifeBuoy, LogOut, Moon, Settings as SettingsIcon, Sun } from 'lucide-react';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { admin } from '../../shared/contract/admin.ts';
import { notices } from '../../shared/contract/home.ts';
import type { NavItem } from '../../shared/contract/auth.ts';
import { call } from './api.ts';
import { BreakGlassBanner } from './access.tsx';
import { FrameCtx, NO_FRAME, parseStyle, type Frame } from './canvasView.tsx';
import { Icon } from './Icon.tsx';
import { duration, exitMs } from './lib/motion.ts';
import { usePresence } from './motion/hooks.ts';
import { hasMenu, inRootsShell } from './shell/access.ts';
import './shell/dark.css';
import island from './shell/Island.module.css';
import { RootsBar } from './shell/RootsBar.tsx';
import { useTheme } from './shell/theme.ts';
import { TrialMeter } from './shell/TrialMeter.tsx';
import { useBrand } from './features/spacetools/useBrand.ts';
import { cssVars } from './ui/cssVars.ts';
import { label, t } from './messages.ts';
import { Link, navigate, useRoute } from './router.tsx';
import { useLevel, useMe, useSession } from './session.tsx';
import { Button, useData } from './ui.tsx';

/** One icon per menu item, from the canvas icon set. */
const ICON_FOR: Record<string, string> = {
  'nav.home': 'home',
  'nav.documents': 'file',
  'nav.photos': 'image',
  'nav.videos': 'video',
  'nav.audio': 'mic',
  'nav.team': 'users',
  'nav.tree': 'tree',
  'nav.timelines': 'clock',
  'nav.tools': 'grid',
  'nav.toolbox': 'wand',
  'nav.search': 'search',
  'nav.searchShort': 'search',
  'nav.share': 'share',
  'nav.shareView': 'share',
  'nav.credits': 'card',
  'nav.settings': 'shield',
  'nav.features': 'grid',
  'nav.catalogue': 'grid',
  'nav.plan': 'card',
  'nav.research': 'book',
  'nav.profiles': 'user',
  'nav.stories': 'play',
  'nav.memoryfun': 'sparkle',
  'nav.lens': 'zoom',
  'nav.capture': 'upload',
  'nav.connect': 'link',
  'nav.check': 'check',
  'nav.people': 'face',
  'nav.history': 'history',
  'nav.collections': 'archive',
  'nav.readingroom': 'book',
  'admin.overview': 'users',
  'admin.roles': 'shield',
  'admin.invite': 'users',
  'admin.sharing': 'share',
  'admin.workflows': 'list',
  'admin.approvals': 'list',
  'admin.requests': 'flag',
  'admin.audit': 'history',
  'admin.sessions': 'pin',
  'admin.apikeys': 'key',
  'admin.exportgate': 'shield',
  'admin.support': 'lock',
  'admin.privacy': 'eyeoff',
  'admin.credits': 'bars',
};
/** The bottom bar on a phone uses the short names the canvas uses. */
const SHORT: Record<string, string> = { 'nav.photos': 'Photos', 'nav.searchShort': 'Search' };
/** The five phone tabs, chosen on purpose: the most used places first, then the rest of the menu in its own order. */
const TAB_FIRST = [
  'nav.home',
  'nav.photos',
  'nav.collections',
  'nav.tree',
  'nav.readingroom',
  'nav.search',
  'nav.searchShort',
  'nav.documents',
];
export function pickTabs(nav: readonly NavItem[]): NavItem[] {
  const main = nav.filter((n) => n.group !== 'admin');
  const first = TAB_FIRST.flatMap((k) => main.filter((n) => n.key === k));
  return [...first, ...main.filter((n) => !first.includes(n))].slice(0, 5);
}

function NavLinks({ items, account }: { items: NavItem[]; account: string | null }): ReactNode {
  const { path } = useRoute();
  const { frame } = useContext(FrameCtx);
  const groups: ['main' | 'yours' | 'admin', string][] = [
    ['main', ''],
    ['yours', t('nav.yours')],
    ['admin', t('nav.admin')],
  ];
  // Two menu items can match one address (/admin/users and /admin/users/invite): only the longest one is marked.
  const hit = (to: string): boolean => path === to || (to.length > 8 && path.startsWith(to + '/'));
  const longest = items.filter((i) => hit(i.to)).reduce((n, i) => Math.max(n, i.to.length), 0);
  return (
    <>
      {groups.map(([g, title]) => {
        const list = items.filter((i) => i.group === g);
        if (!list.length) return null;
        return (
          <div key={g} role="group" aria-label={title || t('nav.main')}>
            {title ? <div className="lbl">{title}</div> : null}
            {list.map((i) => {
              const on = frame.navOn ? label(i.key) === frame.navOn : hit(i.to) && i.to.length === longest;
              return (
                <Link
                  key={i.key}
                  to={i.to}
                  className={`nav${on ? ' on' : ''}`}
                  aria-current={on ? 'page' : undefined}
                  title={label(i.key, account)}
                >
                  <Icon name={ICON_FOR[i.key] ?? 'sparkle'} size={18} />
                  <span className="nav-t">{label(i.key, account)}</span>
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
  const [menu, setMenu] = useState(false);
  const [frame, setFrame] = useState<Frame>(NO_FRAME);
  const [q, setQ] = useState('');
  const th = useTheme();
  const roots = inRootsShell(me);
  const dark = roots && th.theme === 'dark';
  // The space's own brand (feature 158). Its colour is checked to be readable on the light pages only, so the dark theme keeps its own.
  const brand = useBrand(me.spaceId ?? '');
  const accent = brand.accent && !dark ? cssVars({ '--teal': brand.accent, '--teal2': brand.accent, '--teal3': brand.accent }) : undefined;
  const canSearch = me.nav.some((n) => n.key === 'nav.search' || n.key === 'nav.searchShort');
  const canCredits = me.nav.some((n) => n.key === 'nav.credits');
  // The "Add anything" button is shown only if the server would let this person add something.
  const level = useLevel();
  const canAdd = !['Hidden', 'View only', undefined].includes(level(1));
  const bell = useData(() => call(notices.list, { limit: 1, offset: 0 }).catch(() => null), `${me.id}-${path}`);
  // The Notifications screen says when it marks something read, so the dot on the bell goes at once.
  const { reload: reloadBell } = bell;
  useEffect(() => {
    window.addEventListener('actigen:notices', reloadBell);
    return () => window.removeEventListener('actigen:notices', reloadBell);
  }, [reloadBell]);
  useEffect(() => {
    [...document.querySelectorAll<HTMLElement>('h1')].find((h) => h.offsetParent !== null)?.focus({ preventScroll: true });
    setMenu(false);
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
  const tabs = pickTabs(me.nav);
  // A cue that the page has scrolled under the top bar.
  const scrolled = useScrolled();
  const account = usePresence(menu, exitMs(duration.base));
  return (
    <FrameCtx.Provider value={{ frame, set: setFrame }}>
      <div className={`fr app shell${dark ? ' dark' : ''}`} style={accent}>
        <a className="skip" href="#main">
          {t('shell.skip')}
        </a>
        <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
          <span className="narrow-only">
            <Link to="/app/home" className="logo glow" aria-label={t('shell.home')}>
              <img src="/brand/actigen-symbol.png" alt="ACTIGEN" className="lg-l" style={{ height: 48 }} />
              <img src="/brand/actigen-symbol-reversed.png" alt="ACTIGEN" className="lg-d" style={{ height: 48 }} />
            </Link>
          </span>
          <span className="sp hide-t" style={{ flex: 0.2 }} />
          {canSearch ? (
            <form className="search" onSubmit={submit} role="search" aria-label="Site search">
              <Icon name="search" size={17} />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('shell.searchShort')}
                aria-label={t(me.accountType === 'archives' ? 'shell.searchArchive' : 'shell.search')}
                maxLength={100}
              />
            </form>
          ) : null}
          {canSearch && !roots ? (
            <span className="m-only">
              <Link to="/app/search" className="icon-btn" aria-label={t('nav.search')}>
                <Icon name="search" size={21} />
              </Link>
            </span>
          ) : null}
          {me.sample ? <span className={`sample${roots ? ' narrow-only' : ''}`}>{t('shell.sampleContent')}</span> : null}
          <span className="sp" />
          {roots ? <RootsBar theme={th} /> : null}
          {canCredits && me.balance ? (
            <Link to="/app/credits" className="badge ai hide-t">
              <Icon name="sparkle" size={12} />
              {t('shell.creditsChip', { n: me.balance.available })}
            </Link>
          ) : null}
          {/* On Home the page's own Add anything is the main action, so the top bar does not repeat it. */}
          {canAdd && path !== '/app/home' ? (
            <Link to="/app/add" className="btn p sm hide-m">
              <Icon name="plus" size={15} />
              <span className="hide-t">{t('shell.add')}</span>
              <span className="narrow-only">{t('shell.addShort')}</span>
            </Link>
          ) : null}
          <Link to="/app/notifications" className="icon-btn" aria-label={t('shell.bell')}>
            <Icon name="bell" size={21} />
            {bell.data && bell.data.unread > 0 ? <i /> : null}
          </Link>
          <span style={{ position: 'relative' }} className="row">
            <button
              type="button"
              className="avatar"
              aria-expanded={menu}
              aria-label={t('shell.account', { initials, name: me.name })}
              onClick={() => setMenu((v) => !v)}
            >
              {initials}
            </button>
            {account.mounted ? (
              <div className={`menu${account.leaving ? ' leaving' : ''}`}>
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
                <Link to="/app/help" className="btn g">
                  <LifeBuoy size={16} aria-hidden />
                  {t('nav.help')}
                </Link>
                <Link to="/app/settings" className="btn g">
                  <SettingsIcon size={16} aria-hidden />
                  {t('nav.settings')}
                </Link>
                {roots ? (
                  <>
                    <Button kind="quiet" icon={dark ? Sun : Moon} onClick={th.toggle}>
                      {dark ? 'Use the light theme' : 'Use the dark theme'}
                    </Button>
                    {th.follows ? null : (
                      <Button kind="quiet" onClick={() => th.set(null)}>
                        Use the device setting
                      </Button>
                    )}
                    {dark ? <p className="mut sm">Screens drawn as pictures stay light for now.</p> : null}
                  </>
                ) : null}
                <Button kind="quiet" icon={LogOut} onClick={() => void signOut()}>
                  {t('shell.signOut')}
                </Button>
              </div>
            ) : null}
          </span>
        </header>
        <div className="app-body">
          <nav className="side" aria-label={t('shell.nav')}>
            <div className="logo-block">
              <Link to="/app/home" className="logo glow" aria-label={t('shell.home')}>
                <img src="/brand/actigen-logo.png" alt="ACTIGEN" className="lg-l" style={{ height: 84 }} />
                <img src="/brand/actigen-logo-reversed.png" alt="ACTIGEN" className="lg-d" style={{ height: 84 }} />
              </Link>
              {brand.logo || brand.name ? (
                <div className="space-brand">
                  {brand.logo ? <img src={brand.logo} alt={brand.name || me.spaceName} /> : null}
                  {brand.name ? <span>{brand.name}</span> : null}
                </div>
              ) : null}
            </div>
            <NavLinks items={me.nav} account={me.accountType} />
            {inRootsShell(me) && hasMenu(me, '/app/features') ? (
              <div className="hide-t">
                <TrialMeter />
              </div>
            ) : null}
          </nav>
          <main
            id="main"
            className={`main ${frame.mainClass}${dark && frame !== NO_FRAME ? ` actigen ${island.island}` : ''}`.trim()}
            style={frame.mainStyle ? parseStyle(frame.mainStyle) : undefined}
          >
            {me.roleKind === 'support' && me.spaceId ? <SupportBanner /> : null}
            {children}
          </main>
        </div>
        <nav className="tabbar" aria-label={t('shell.tabs')}>
          {tabs.map((i) => (
            <Link key={i.key} to={i.to} className={path === i.to ? 'on' : ''} aria-current={path === i.to ? 'page' : undefined}>
              <Icon name={ICON_FOR[i.key] ?? 'sparkle'} size={22} />
              {SHORT[i.key] ?? label(i.key, me.accountType)}
            </Link>
          ))}
        </nav>
      </div>
    </FrameCtx.Provider>
  );
}

/** True once the page has scrolled more than 8 px. */
function useScrolled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = (): void => setOn(window.scrollY > 8);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return on;
}

function SupportBanner(): ReactNode {
  const me = useMe();
  const { enterSpace } = useSession();
  const q = useData(() => call(admin.supportSpaces), me.spaceId ?? '');
  const until = q.data?.spaces.find((s) => s.id === me.spaceId)?.until ?? null;
  return <BreakGlassBanner until={until} onEnd={() => void enterSpace(null)} />;
}
