import { useMemo, useState, type ReactNode } from 'react';
import { admin } from '../../../shared/contract/admin.ts';
import { features, type FeatureCard } from '../../../shared/contract/features.ts';
import { library } from '../../../shared/contract/library.ts';
import { people } from '../../../shared/contract/people.ts';
import { call } from '../api.ts';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMay, useMe } from '../session.tsx';
import { Card, Empty, LevelPill, PageHead, Pill, Segmented, StateView, TextInput, useData, when } from '../ui.tsx';
import { StatusPill } from './feature.tsx';

export function HomePage(): ReactNode {
  const me = useMe();
  const may = useMay();
  const none = Promise.resolve(null);
  const files = useData(() => (may(156) ? call(library.files, { limit: 5, offset: 0 }).catch(() => null) : none), `hf${may(156)}`);
  const ppl = useData(() => (may(76) ? call(people.list, { limit: 1, offset: 0 }).catch(() => null) : none), `hp${may(76)}`);
  const queue = useData(() => (may(153) ? call(admin.queue).catch(() => null) : none), `hq${may(153)}`);
  const mine = useData(() => call(admin.requests, { scope: 'mine' }).catch(() => null), 'hr');
  const first = me.name.split(' ')[0] ?? me.name;
  const pending = mine.data?.requests.filter((r) => r.status === 'pending') ?? [];
  return (
    <div className="stack-lg">
      <PageHead title={t('home.title', { name: first })} sub={t('home.sub', { space: me.spaceName, role: me.roleLabel })} />
      <div className="grid3">
        {files.data ? (
          <Card>
            <h2>{t('home.files')}</h2>
            <p style={{ fontSize: 30, fontWeight: 600 }}>{files.data.total}</p>
            {files.data.files.length ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {files.data.files.map((f) => (
                  <li key={f.id}>
                    <Link to={`/app/files/${f.id}`}>{f.name}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mut">{t('browse.none')}</p>
            )}
            <p className="sm" style={{ marginTop: 8 }}>
              <Link to="/app/tools/156">{t('home.seeFiles')}</Link>
            </p>
          </Card>
        ) : null}
        {ppl.data ? (
          <Card>
            <h2>{t('home.people')}</h2>
            <p style={{ fontSize: 30, fontWeight: 600 }}>{ppl.data.total}</p>
            <p className="sm">
              <Link to="/app/tools/81">{t('home.seeTree')}</Link>
            </p>
          </Card>
        ) : null}
        {me.balance ? (
          <Card>
            <h2>{t('home.credits')}</h2>
            <p style={{ fontSize: 30, fontWeight: 600 }}>{me.balance.available}</p>
            <p className="mut sm">{t('home.creditsNote')}</p>
          </Card>
        ) : null}
        {queue.data ? (
          <Card>
            <h2>{t('home.queue')}</h2>
            <p style={{ fontSize: 30, fontWeight: 600 }}>{queue.data.items.length}</p>
            <p className="sm">
              <Link to="/app/tools/153">{t('home.seeQueue')}</Link>
            </p>
          </Card>
        ) : null}
        {pending.length ? (
          <Card>
            <h2>{t('home.requests')}</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {pending.map((r) => (
                <li key={r.id}>
                  {r.featureName} <span className="mut sm">· {when(r.created)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
      <section aria-label={t('home.go')}>
        <h2 style={{ marginBottom: 12 }}>{t('home.go')}</h2>
        <div className="grid3">
          {me.nav
            .filter((n) => n.group === 'main' && n.key !== 'nav.home')
            .map((n) => (
              <Link key={n.key} to={n.to} style={{ textDecoration: 'none', color: 'inherit' }}>
                <Card flat>
                  <h3>{label(n.key)}</h3>
                  <p className="mut sm">{n.count !== undefined ? t('home.tools', { n: n.count }) : ''}</p>
                </Card>
              </Link>
            ))}
        </div>
      </section>
      {me.sample ? <p className="hint">{t('home.sampleNote')}</p> : null}
    </div>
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
