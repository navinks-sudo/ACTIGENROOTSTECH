import { useEffect, useRef, useState, type SyntheticEvent, type ReactNode } from 'react';
import { Icon, type IconName } from '../../../ui/Icon.tsx';
import { SlidingPill } from '../../../motion/SlidingPill.tsx';
import { Link, navigate, useRoute } from '../../../router.tsx';
import { label } from '../../../messages.ts';
import { useMe, useSession } from '../../../session.tsx';
import { cx } from '../../../ui/cx.ts';
import { cssVars } from '../../../ui/cssVars.ts';
import { useBrand } from '../../spacetools/useBrand.ts';
import { useStudio } from '../context.tsx';
import { FileTools } from '../files/ToolCatalog.tsx';
import { toolsFor } from '../files/toolsFor.ts';
import styles from './StudioShell.module.css';

const PHONE_ITEMS = 4;
/** The archive menu items the Studio rail carries, in rail order. */
const ARCHIVE_PLACES: [string, IconName][] = [
  ['nav.home', 'home'],
  ['nav.collections', 'archive'],
  ['nav.readingroom', 'book'],
  ['nav.team', 'users'],
];

interface RailItem {
  id: string;
  label: string;
  icon: IconName;
  to: string;
  /** The rail marks this item for these addresses. */
  at: string[];
  show: boolean;
}

/** The Studio's frame: the bar across the top and the rail down the side. The rail lists only what this person may open. */
export function StudioShell({ children }: { children: ReactNode }): ReactNode {
  const me = useMe();
  const { signOut } = useSession();
  const { level, crumb } = useStudio();
  // The space's own brand (feature 158).
  const brand = useBrand(me.spaceId ?? '');
  const { path } = useRoute();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = (p: string): boolean => p !== 'Hidden';
  // An archive's own places come first, and only those the server put in this person's menu (so every link opens).
  const archive: RailItem[] =
    me.accountType === 'archives'
      ? ARCHIVE_PLACES.flatMap(([key, icon]) =>
          me.nav
            .filter((n) => n.key === key)
            .map((n) => ({ id: key, label: label(key, me.accountType), icon, to: n.to, at: [n.to], show: true })),
        )
      : [];
  const adminNav = me.nav.filter((n) => n.group === 'admin' && n.to.startsWith('/admin'));
  const items: RailItem[] = [
    ...archive,
    {
      id: 'projects',
      label: 'Projects',
      icon: 'grid',
      to: '/studio/projects',
      at: ['/studio/projects', '/studio/batches', '/studio/stones'],
      // an archive's projects are its collections, which lead the rail already
      show: open(level(156)) && me.accountType !== 'archives',
    },
    // Add and capture: the way-in list, which has the button for the upload page that already works.
    { id: 'intake', label: 'Add files', icon: 'upload', to: '/studio/intake', at: ['/studio/intake'], show: open(level(1)) },
    {
      id: 'files',
      label: 'Files',
      icon: 'layers',
      to: '/studio/files',
      at: ['/studio/files', '/studio/video', '/app/area'],
      show: open(level(156)),
    },
    { id: 'tools', label: 'Tools', icon: 'wand', to: '/studio/tools', at: ['/studio/tools'], show: true },
    { id: 'audio', label: 'Recordings', icon: 'mic', to: '/studio/audio', at: ['/studio/audio'], show: open(level(43)) },
    {
      id: 'review',
      label: 'Review queue',
      icon: 'flag',
      to: '/studio/review',
      at: ['/studio/review', '/studio/claims'],
      show: open(level(153)),
    },
    { id: 'reports', label: 'Reports', icon: 'bars', to: '/studio/reports', at: ['/studio/reports'], show: open(level(156)) },
    { id: 'people', label: 'People and faces', icon: 'face', to: '/studio/people', at: ['/studio/people'], show: open(level(76)) },
    { id: 'research', label: 'Research', icon: 'book', to: '/studio/research', at: ['/studio/research'], show: open(level(88)) },
    {
      id: 'workflows',
      label: 'Workflows',
      icon: 'flow',
      to: '/studio/workflows',
      at: ['/studio/workflows'],
      show: me.platform['approvals.configure'] !== undefined && open(me.platform['approvals.configure']),
    },
    {
      id: 'connections',
      label: 'Connections',
      icon: 'link',
      to: '/studio/connections',
      at: ['/studio/connections'],
      show: me.platform['roles.manage'] !== undefined && open(me.platform['roles.manage']),
    },
    {
      id: 'admin',
      label: 'Admin',
      icon: 'cog',
      to: adminNav[0]?.to ?? '/admin/roles',
      at: ['/admin', '/studio/rules'],
      show: adminNav.length > 0,
    },
  ];
  const shown = items.filter((i) => i.show);
  const on = shown.find((i) => i.at.some((p) => path === p || path.startsWith(`${p}/`)))?.id ?? '';
  // a phone bar has room for four places and More; the rest open from More
  const extraOn = shown.slice(PHONE_ITEMS).some((i) => i.id === on);
  const initials = me.name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  useEffect(() => {
    [...document.querySelectorAll<HTMLElement>('h1')].find((h) => h.offsetParent !== null)?.focus({ preventScroll: true });
    setMenu(false);
    setMore(false);
  }, [path]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent): void => {
      if (menuRef.current && e.target instanceof Node && !menuRef.current.contains(e.target)) setMenu(false);
    };
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMenu(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);
  const search = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (q.trim().length >= 2) navigate(`/app/search?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <div
      className={styles.shell}
      style={brand.accent ? cssVars({ '--teal': brand.accent, '--teal2': brand.accent, '--teal3': brand.accent }) : undefined}
    >
      <a className={styles.skip} href="#studio-main">
        Skip to the page
      </a>
      <header className={styles.top}>
        <Link to="/studio/projects" className={styles.logo} aria-label="ACTIGEN Studio home">
          <img src="/brand/actigen-logo.png" alt="ACTIGEN" />
        </Link>
        <span className={styles.studio}>Studio</span>
        <span className={styles.ws}>
          {brand.logo ? <img className={styles.wsLogo} src={brand.logo} alt="" /> : <Icon name="building" size={13} />}
          {brand.name || me.spaceName}
        </span>
        {crumb.length > 0 ? (
          <nav className={styles.crumb} aria-label="You are here">
            <ol>
              {crumb.map((c, i) =>
                i === crumb.length - 1 ? (
                  <li key={c.label} aria-current="page">
                    <b>{c.label}</b>
                  </li>
                ) : (
                  <li key={c.label}>{c.to ? <Link to={c.to}>{c.label}</Link> : c.label}</li>
                ),
              )}
            </ol>
          </nav>
        ) : null}
        <span className={styles.grow} />
        <form className={styles.search} onSubmit={search} role="search">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search files, tags, people"
            aria-label="Search files, tags, people"
            maxLength={100}
          />
        </form>
        <Link to="/app/notifications" className={styles.bell} aria-label="Notifications">
          <Icon name="bell" size={20} motion="tilt" />
        </Link>
        <div ref={menuRef} className={styles.account}>
          <button
            type="button"
            className={styles.avatar}
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={`${initials}, account menu for ${me.name}`}
            onClick={() => setMenu((v) => !v)}
          >
            {initials}
          </button>
          {menu ? (
            <div className={styles.menu} role="menu">
              <p className={styles.who}>
                <b>{me.name}</b>
                <span>
                  {me.roleLabel} · {me.spaceName}
                </span>
              </p>
              {me.nav
                .filter((n) => n.group === 'yours' && n.key !== 'nav.search')
                .map((n) => (
                  <Link key={n.key} to={n.to} className={styles.menuItem} role="menuitem">
                    {label(n.key, me.accountType)}
                  </Link>
                ))}
              <Link to="/studio/help" className={styles.menuItem} role="menuitem">
                Help
              </Link>
              <button type="button" className={styles.menuItem} role="menuitem" onClick={() => void signOut()}>
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>
      <nav className={styles.rail} aria-label="Studio" onKeyDown={(e) => e.key === 'Escape' && setMore(false)}>
        <SlidingPill activeId={on} className={styles.pillBox}>
          {shown.map((i, n) => (
            <Link
              key={i.id}
              to={i.to}
              className={cx(styles.railLink, i.id === on && styles.on, n >= PHONE_ITEMS && styles.extra)}
              aria-current={i.id === on ? 'page' : undefined}
              data-pill-id={i.id}
              data-icon-scope=""
            >
              <Icon name={i.icon} size={20} motion="nudge" />
              <span className={styles.railLabel}>{i.label}</span>
            </Link>
          ))}
          {shown.length > PHONE_ITEMS ? (
            <button
              type="button"
              className={cx(styles.railLink, styles.moreBtn, extraOn && styles.on)}
              aria-expanded={more}
              aria-controls="studio-more"
              onClick={() => setMore((v) => !v)}
            >
              <Icon name="dots" size={20} />
              <span className={styles.railLabel}>More</span>
            </button>
          ) : null}
        </SlidingPill>
        {more ? (
          <ul id="studio-more" className={styles.moreList}>
            {shown.slice(PHONE_ITEMS).map((i) => (
              <li key={i.id}>
                <Link to={i.to} className={cx(styles.menuItem, i.id === on && styles.on)} aria-current={i.id === on ? 'page' : undefined}>
                  <Icon name={i.icon} size={18} /> {i.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </nav>
      <main id="studio-main" className={styles.main}>
        <SectionNav path={path} />
        <FileBar path={path} />
        {children}
        {me.sample ? <span className={styles.sampleTag}>Sample content</span> : null}
      </main>
    </div>
  );
}

/** The places next to this one (the admin pages, the kinds of file, your own settings), as a row of links over the page. */
function SectionNav({ path }: { path: string }): ReactNode {
  const me = useMe();
  const hit = me.nav.filter((n) => path === n.to || path.startsWith(`${n.to}/`)).sort((a, b) => b.to.length - a.to.length)[0];
  if (!hit) return null;
  const area = hit.to.startsWith('/app/area/');
  if (!area && hit.group !== 'admin' && hit.group !== 'yours') return null;
  const list = me.nav.filter((n) =>
    area ? n.to.startsWith('/app/area/') : n.group === hit.group && (hit.group !== 'admin' || n.to.startsWith('/admin')),
  );
  if (list.length < 2) return null;
  return (
    <nav className={styles.section} aria-label={area ? 'Kinds of file' : hit.group === 'admin' ? 'Admin' : 'Your account'}>
      <SlidingPill activeId={hit.key} className={styles.sectionRow}>
        {list.map((n) => (
          <Link
            key={n.key}
            to={n.to}
            data-pill-id={n.key}
            className={cx(styles.sectionLink, n.key === hit.key && styles.on)}
            aria-current={n.key === hit.key ? 'page' : undefined}
          >
            {label(n.key, me.accountType)}
          </Link>
        ))}
      </SlidingPill>
    </nav>
  );
}

/** On a file's pages: the ways to work on that file, and all its tools. */
function FileBar({ path }: { path: string }): ReactNode {
  const { file } = useStudio();
  if (!file) return null;
  const list = toolsFor(file);
  const on = list.find((t) => path === t.to || path.startsWith(`${t.to}/`))?.to ?? '';
  return (
    <nav className={styles.fileBar} aria-label={`Work on ${file.name}`}>
      <div className={styles.section}>
        <SlidingPill activeId={on} className={styles.sectionRow}>
          {list.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              data-pill-id={t.to}
              className={cx(styles.sectionLink, t.to === on && styles.on)}
              aria-current={t.to === on ? 'page' : undefined}
            >
              {t.label}
            </Link>
          ))}
        </SlidingPill>
      </div>
      <FileTools file={file} size="sm" />
    </nav>
  );
}
