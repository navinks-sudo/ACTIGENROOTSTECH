import { CheckCircle2, CircleDashed, Hammer, PlugZap } from 'lucide-react';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { features, type Block, type FeatureDetail, type Result } from '../../../shared/contract/features.ts';
import { library } from '../../../shared/contract/library.ts';
import { call, contentUrl } from '../api.ts';
import { ApprovalPending, LimitedBanner, PermissionStrip, ReadOnlyBanner, RecordedCard, RequestAccessCard } from '../access.tsx';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMe } from '../session.tsx';
import {
  Banner,
  Button,
  Card,
  Chips,
  Empty,
  Field,
  LevelPill,
  PageHead,
  Pill,
  Segmented,
  Skeleton,
  StateView,
  Switch,
  msg,
  useData,
  useToast,
  when,
} from '../ui.tsx';

// One page per feature, always: the dedicated screens load on demand, everything else uses the task screen below.
const Dedicated = lazy(() => import('./dedicated.tsx'));
const DEDICATED = new Set([
  'upload',
  'scancoach',
  'people',
  'spellings',
  'links',
  'tree',
  'duplicates',
  'timeline',
  'privacy',
  'face',
  'gedcom',
  'intake',
  'glance',
  'search',
  'share',
  'history',
  'items',
  'space',
  'original',
  'exportall',
  'queue',
  'browse',
]);

export function FeaturePage({ n }: { n: number }): ReactNode {
  const q = useData(() => call(features.detail, {}, { n }), n);
  return (
    <StateView
      q={q}
      rows={6}
      denied={(e) => (
        <>
          <PageHead title={t('feature.denied')} />
          <RequestAccessCard error={e} feature={n} />
        </>
      )}
    >
      {(d) => <Frame d={d} reload={q.reload} />}
    </StateView>
  );
}

/** A feature screen of its own opens only when the server says the person's role may open that feature; otherwise the usual refusal. */
export function FeatureGate({ n, children }: { n: number; children: ReactNode }): ReactNode {
  const q = useData(() => call(features.detail, {}, { n }), n);
  return (
    <StateView
      q={q}
      rows={4}
      denied={(e) => (
        <>
          <PageHead title={t('feature.denied')} />
          <RequestAccessCard error={e} feature={n} />
        </>
      )}
    >
      {() => children}
    </StateView>
  );
}

const STATUS = {
  built: { tone: 'ok' as const, icon: CheckCircle2, text: () => t('status.built') },
  built_except_ai: { tone: 'info' as const, icon: PlugZap, text: () => t('status.builtExceptAi') },
  not_built: { tone: 'warn' as const, icon: Hammer, text: () => t('status.notBuilt') },
};
export const StatusPill = ({ status }: { status: keyof typeof STATUS }): ReactNode => {
  const s = STATUS[status];
  return (
    <Pill tone={s.tone}>
      <s.icon size={12} aria-hidden />
      {s.text()}
    </Pill>
  );
};

function Frame({ d, reload }: { d: FeatureDetail; reload: () => void }): ReactNode {
  const me = useMe();
  const f = d.feature;
  const wrong = d.wrong;
  const studio = me.accountType !== null && me.accountType !== 'individual' && d.studio ? d.studio : null;
  const title = studio?.title ?? f.title;
  const sub = studio?.subtitle ?? f.subtitle;
  return (
    <div className="stack-lg">
      <PageHead
        title={title}
        sub={sub}
        crumbs={
          <>
            <Link to="/app/features">{t('nav.features')}</Link> / <Link to={`/app/area/${f.area}`}>{label(`area.${f.area}`)}</Link>
          </>
        }
        actions={
          <>
            <Pill tone="teal">{t('feature.number', { n: f.no })}</Pill>
            <StatusPill status={f.status} />
            <Pill>{f.module}</Pill>
          </>
        }
      />
      <Banner tone={f.status === 'built' ? 'ok' : f.status === 'built_except_ai' ? 'info' : 'warn'}>
        <b>{STATUS[f.status].text()}.</b> {f.statusNote}
      </Banner>
      {d.pending ? <ApprovalPending approver={d.cls.approver} requestId={d.pending.id} onChange={reload} /> : null}
      {f.level === 'View only' ? <ReadOnlyBanner text={f.levelDetail} /> : null}
      {f.level === 'Limited' ? <LimitedBanner text={f.levelDetail} /> : null}
      <div className="cols">
        <div className="stack-lg">
          {DEDICATED.has(f.component) ? (
            <Suspense fallback={<Skeleton rows={5} />}>
              <Dedicated d={d} />
            </Suspense>
          ) : (
            <TaskBody d={d} blocks={studio?.blocks ?? d.blocks} />
          )}
        </div>
        <aside className="stack-lg" aria-label={t('feature.side')}>
          <PermissionStrip cells={d.cells} cls={d.cls} mine={me.baseRole} />
          {wrong.length > 0 ? (
            <Card>
              <h2>{wrong[0]}</h2>
              <div className="stack">
                {wrong.slice(1).map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            </Card>
          ) : null}
          <RecordedCard cls={d.cls} />
          {d.prices.length > 0 ? (
            <Card>
              <h2>{t('feature.prices')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.prices.map((p) => (
                  <li key={p.kind}>
                    {p.label}: {t('credits.n', { n: p.credits })} {p.per}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

type Opt = string | number | boolean | string[];
const keyOf = (b: Block, i: number, seen: Set<string>): string => {
  const l = typeof b.label === 'string' && b.label ? b.label : `${b.t} ${i + 1}`;
  let k = l;
  while (seen.has(k)) k += ' ';
  seen.add(k);
  return k;
};
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** The screen for every task: the controls from the design, a real run, and the honest answer when the engine is not connected. */
function TaskBody({ d, blocks }: { d: FeatureDetail; blocks: Block[] }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const n = d.feature.no;
  const keys = blocks.reduce<{ seen: Set<string>; list: string[] }>(
    (a, b, i) => ({ seen: a.seen, list: [...a.list, keyOf(b, i, a.seen)] }),
    { seen: new Set(), list: [] },
  ).list;
  const initial = (): Record<string, Opt> => {
    const o: Record<string, Opt> = {};
    blocks.forEach((b, i) => {
      const k = keys[i] ?? '';
      if (b.t === 'toggle') o[k] = b.on === true;
      else if (b.t === 'check') o[k] = false;
      else if (b.t === 'field') o[k] = '';
      else if (b.t === 'slider') o[k] = 50;
      else if (b.t === 'choice') o[k] = strs(b.options)[typeof b.def === 'number' ? b.def : 0] ?? '';
      else if (b.t === 'chips') o[k] = strs(b.options).filter((_x, j) => Array.isArray(b.on) && b.on.includes(j));
    });
    return o;
  };
  const [opts, setOpts] = useState<Record<string, Opt>>(initial);
  const [sel, setSel] = useState<string[]>([]);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ status: string; message: string } | null>(null);
  const [approval, setApproval] = useState<{ id: string; approver: string } | null>(null);
  const files = useData(
    () =>
      call(library.files, { limit: 100, offset: 0 }).catch(() => ({
        files: [],
        total: 0,
        quota: { usedBytes: 0, usedFiles: 0, limitBytes: 0, limitFiles: 0 },
      })),
    n,
  );
  const results = useData(() => call(features.results, {}, { n }), n);
  const saved = useData(() => call(features.settings, {}, { n }).catch(() => ({ values: {} })), n);
  const canRun = d.can.run !== 'deny';
  const canCorrect = d.can.correct !== 'deny';
  const reason = canRun ? null : t('task.cannotRun', { role: me.roleLabel });
  const needsFiles = d.feature.archetype !== 'device' && d.feature.archetype !== 'connect' && d.feature.archetype !== 'mail';
  const set = (k: string, v: Opt): void => setOpts((o) => ({ ...o, [k]: v }));
  const firstImage = files.data?.files.find((x) => (sel[0] === x.id && x.kind === 'photo') || (sel[0] === x.id && x.kind === 'paper'));
  const run = async (): Promise<void> => {
    setBusy(true);
    setLast(null);
    try {
      const r = await call(features.runJob, { fileIds: sel, options: opts }, { n });
      if (r.approval) setApproval({ id: r.approval.id, approver: r.approval.approver });
      else if (r.job) setLast({ status: r.job.status, message: r.job.message });
      results.reload();
    } catch (e) {
      setLast({ status: 'failed', message: msg(e) });
    } finally {
      setBusy(false);
    }
  };
  const saveDefaults = async (): Promise<void> => {
    try {
      await call(features.saveSettings, { values: opts }, { n });
      toast(t('task.savedChoices'));
      saved.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const addManual = async (): Promise<void> => {
    try {
      await call(features.saveResult, { fileId: sel[0] ?? null, page: 0, body: { text: manual } }, { n });
      setManual('');
      toast(t('task.manualSaved'));
      results.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const decide = async (r: Result, decision: 'accept' | 'reject'): Promise<void> => {
    try {
      await call(features.decide, { decision, note: '' }, { n, id: r.id });
      results.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const disabled = !canRun;
  const prim = blocks.find((b) => b.t === 'button' && b.primary === true);
  const sec = blocks.find((b) => b.t === 'button' && b.primary !== true);
  return (
    <>
      <Card>
        <h2>{t('task.title')}</h2>
        <div className="stack">
          {blocks.map((b, i) => {
            const k = keys[i] ?? '';
            const label = typeof b.label === 'string' ? b.label : '';
            switch (b.t) {
              case 'drop':
                return (
                  <div key={k}>
                    <Link to="/app/tools/1" className="btn">
                      {typeof b.title === 'string' ? b.title : t('upload.drop')}
                    </Link>
                    <p className="hint">{t('task.dropElsewhere')}</p>
                  </div>
                );
              case 'field':
                return (
                  <Field key={k} label={label}>
                    {(p) => (
                      <input
                        {...p}
                        className="inp"
                        value={String(opts[k] ?? '')}
                        disabled={disabled}
                        maxLength={200}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    )}
                  </Field>
                );
              case 'toggle':
                return <Switch key={k} label={label} on={opts[k] === true} disabled={disabled} onChange={(v) => set(k, v)} />;
              case 'check':
                return (
                  <Switch
                    key={k}
                    label={label || t('task.confirm')}
                    on={opts[k] === true}
                    disabled={disabled}
                    onChange={(v) => set(k, v)}
                  />
                );
              case 'choice': {
                const o = strs(b.options);
                return (
                  <Segmented
                    key={k}
                    label={label || t('task.choose')}
                    options={o}
                    value={Math.max(0, o.indexOf(String(opts[k])))}
                    disabled={disabled}
                    onChange={(j) => set(k, o[j] ?? '')}
                  />
                );
              }
              case 'chips': {
                const o = strs(b.options);
                const on = Array.isArray(opts[k]) ? o.map((x, j) => (strs(opts[k]).includes(x) ? j : -1)).filter((j) => j >= 0) : [];
                return (
                  <Chips
                    key={k}
                    label={label || t('task.choose')}
                    options={o}
                    on={on}
                    disabled={disabled}
                    onChange={(js) =>
                      set(
                        k,
                        js.map((j) => o[j] ?? ''),
                      )
                    }
                  />
                );
              }
              case 'slider':
                return (
                  <Field key={k} label={label || t('task.amount')}>
                    {(p) => (
                      <input
                        {...p}
                        type="range"
                        min={0}
                        max={100}
                        value={Number(opts[k] ?? 50)}
                        disabled={disabled}
                        onChange={(e) => set(k, Number(e.target.value))}
                      />
                    )}
                  </Field>
                );
              case 'fact': {
                const v = results.data?.results.find((r) => r.state !== 'rejected')?.body[label];
                return (
                  <div
                    key={k}
                    className="row"
                    style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 6 }}
                  >
                    <span className="mut">{label}</span>
                    <span className="mono">{typeof v === 'string' || typeof v === 'number' ? String(v) : t('task.noValue')}</span>
                  </div>
                );
              }
              case 'media':
                return (
                  <div key={k} className="thumb" style={{ aspectRatio: '16/9' }}>
                    {firstImage ? <img src={contentUrl(firstImage.id)} alt={firstImage.name} /> : <span>{t('task.pickFile')}</span>}
                  </div>
                );
              case 'compare':
                return (
                  <div key={k} className="cmp">
                    <div className="thumb">
                      {firstImage ? (
                        <img src={contentUrl(firstImage.id)} alt={firstImage.name} />
                      ) : (
                        <span className="sm" style={{ padding: 12 }}>
                          {t('task.pickFile')}
                        </span>
                      )}
                      <span className="tag">{typeof b.before === 'string' ? b.before : t('task.before')}</span>
                    </div>
                    <div className="thumb">
                      <Empty icon={CircleDashed} text={t('task.afterNone')} />
                      <span className="tag">{typeof b.after === 'string' ? b.after : t('task.after')}</span>
                    </div>
                  </div>
                );
              case 'table': {
                const head = strs(b.head);
                return (
                  <div key={k} className="scroll-x">
                    <table className="tbl">
                      <thead>
                        <tr>
                          {head.map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td colSpan={Math.max(1, head.length)} className="mut">
                            {t('task.noRows')}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              }
              default:
                return null;
            }
          })}
          {needsFiles ? (
            <fieldset style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 12 }} disabled={disabled}>
              <legend className="lbl">{t('task.files')}</legend>
              <StateView
                q={files}
                empty={(f) => f.files.length === 0}
                emptyText={t('task.noFiles')}
                emptyAction={
                  <Link to="/app/tools/1" className="btn">
                    {t('shell.add')}
                  </Link>
                }
              >
                {(f) => (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 220, overflow: 'auto' }} className="stack">
                    {f.files.map((x) => (
                      <li key={x.id}>
                        <label className="row" style={{ gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={sel.includes(x.id)}
                            onChange={(e) => setSel((s) => (e.target.checked ? [...s, x.id].slice(0, 50) : s.filter((y) => y !== x.id)))}
                          />
                          {x.name} <span className="mut sm">({x.kind})</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </StateView>
            </fieldset>
          ) : null}
          {approval ? <ApprovalPending approver={approval.approver} requestId={approval.id} onChange={() => setApproval(null)} /> : null}
          {last ? (
            <Banner tone={last.status === 'not_connected' ? 'warn' : last.status === 'failed' ? 'bad' : 'ok'} live="polite">
              {last.status === 'not_connected' ? (
                <>
                  <b>{t('task.notConnected')}</b> {t('task.notConnectedWhy')}
                </>
              ) : (
                last.message || last.status
              )}
            </Banner>
          ) : null}
          <div className="row">
            {reason ? <p className="hint">{reason}</p> : null}
            <Button kind="primary" loading={busy} disabled={disabled || (needsFiles && sel.length === 0)} onClick={() => void run()}>
              {d.can.run === 'request' ? t('task.ask') : t('task.start')}
            </Button>
            <Button onClick={() => void saveDefaults()} disabled={disabled}>
              {t('task.saveChoices')}
            </Button>
            <Button
              kind="quiet"
              onClick={() =>
                setOpts(
                  saved.data && Object.keys(saved.data.values).length
                    ? {
                        ...initial(),
                        ...Object.fromEntries(Object.entries(saved.data.values).filter((e): e is [string, Opt] => e[1] !== undefined)),
                      }
                    : initial(),
                )
              }
            >
              {t('task.reset')}
            </Button>
          </div>
          {needsFiles && sel.length === 0 && canRun ? <p className="hint">{t('task.pickFirst')}</p> : null}
        </div>
      </Card>
      <Card>
        <h2>{t('task.results')}</h2>
        <StateView q={results} empty={(r) => r.results.length === 0} emptyText={t('task.noResults')}>
          {(r) => (
            <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {r.results.map((x) => (
                <li key={x.id} className="card card--flat">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="row" style={{ gap: 6 }}>
                      <Pill tone={x.state === 'accepted' ? 'ok' : x.state === 'rejected' ? 'bad' : 'warn'}>{t(`result.${x.state}`)}</Pill>
                      <Pill tone={x.source === 'engine' ? 'info' : 'mut'}>
                        {x.source === 'engine' ? t('result.ai') : x.createdBy === me.id ? t('result.you') : t('result.person')}
                      </Pill>
                    </span>
                    <span className="mut sm">{when(x.created)}</span>
                  </div>
                  <p style={{ margin: '8px 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {typeof x.body.text === 'string'
                      ? x.body.text
                      : Object.entries(x.body)
                          .map(([a, b]) => `${a}: ${JSON.stringify(b)}`)
                          .join('\n')}
                  </p>
                  {x.source === 'engine' && x.state === 'draft' ? <p className="hint">{t('result.aiNote')}</p> : null}
                  {x.state === 'draft' && d.can.approve !== 'deny' ? (
                    x.createdBy === me.id ? (
                      <p className="hint">{t('result.second')}</p>
                    ) : (
                      <div className="row">
                        <Button size="sm" kind="primary" onClick={() => void decide(x, 'accept')}>
                          {typeof prim?.label === 'string' ? prim.label : t('result.accept')}
                        </Button>
                        <Button size="sm" onClick={() => void decide(x, 'reject')}>
                          {typeof sec?.label === 'string' ? sec.label : t('result.reject')}
                        </Button>
                      </div>
                    )
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </StateView>
        {canCorrect && d.feature.status !== 'not_built' ? (
          <div className="stack" style={{ marginTop: 16 }}>
            <Field label={t('task.manual')} hint={t('task.manualHint')}>
              {(p) => <textarea {...p} className="inp" value={manual} maxLength={5000} onChange={(e) => setManual(e.target.value)} />}
            </Field>
            <div>
              <Button disabled={manual.trim().length === 0} onClick={() => void addManual()}>
                {t('task.manualSave')}
              </Button>
            </div>
          </div>
        ) : null}
        <p className="hint" style={{ marginTop: 12 }}>
          <LevelPill level={d.feature.level} /> {d.feature.levelDetail}
        </p>
      </Card>
    </>
  );
}
