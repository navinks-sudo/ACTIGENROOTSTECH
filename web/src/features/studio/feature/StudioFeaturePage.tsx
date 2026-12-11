import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureDetail } from '../../../../../shared/contract/features.ts';
import type { Level } from '../../../../../shared/schema.ts';
import { ApiError, call } from '../../../api.ts';
import { PipelineSteps } from '../../../motion/PipelineSteps.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { Link, useRoute } from '../../../router.tsx';
import { FAMILY_NAMES, familyWords, isRoleKey } from '../../tools/model.ts';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { ScanCoach } from '../../tools/ScanCoach.tsx';
import { ToolFlow } from './ToolFlow.tsx';
import { RequestAccessCard } from '../../../access.tsx';
import { Fold } from '../kit/Fold.tsx';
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
/** What a role is called: a family says Owner and Member where the Studio says Admin and Operator. */
const nameFor = (family: boolean, r: string): string => (family && isRoleKey(r) ? FAMILY_NAMES[r] : (ROLE_NAME[r] ?? r));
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

/** A "-studio" feature page (board series S12), or the same page seen as one role (series S13). Real data and real actions; the sample parts say they are samples.
 * A family account opens the same page at /app/tools/<n>, in its own app and its own words, with a link back to where it came from. */
export function StudioFeaturePage({ params, series }: { params: StudioParams; series: Series }): ReactNode {
  const n = Number(params.n);
  const detail = useResource(() => call(features.detail, {}, { n }), `fd-${n}`);
  const sample = useResource(() => loadSample(series, n), `fs-${series}-${n}`);
  // a tool this role may not open says who decides and lets the person ask, instead of a dead end
  if (detail.status === 'error' && detail.error.status === 403)
    return (
      <div className={styles.page}>
        <PageHeader title="This tool is not part of your role" sub="Your role does not include it. You can ask for it below." />
        <div className="fr">
          <RequestAccessCard error={detail.error} feature={n} />
        </div>
      </div>
    );
  return (
    <Status q={detail} rows={5}>
      {(d) => <Body d={d} sample={sample.data} series={series} role={params.role ?? ''} />}
    </Status>
  );
}

function Body({ d, sample, series, role }: { d: FeatureDetail; sample: FeatureSample | null; series: Series; role: string }): ReactNode {
  const me = useMe();
  const { query } = useRoute();
  const family = me.accountType === 'individual';
  const roleName = (r: string): string => nameFor(family, r);
  const words = (text: string): string => (family ? familyWords(text) : text);
  const from = query.get('file');
  const n = d.feature.no;
  const title = sample?.title || d.feature.title;
  useCrumb(title);
  const own = PEOPLE.includes(me.role) ? me.role : 'Viewer';
  const fixed = series === 'S13' ? (FROM_ADDRESS[role] ?? own) : null;
  const [picked, setPicked] = useState(own);
  const viewing = fixed ?? picked;
  const cell = d.cells.find((c) => c.role === viewing);
  const level: Level = cell?.level ?? 'Hidden';
  const setCtx = useValues(sample, n);
  const locked = level === 'View only' || level === 'Hidden';
  const act = (): void => document.getElementById('tool-step-2')?.scrollIntoView({ behavior: 'smooth' });
  const itemCtx: BlockCtx = { values: setCtx.values, set: setCtx.set, locked, act, words };
  const settingsCtx: BlockCtx = { ...itemCtx, locked: level !== 'Full' || d.can.admin !== 'allow' };
  const status = STATUS[d.feature.status];
  const roleLink = series === 'S12' && !family ? ROLE_VIEWS[n] : undefined;
  return (
    <div className={styles.page}>
      <PageHeader
        title={title}
        sub={d.feature.subtitle || sample?.sub}
        crumbs={
          family ? (
            <Link className={styles.link} to={from ? `/app/files/${from}` : '/app/tools'}>
              ← {from ? 'Back to the file' : 'All tools'}
            </Link>
          ) : undefined
        }
        actions={<Chip tone={status.tone}>{status.word}</Chip>}
      />

      <ToolFlow
        d={d}
        values={setCtx.named}
        settings={
          // a family's phone scan coach is the tool itself: the camera, checked as you hold it
          family && n === 2 ? (
            <ScanCoach />
          ) : sample?.settings.length ? (
            <SettingsPanel d={d} sample={sample} ctx={settingsCtx} values={setCtx.values} reload={setCtx.reload} />
          ) : null
        }
      />

      {sample ? <h2 className={styles.exampleHead}>See an example</h2> : null}
      {sample ? (
        <div className={styles.grid} data-sample={n}>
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

      <Fold
        className={styles.who}
        open={series === 'S13'}
        summary={
          <>
            Who can use this
            <span className={styles.mut}>{series === 'S13' ? `Showing the ${roleName(viewing)} view` : 'What each role may do here'}</span>
          </>
        }
      >
        <div className={styles.viewing}>
          <span className={styles.viewLabel} id={`viewing-${n}`}>
            Viewing as
          </span>
          <div className={styles.roles} role="group" aria-labelledby={`viewing-${n}`}>
            {PEOPLE.map((r) => (
              <Chip key={r} tone="teal" selected={viewing === r} onClick={series === 'S12' ? () => setPicked(r) : undefined}>
                {roleName(r)}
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
          <b>{LEVEL_WORDS[level].line}</b> {words(cell?.detail ?? '')}
        </p>
        <ul className={styles.cells}>
          {d.cells
            .filter((c) => PEOPLE.includes(c.role))
            .map((c) => (
              <li key={c.role} data-on={c.role === viewing || undefined}>
                <span className={styles.cellRole}>{roleName(c.role)}</span>
                <Chip tone={LEVEL_TONE[c.level]}>{c.level}</Chip>
                <span className={styles.mut}>{words(c.detail)}</span>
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
      </Fold>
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
  const family = useMe().accountType === 'individual';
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
    <Panel
      title="2. Settings"
      aside={
        <Chip tone="neutral">
          {mayEdit ? 'You set the defaults' : family ? 'Only the Owner sets the defaults' : 'Only an Admin sets the defaults'}
        </Chip>
      }
    >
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
