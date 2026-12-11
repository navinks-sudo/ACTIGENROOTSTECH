import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../shared/contract/features.ts';
import { call } from '../api.ts';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { Card, Empty, LevelPill, PageHead, Pill, Segmented, StateView, TextInput, msg, useData } from '../ui.tsx';
import { useMe } from '../session.tsx';
import { Button } from '../ui/Button.tsx';
import { useToast } from '../ui/Toast.tsx';
import { StatusPill } from './feature.tsx';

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
/** An organisation's or archive's Admin switches the family and personal features (Memory Fun, story films, talking portraits) on or off. */
function FamilySwitch({ onChange }: { onChange: () => void }): ReactNode {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const q = useData(() => call(features.family, {}), 'family');
  const on = q.data?.on ?? false;
  if (!q.data) return null;
  const flip = (): void => {
    setBusy(true);
    call(features.setFamily, { on: !on })
      .then(
        () => {
          q.reload();
          onChange();
          toast(on ? 'Family features are hidden again.' : 'Family features are on for everyone allowed by their role.', { tone: 'ok' });
        },
        (e: unknown) => toast(msg(e), { tone: 'bad' }),
      )
      .finally(() => setBusy(false));
  };
  return (
    <Card flat>
      <div className="row" style={{ alignItems: 'center' }}>
        <div className="grow">
          <h3>Family and personal features: {on ? 'on' : 'hidden'}</h3>
          <p>
            {q.data.count} features made for families, such as Memory Fun, story films, talking portraits and family pages.{' '}
            {on ? 'Your team can see them, as their roles allow.' : 'Nobody in your organisation sees them until you switch them on.'}
          </p>
        </div>
        <Button variant={on ? 'ghost' : 'primary'} state={busy ? 'loading' : 'idle'} onClick={flip}>
          {on ? 'Hide them' : 'Switch them on'}
        </Button>
      </div>
    </Card>
  );
}

export function AllFeatures(): ReactNode {
  const me = useMe();
  const q = useData(() => call(features.list, {}), 'all');
  const admin = me.accountType !== 'individual' && me.platform['roles.manage'] !== undefined && me.platform['roles.manage'] === 'Full';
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
      {admin ? <FamilySwitch onChange={q.reload} /> : null}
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
