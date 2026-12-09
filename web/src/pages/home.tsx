import { useMemo, useState, type ReactNode } from 'react';
import { home as homeApi } from '../../../shared/contract/home.ts';
import { features, type FeatureCard } from '../../../shared/contract/features.ts';
import { call } from '../api.ts';
import { Icon } from '../Icon.tsx';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMe } from '../session.tsx';
import { Card, Empty, LevelPill, PageHead, Pill, Segmented, StateView, TextInput, useData } from '../ui.tsx';
import { StatusPill } from './feature.tsx';

/** The Home screen as the canvas draws it (S4-01 on a desktop, S4-16 on a phone). Every number and picture comes from the workspace. */
type Thumb = { id: string; name: string };
const Thumbs = ({ list, w, h }: { list: Thumb[]; w: number; h: number }): ReactNode => (
  <div className="row" style={{ gap: 5 }}>
    {list.map((x) => (
      <div key={x.id} className="ph" style={{ width: w, height: h }}>
        <img src={`/api/files/${x.id}/content`} alt="" />
      </div>
    ))}
  </div>
);

export function HomePage(): ReactNode {
  const me = useMe();
  const q = useData(() => call(homeApi.summary), `home-${me.id}-${me.spaceId ?? ''}`);
  const first = me.name.split(' ')[0] ?? me.name;
  return (
    <StateView q={q} rows={6}>
      {(d) => {
        const w0 = d.waiting[0];
        return (
          <>
            <div className="hide-m pagehead">
              <div className="col" style={{ gap: 3 }}>
                <h1 className="d3" id="page-title" tabIndex={-1}>
                  {t('home.title', { name: first })}
                </h1>
                <span className="sub">{t('home.sub', { blurb: d.blurb || me.spaceName + '.' })}</span>
              </div>
              <span className="sp" />
              {d.sample ? <span className="sample">{t('home.sample')}</span> : null}
            </div>
            <div className="mb col" style={{ gap: 2 }}>
              <span className="sub">{t('home.greet')}</span>
              <h1 className="d3" style={{ fontSize: 28 }} tabIndex={-1}>
                {first}
              </h1>
            </div>
            <div className="hide-m rs" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 18 }}>
              <div
                className="card row"
                style={{ gap: 22, padding: '22px 24px', borderStyle: 'dashed', borderColor: 'var(--tealln)', background: 'var(--tealbg)' }}
              >
                <div style={{ color: 'var(--teal)' }}>
                  <Icon name="upload" size={40} sw={1.4} />
                </div>
                <div className="col" style={{ gap: 4, flex: 1 }}>
                  <h2 className="d3">{t('home.addTitle')}</h2>
                  <span className="sub" style={{ color: 'var(--ink2)' }}>
                    {t('home.addSub')}
                  </span>
                </div>
                <Link to="/app/add" className="btn p">
                  {t('home.choose')}
                </Link>
              </div>
              <div className="card col" style={{ gap: 9, padding: '16px 20px' }}>
                <div className="row">
                  <span className="h5">{t('home.waiting')}</span>
                  <span className="sp" />
                  <Link to="/app/tools/153" className="sm b" style={{ color: 'var(--teal)' }}>
                    {t('home.seeAll')}
                  </Link>
                </div>
                {d.waiting.length ? (
                  d.waiting.map((w) => (
                    <Link key={w.id} to={w.to} className="row sm" style={{ gap: 12 }}>
                      <span className={`badge ${w.tone === 'warn' ? 'warn' : 'ai dot'}`}>{w.badge}</span>
                      <span>{w.text}</span>
                    </Link>
                  ))
                ) : (
                  <span className="sm mut">{t('home.nothingWaiting')}</span>
                )}
              </div>
            </div>
            <div
              className="mb card col"
              style={{ gap: 10, padding: 16, borderStyle: 'dashed', borderColor: 'var(--tealln)', background: 'var(--tealbg)' }}
            >
              <div className="row" style={{ gap: 12 }}>
                <span style={{ color: 'var(--teal)' }}>
                  <Icon name="upload" size={30} sw={1.4} />
                </span>
                <div className="col">
                  <span className="h5">{t('home.addTitle')}</span>
                  <span className="xs" style={{ color: 'var(--ink2)' }}>
                    {t('home.addShort')}
                  </span>
                </div>
              </div>
              <Link to="/app/add" className="btn p blk">
                {t('home.choose')}
              </Link>
            </div>
            {w0 ? (
              <Link to={w0.to} className="mb card tight row" style={{ gap: 10 }}>
                <span className={`badge ${w0.tone === 'warn' ? 'warn' : 'ai dot'}`}>{w0.badge}</span>
                <span className="sm" style={{ flex: 1 }}>
                  {w0.text}
                </span>
                <Icon name="chev" size={16} className="mut" />
              </Link>
            ) : null}
            <div className="fgrid mt">
              {d.documents ? (
                <Tile
                  to="/app/library"
                  icon="file"
                  name={t('nav.documents')}
                  meta={count('files', d.documents.count)}
                  short={d.documents.count}
                  sub={t('home.documentsSub')}
                >
                  <div className="hide-m">
                    <Thumbs list={d.documents.thumbs} w={48} h={42} />
                  </div>
                  <div className="mb">
                    <Thumbs list={d.documents.thumbs.slice(0, 2)} w={40} h={34} />
                  </div>
                </Tile>
              ) : null}
              {d.photos ? (
                <Tile
                  to="/app/photos"
                  icon="image"
                  name={t('home.photos')}
                  meta={count('photos', d.photos.count)}
                  short={d.photos.count}
                  sub={t('home.photosSub')}
                >
                  <div className="hide-m">
                    <Thumbs list={d.photos.thumbs} w={48} h={42} />
                  </div>
                  <div className="mb">
                    <Thumbs list={d.photos.thumbs.slice(0, 2)} w={40} h={34} />
                  </div>
                </Tile>
              ) : null}
              {d.videos ? (
                <Tile
                  to="/app/videos"
                  icon="video"
                  name={t('nav.videos')}
                  meta={count('films', d.videos.count)}
                  short={d.videos.count}
                  sub={t('home.videosSub')}
                >
                  <div className="hide-m">
                    <Thumbs list={d.videos.thumbs} w={48} h={42} />
                  </div>
                  <div className="mb">
                    <Thumbs list={d.videos.thumbs.slice(0, 1)} w={40} h={34} />
                  </div>
                </Tile>
              ) : null}
              {d.audio ? (
                <Tile
                  to="/app/audio"
                  icon="mic"
                  name={t('nav.audio')}
                  meta={count('tapes', d.audio.count)}
                  short={d.audio.count}
                  sub={t('home.audioSub')}
                >
                  <Wave bars={d.audio.wave} />
                </Tile>
              ) : null}
              {d.tree ? (
                <Tile
                  to="/app/tree"
                  icon="tree"
                  name={t('nav.tree')}
                  meta={count('people', d.tree.count)}
                  short={d.tree.count}
                  sub={t('home.treeSub')}
                >
                  {d.tree.last ? <span className="sub hide-m">{t('home.lastAdded', { name: d.tree.last })}</span> : null}
                </Tile>
              ) : null}
              {d.timelines ? (
                <Tile
                  to="/app/history"
                  icon="clock"
                  name={t('nav.timelines')}
                  meta={
                    d.timelines.from !== null && d.timelines.to !== null
                      ? t('home.range', { from: d.timelines.from, to: d.timelines.to })
                      : t('home.nNone')
                  }
                  short={d.timelines.count}
                  sub={t('home.timelinesSub')}
                >
                  <div className="hide-m">
                    <Line t={d.timelines} />
                  </div>
                </Tile>
              ) : null}
            </div>
            {d.recent.length ? (
              <div className="hide-m col" style={{ gap: 'inherit' }}>
                <div className="row" style={{ gap: 14 }}>
                  <span className="h5">{t('home.recent')}</span>
                  <span className="sp" />
                  <span className="sub">{t('home.last7')}</span>
                </div>
                <div className="row" style={{ gap: 12 }}>
                  {d.recent.map((x) => (
                    <div key={x.id} className="ph" style={{ flex: 1, height: 150 }}>
                      <img src={`/api/files/${x.id}/content`} alt="" />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        );
      }}
    </StateView>
  );
}

const COUNT = {
  files: ['home.nFiles', 'home.nFilesOne'],
  photos: ['home.nPhotos', 'home.nPhotosOne'],
  films: ['home.nFilms', 'home.nFilmsOne'],
  tapes: ['home.nTapes', 'home.nTapesOne'],
  people: ['home.nPeople', 'home.nPeopleOne'],
} as const;
const count = (what: keyof typeof COUNT, n: number): string => t(COUNT[what][n === 1 ? 1 : 0], { n });
/** A tile: the desktop shows the name of the count and a line under the heading; a phone shows the number only. */
function Tile({
  to,
  icon,
  name,
  meta,
  short,
  sub,
  children,
}: {
  to: string;
  icon: string;
  name: string;
  meta: string;
  short: number;
  sub: string;
  children?: ReactNode;
}): ReactNode {
  return (
    <Link to={to} className="tile">
      <div className="row">
        <span style={{ color: 'var(--teal)' }}>
          <Icon name={icon} size={22} />
        </span>
        <span className="h5">{name}</span>
        <span className="sp" />
        <span className="sub num hide-m">{meta}</span>
        <span className="sub num mbi">{short}</span>
      </div>
      <span className="sub hide-m" style={{ minHeight: 20 }}>
        {sub}
      </span>
      <div style={{ marginTop: 'auto', paddingTop: 4 }}>{children}</div>
    </Link>
  );
}
/** The picture of a tape: loudness in bars, 5 to 25 pixels tall; the first half is drawn as the part already heard (as the canvas draws it). */
function Wave({ bars }: { bars: number[] }): ReactNode {
  if (!bars.length) return null;
  const tall = bars.slice(0, 24).map((v) => 5 + Math.round(v * 20));
  const bar = (h: number, i: number, of: number): ReactNode => (
    <i
      key={i}
      style={{ display: 'block', width: 3, height: h, borderRadius: 2, background: i < of / 2 ? 'var(--teal)' : 'var(--line2)' }}
    />
  );
  return (
    <>
      <div className="hide-m" style={{ display: 'flex', alignItems: 'center', gap: 2, height: 26 }}>
        {tall.map((h, i) => bar(h, i, tall.length))}
      </div>
      <div className="mb" style={{ alignItems: 'center', gap: 2, height: 22 }}>
        {tall.slice(0, 12).map((h, i) => bar(Math.round(h * 0.85), i, 12))}
      </div>
    </>
  );
}
function Line({ t: tl }: { t: { from: number | null; to: number | null; marks: { year: number; check: boolean }[] } }): ReactNode {
  const from = tl.from ?? 0;
  const span = Math.max(1, (tl.to ?? 0) - from);
  return (
    <svg viewBox="0 0 220 18" style={{ width: '100%' }}>
      <path d="M0 9H220" stroke="var(--line2)" strokeWidth="2" />
      {tl.marks.map((m) => (
        <circle
          key={m.year}
          cx={Math.round(20 + ((m.year - from) / span) * 180)}
          cy="9"
          r="4"
          fill={m.check ? 'var(--amber)' : 'var(--teal)'}
        />
      ))}
    </svg>
  );
}

function FeatureCardView({ f }: { f: FeatureCard }): ReactNode {
  return (
    <Link to={f.route} style={{ textDecoration: 'none', color: 'inherit' }}>
      <Card flat className="">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <h3>{f.title}</h3>
          <span className="mono mut sm">{f.no}</span>
        </div>
        <p className="mut sm" style={{ margin: '4px 0 8px' }}>
          {f.subtitle}
        </p>
        <div className="row" style={{ gap: 6 }}>
          <StatusPill status={f.status} />
          <LevelPill level={f.level} />
          <Pill tone={f.tag === 'Ready' ? 'ok' : f.tag === 'Preview' ? 'info' : 'mut'}>{t(`tag.${f.tag}`)}</Pill>
        </div>
      </Card>
    </Link>
  );
}

export function AreaPage({ area }: { area: string }): ReactNode {
  const q = useData(() => call(features.list, {}), 'list');
  const [text, setText] = useState('');
  return (
    <div className="stack-lg">
      <PageHead title={label(`area.${area}`)} sub={label(`area.${area}.sub`)} />
      <Card>
        <TextInput label={t('area.find')} value={text} onChange={setText} maxLength={60} />
      </Card>
      <StateView q={q}>
        {(d) => {
          const list = d.features.filter(
            (f) =>
              f.area === area && f.level !== 'Hidden' && (!text || `${f.title} ${f.subtitle}`.toLowerCase().includes(text.toLowerCase())),
          );
          return list.length ? (
            <div className="grid3">
              {list.map((f) => (
                <FeatureCardView key={f.no} f={f} />
              ))}
            </div>
          ) : (
            <Empty text={t('area.none')} />
          );
        }}
      </StateView>
    </div>
  );
}

/** The ledger on screen: all 161 features, honest status, and what this person's role can open. */
const FILTERS = ['', 'built', 'built_except_ai', 'not_built'] as const;
export function AllFeatures(): ReactNode {
  const q = useData(() => call(features.list, {}), 'all');
  const [text, setText] = useState('');
  const [st, setSt] = useState(0);
  const rows = useMemo(
    () =>
      (q.data?.features ?? []).filter(
        (f) =>
          (!FILTERS[st] || f.status === FILTERS[st]) &&
          (!text || `${f.no} ${f.name} ${f.module}`.toLowerCase().includes(text.toLowerCase())),
      ),
    [q.data, st, text],
  );
  return (
    <div className="stack-lg">
      <PageHead title={t('all.title')} sub={t('all.sub')} />
      <StateView q={q}>
        {(d) => (
          <>
            <div className="grid3">
              <Card flat>
                <h3>{t('status.built')}</h3>
                <p style={{ fontSize: 30, fontWeight: 600 }}>{d.counts.built}</p>
              </Card>
              <Card flat>
                <h3>{t('status.builtExceptAi')}</h3>
                <p style={{ fontSize: 30, fontWeight: 600 }}>{d.counts.built_except_ai}</p>
              </Card>
              <Card flat>
                <h3>{t('status.notBuilt')}</h3>
                <p style={{ fontSize: 30, fontWeight: 600 }}>{d.counts.not_built}</p>
              </Card>
              <Card flat>
                <h3>{t('all.total')}</h3>
                <p style={{ fontSize: 30, fontWeight: 600 }}>{d.counts.total}</p>
              </Card>
            </div>
            <Card>
              <div className="row" style={{ alignItems: 'flex-end' }}>
                <div className="grow">
                  <TextInput label={t('all.find')} value={text} onChange={setText} maxLength={60} />
                </div>
                <Segmented
                  label={t('all.filter')}
                  options={[t('browse.all'), t('status.built'), t('status.builtExceptAi'), t('status.notBuilt')]}
                  value={st}
                  onChange={setSt}
                />
              </div>
              <div className="scroll-x" style={{ marginTop: 12 }}>
                <table className="tbl stackable">
                  <thead>
                    <tr>
                      <th>{t('col.no')}</th>
                      <th>{t('col.feature')}</th>
                      <th>{t('col.module')}</th>
                      <th>{t('col.status')}</th>
                      <th>{t('col.access')}</th>
                      <th>{t('col.frame')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((f) => (
                      <tr key={f.no}>
                        <td data-l={t('col.no')} className="mono">
                          {f.no}
                        </td>
                        <td data-l={t('col.feature')}>
                          {f.level === 'Hidden' ? <span>{f.name}</span> : <Link to={f.route}>{f.name}</Link>}
                        </td>
                        <td data-l={t('col.module')}>{f.module}</td>
                        <td data-l={t('col.status')}>
                          <StatusPill status={f.status} />
                        </td>
                        <td data-l={t('col.access')}>
                          <LevelPill level={f.level} />
                        </td>
                        <td data-l={t('col.frame')} className="mono sm">
                          {f.s11}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint" style={{ marginTop: 8 }}>
                {t('all.shown', { n: rows.length })} {t('all.hiddenNote')}
              </p>
            </Card>
          </>
        )}
      </StateView>
    </div>
  );
}
