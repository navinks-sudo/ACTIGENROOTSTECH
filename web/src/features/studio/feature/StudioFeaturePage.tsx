import { useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { features, type FeatureDetail, type Job, type Result } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import type { Level } from '../../../../../shared/schema.ts';
import { ApiError, call } from '../../../api.ts';
import { PipelineSteps } from '../../../motion/PipelineSteps.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { Link } from '../../../router.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { toolsFor } from '../files/toolsFor.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { BlockView, defaultsOf, labelsOf, type BlockCtx, type Value, type Values } from './BlockView.tsx';
import { ROLE_VIEWS } from './roleViews.ts';
import type { FeatureSample, Tone } from './sample.ts';
import styles from './feature.module.css';

type Series = 'S12' | 'S13';
const LEVEL_TONE: Record<Level, ChipTone> = {
  Full: 'ok',
  Limited: 'amber',
  'View only': 'neutral',
  'Request approval': 'teal',
  Hidden: 'red',
};
const LEVEL_WORDS: Record<Level, { line: string; tone: Tone }> = {
  Full: { line: 'This role can do all of this.', tone: 'ok' },
  Limited: { line: 'This role can do part of this.', tone: 'warn' },
  'View only': { line: 'This role can look but not change anything.', tone: 'info' },
  'Request approval': { line: 'This role needs approval first.', tone: 'warn' },
  Hidden: { line: 'This is not part of this role.', tone: 'bad' },
};
const ROLE_NAME: Record<string, string> = { Support: 'Platform support', Guest: 'Venue guest' };
const roleName = (r: string): string => ROLE_NAME[r] ?? r;
/** The four roles a workspace gives to its own people; the role pages of the design use these. */
const PEOPLE = ['Admin', 'Operator', 'Checker', 'Viewer'];
/** A role view page names its role in the address; this is that role's name in the Studio. */
const FROM_ADDRESS: Record<string, string> = { owner: 'Admin', member: 'Operator', checker: 'Checker', viewer: 'Viewer' };
const STATUS: Record<FeatureDetail['feature']['status'], { word: string; tone: ChipTone }> = {
  built: { word: 'Ready', tone: 'ok' },
  built_except_ai: { word: 'Needs the reading engine', tone: 'amber' },
  not_built: { word: 'Preview', tone: 'amber' },
};
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

const loadSample = async (series: Series, n: number): Promise<FeatureSample | null> =>
  series === 'S12' ? ((await import('./samples12.ts')).S12[n] ?? null) : ((await import('./samples13.ts')).S13[n] ?? null);

/** A "-studio" feature page (board series S12), or the same page seen as one role (series S13). Real data and real actions; the sample parts say they are samples. */
export function StudioFeaturePage({ params, series }: { params: StudioParams; series: Series }): ReactNode {
  const n = Number(params.n);
  const detail = useResource(() => call(features.detail, {}, { n }), `fd-${n}`);
  const sample = useResource(() => loadSample(series, n), `fs-${series}-${n}`);
  return (
    <Status q={detail} rows={5}>
      {(d) => <Body d={d} sample={sample.data} series={series} role={params.role ?? ''} />}
    </Status>
  );
}

function Body({ d, sample, series, role }: { d: FeatureDetail; sample: FeatureSample | null; series: Series; role: string }): ReactNode {
  const me = useMe();
  const n = d.feature.no;
  const title = sample?.title || d.feature.title;
  useCrumb(title);
  const runRef = useRef<HTMLElement>(null);
  const own = PEOPLE.includes(me.role) ? me.role : 'Viewer';
  const fixed = series === 'S13' ? (FROM_ADDRESS[role] ?? own) : null;
  const [picked, setPicked] = useState(own);
  const viewing = fixed ?? picked;
  const cell = d.cells.find((c) => c.role === viewing);
  const level: Level = cell?.level ?? 'Hidden';
  const setCtx = useValues(sample, n);
  const locked = level === 'View only' || level === 'Hidden';
  const act = (): void => runRef.current?.querySelector<HTMLElement>('select, button')?.focus();
  const itemCtx: BlockCtx = { values: setCtx.values, set: setCtx.set, locked, act };
  const settingsCtx: BlockCtx = { ...itemCtx, locked: level !== 'Full' || d.can.admin !== 'allow' };
  const status = STATUS[d.feature.status];
  const roleLink = series === 'S12' ? ROLE_VIEWS[n] : undefined;
  return (
    <div className={styles.page}>
      <PageHeader
        title={title}
        sub={d.feature.subtitle || sample?.sub}
        actions={
          <>
            <Chip tone={status.tone}>{status.word}</Chip>
            <Button icon="file" onClick={act}>
              Choose a file
            </Button>
          </>
        }
      />

      <RunPanel d={d} panelRef={runRef} values={setCtx.named} />

      {sample ? (
        <div className={styles.grid}>
          <div className={styles.column}>
            <Panel title="Example" aside={<Chip tone="amber">Example, not your file</Chip>}>
              <div className={styles.stack}>
                <BlockView blocks={sample.item} path="i" ctx={itemCtx} />
              </div>
            </Panel>
            {sample.more.map((m) => (
              <Panel key={m.title} title={m.title}>
                <div className={styles.stack}>
                  <BlockView blocks={m.blocks} path={`m-${m.title}`} ctx={itemCtx} />
                </div>
              </Panel>
            ))}
          </div>
          <div className={styles.column}>
            {sample.settings.length ? (
              <SettingsPanel d={d} sample={sample} ctx={settingsCtx} values={setCtx.values} reload={setCtx.reload} />
            ) : null}
          </div>
          <div className={styles.column}>
            {sample.scores ? (
              <Panel title="Example scores" aside={<Chip tone="amber">Example</Chip>}>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <caption className={styles.cap}>Before and after, for the sample above</caption>
                    <thead>
                      <tr>
                        {sample.scores.head.map((h, i) => (
                          <th key={h} scope="col" data-n={i > 0 || undefined}>
                            {h}
                          </th>
                        ))}
                        <th scope="col">
                          <span className={styles.hidden}>Verdict</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sample.scores.rows.map((r) => (
                        <tr key={r.cells.join('|')}>
                          {r.cells.map((c, i) => (
                            <td key={`${c}-${i}`} data-n={i > 0 || undefined}>
                              {c}
                            </td>
                          ))}
                          <td>
                            {r.tag ? (
                              <Chip tone={r.tone === 'ok' ? 'ok' : r.tone === 'warn' ? 'amber' : r.tone === 'bad' ? 'red' : 'neutral'}>
                                {r.tag}
                              </Chip>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className={styles.mut}>
                  {sample.scores.note || 'Example measurements on the example above, not results for your files.'}
                </p>
              </Panel>
            ) : null}
            {sample.steps.length ? (
              <Panel title="How it works" aside={<Chip tone="amber">Example</Chip>}>
                <PipelineSteps
                  label={`Steps for ${title}`}
                  steps={sample.steps.map((s, i) => ({
                    id: String(i),
                    label: s.label,
                    state: d.engine.connected ? 'waiting' : 'notConnected',
                    detail: `Example: ${s.detail}${s.secs ? `, ${s.secs}` : ''}`,
                  }))}
                />
              </Panel>
            ) : null}
          </div>
        </div>
      ) : null}

      <details className={styles.who} open={series === 'S13' || undefined}>
        <summary>
          Who can use this
          <span className={styles.mut}>{series === 'S13' ? `Showing the ${roleName(viewing)} view` : 'What each role may do here'}</span>
        </summary>
        <div className={styles.viewing}>
          <span className={styles.viewLabel} id={`viewing-${n}`}>
            Viewing as
          </span>
          <div className={styles.roles} role="group" aria-labelledby={`viewing-${n}`}>
            {PEOPLE.map((r) => (
              <Chip key={r} tone="teal" selected={viewing === r} onClick={series === 'S12' ? () => setPicked(r) : undefined}>
                {r}
              </Chip>
            ))}
          </div>
          {viewing !== own ? (
            <span className={styles.mut}>
              You are looking at what a {roleName(viewing)} sees. Your own role ({me.roleLabel}) decides what you can do.
            </span>
          ) : null}
        </div>
        <p className={styles.banner} role="note" data-tone={LEVEL_WORDS[level].tone}>
          <b>{LEVEL_WORDS[level].line}</b> {cell?.detail ?? ''}
        </p>
        <ul className={styles.cells}>
          {d.cells
            .filter((c) => PEOPLE.includes(c.role))
            .map((c) => (
              <li key={c.role} data-on={c.role === viewing || undefined}>
                <span className={styles.cellRole}>{roleName(c.role)}</span>
                <Chip tone={LEVEL_TONE[c.level]}>{c.level}</Chip>
                <span className={styles.mut}>{c.detail}</span>
              </li>
            ))}
        </ul>
        {d.cells.some((c) => !PEOPLE.includes(c.role)) ? (
          <p className={styles.mut}>
            {d.cells
              .filter((c) => !PEOPLE.includes(c.role))
              .map((c) => `${roleName(c.role)}: ${c.level}`)
              .join(' · ')}
          </p>
        ) : null}
        {roleLink ? (
          <p className={styles.mut}>
            <Link className={styles.link} to={`/studio/tools/${n}/as/${roleLink}`}>
              See this page as a {roleName(FROM_ADDRESS[roleLink] ?? roleLink)}
            </Link>
          </p>
        ) : null}
        {series === 'S13' ? (
          <p className={styles.mut}>
            <Link className={styles.link} to={`/studio/tools/${n}`}>
              Back to the full Studio page
            </Link>
          </p>
        ) : null}
      </details>
    </div>
  );
}

/** The values of the sample's controls, by place in the page, and the same values by name (what is saved and sent). Saved defaults replace the starting values. */
function useValues(
  sample: FeatureSample | null,
  n: number,
): {
  values: Values;
  set: (k: string, v: Value) => void;
  labels: Record<string, string>;
  named: Record<string, Value>;
  reload: () => void;
} {
  const base = useMemo<Values>(() => (sample ? { ...defaultsOf(sample.item, 'i'), ...defaultsOf(sample.settings, 's') } : {}), [sample]);
  const labels = useMemo<Record<string, string>>(
    () => (sample ? { ...labelsOf(sample.item, 'i'), ...labelsOf(sample.settings, 's') } : {}),
    [sample],
  );
  const saved = useResource(() => call(features.settings, {}, { n }).catch((): { values: Values } => ({ values: {} })), `fset-${n}`);
  const [mine, setMine] = useState<Values>({});
  const values = useMemo(() => {
    const fromServer: Values = {};
    for (const [k, l] of Object.entries(labels)) {
      const v = saved.data?.values[l.slice(0, 80)];
      if (v !== undefined) fromServer[k] = v;
    }
    return { ...base, ...fromServer, ...mine };
  }, [base, labels, saved.data, mine]);
  const named = useMemo(() => {
    const o: Record<string, Value> = {};
    for (const [k, l] of Object.entries(labels)) {
      const v = values[k];
      if (v !== undefined && k.startsWith('s')) o[l.slice(0, 80)] = v;
    }
    return o;
  }, [labels, values]);
  return { values, set: (k, v) => setMine((m) => ({ ...m, [k]: v })), labels, named, reload: saved.reload };
}

function SettingsPanel({
  d,
  sample,
  ctx,
  values,
  reload,
}: {
  d: FeatureDetail;
  sample: FeatureSample;
  ctx: BlockCtx;
  values: Values;
  reload: () => void;
}): ReactNode {
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const mayEdit = d.can.admin === 'allow';
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      const out: Record<string, Value> = {};
      const names = labelsOf(sample.settings, 's');
      for (const [k, l] of Object.entries(names)) {
        const v = values[k];
        if (v !== undefined) out[l.slice(0, 80)] = v;
      }
      await call(features.saveSettings, { values: out }, { n: d.feature.no });
      reload();
      setState('success');
      window.setTimeout(() => setState('idle'), 1600);
    } catch (e) {
      setProblem(say(e));
      setState('idle');
    }
  };
  return (
    <Panel title="Settings" aside={<Chip tone="neutral">{mayEdit ? 'You set the defaults' : 'Only an Admin sets the defaults'}</Chip>}>
      <div className={styles.stack}>
        <BlockView blocks={sample.settings} path="s" ctx={ctx} />
      </div>
      <div className={styles.footer}>
        <Button size="sm" state={state} disabled={!mayEdit} onClick={() => void save()}>
          Save as the defaults
        </Button>
        {problem ? (
          <span className={styles.problem} role="alert">
            {problem}
          </span>
        ) : (
          <span className={styles.mut}>Values start as examples until someone saves them.</span>
        )}
      </div>
    </Panel>
  );
}

/** The real part: pick a file, run this feature on it, and decide on what comes back. With no engine connected the run says so and starts nothing. */
function RunPanel({
  d,
  panelRef,
  values,
}: {
  d: FeatureDetail;
  panelRef: RefObject<HTMLElement | null>;
  values: Record<string, Value>;
}): ReactNode {
  const me = useMe();
  const n = d.feature.no;
  const files = useResource(() => call(library.files, { limit: 100, offset: 0 }), `ff-${n}`);
  const results = useResource(() => call(features.results, {}, { n }), `fr-${n}`);
  const [file, setFile] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ job: Job | null; approver: string; problem: string } | null>(null);
  const canRun = d.can.run !== 'deny';
  const run = async (): Promise<void> => {
    setBusy(true);
    setLast(null);
    try {
      const r = await call(features.runJob, { fileIds: file ? [file] : [], options: values }, { n });
      setLast({ job: r.job, approver: r.approval?.approver ?? '', problem: '' });
      results.reload();
    } catch (e) {
      setLast({ job: null, approver: '', problem: say(e) });
    } finally {
      setBusy(false);
    }
  };
  const decide = async (r: Result, decision: 'accept' | 'reject'): Promise<void> => {
    try {
      await call(features.decide, { decision, note: '' }, { n, id: r.id });
    } catch (e) {
      setLast({ job: null, approver: '', problem: say(e) });
    }
    results.reload();
  };
  const needsFile = d.feature.archetype !== 'device' && d.feature.archetype !== 'connect' && d.feature.archetype !== 'mail';
  return (
    <Panel
      title="Run it on a file"
      aside={
        <Chip tone={canRun ? 'ok' : 'neutral'}>
          {d.can.run === 'request' ? 'Needs approval' : canRun ? 'You can run this' : 'Not for your role'}
        </Chip>
      }
    >
      <section ref={panelRef} className={styles.run} aria-label="Run it on a file">
        {needsFile ? (
          <Status q={files} rows={1}>
            {(f) => (
              <div className={styles.field}>
                <label htmlFor={`run-file-${n}`}>File</label>
                <select id={`run-file-${n}`} value={file} onChange={(e) => setFile(e.target.value)} disabled={!canRun}>
                  <option value="">{f.files.length ? 'Choose a file' : 'No files yet'}</option>
                  {f.files.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Status>
        ) : null}
        <div className={styles.footer}>
          <Button state={busy ? 'loading' : 'idle'} disabled={!canRun || (needsFile && !file)} onClick={() => void run()}>
            {d.can.run === 'request' ? 'Ask for approval to run' : 'Run'}
          </Button>
          {!canRun ? (
            <span className={styles.mut}>Your role ({me.roleLabel}) cannot run this. An Admin or Operator can.</span>
          ) : needsFile && !file ? (
            <span className={styles.mut}>Choose one of your files first.</span>
          ) : null}
          {file ? (
            <Link
              className={styles.link}
              to={toolsFor({ id: file, kind: files.data?.files.find((x) => x.id === file)?.kind ?? 'paper' })[0]?.to ?? '/studio/files'}
            >
              Open this file
            </Link>
          ) : null}
        </div>
        {!d.engine.connected && d.feature.status === 'built_except_ai' && !last ? (
          <NotConnected
            what="The reading engine"
            why="This tool needs it to make a result, so a run is kept and waits; nothing is made up."
          />
        ) : null}
        {last?.problem ? (
          <p className={styles.problem} role="alert">
            {last.problem}
          </p>
        ) : null}
        {last?.approver ? (
          <p className={styles.banner} role="status" data-tone="info">
            Sent for approval to {last.approver}. Nothing has run yet.
          </p>
        ) : null}
        {last?.job?.status === 'not_connected' ? (
          <NotConnected
            what={d.feature.title}
            why={last.job.message || 'No reading engine is switched on for this workspace yet, so nothing was started.'}
          />
        ) : null}
        {last?.job && last.job.status !== 'not_connected' ? (
          <p className={styles.banner} role="status" data-tone={last.job.status === 'failed' ? 'bad' : 'ok'}>
            {last.job.message || `The run is ${last.job.status}.`}
          </p>
        ) : null}
      </section>
      <h3 className={styles.sub}>Results</h3>
      <Status q={results} rows={1}>
        {(r) =>
          r.results.length === 0 ? (
            <p className={styles.mut}>No results yet.</p>
          ) : (
            <ul className={styles.results}>
              {r.results.map((x) => (
                <li key={x.id}>
                  <span className={styles.resultText}>{Object.values(x.body).map(String).join(' · ') || 'Result'}</span>
                  <Chip tone={x.state === 'accepted' ? 'ok' : x.state === 'rejected' ? 'red' : 'amber'}>
                    {x.state === 'draft' ? 'Waiting for a check' : x.state === 'accepted' ? 'Accepted' : 'Rejected'}
                  </Chip>
                  {x.state === 'draft' && d.can.approve !== 'deny' ? (
                    <>
                      <Button size="sm" onClick={() => void decide(x, 'accept')}>
                        Accept
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void decide(x, 'reject')}>
                        Reject
                      </Button>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        }
      </Status>
    </Panel>
  );
}
