import { useState, type ReactNode } from 'react';
import { features, type FeatureDetail, type Job, type Result } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Link, navigate, useRoute } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { useToast } from '../../../ui/Toast.tsx';
import { cx } from '../../../ui/cx.ts';
import { familyWords } from '../../tools/model.ts';
import { familyHome, fileHome } from '../files/toolsFor.ts';
import { useResource } from '../hooks.ts';
import { saveText } from '../kit/download.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import type { Value } from './BlockView.tsx';
import styles from './feature.module.css';

const STUDIO_STEPS = ['Choose', 'Settings', 'Run', 'Review', 'Done'] as const;
/** A family checks a result; the Studio reviews it. */
const FAMILY_STEPS = ['Choose', 'Settings', 'Run', 'Check', 'Done'] as const;
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
const words = (r: Result): string => Object.values(r.body).map(String).join(' · ') || 'Result';

/** The one way through every tool: choose a file, settings, run, review, done. The bar at the top marks where you are; Next goes on.
 * A family account gets the same flow in its own words (Owner and Member, Check), with links into its own app. */
export function ToolFlow({
  d,
  values,
  settings,
}: {
  d: FeatureDetail;
  /** The settings by name, sent with a run. */
  values: Record<string, Value>;
  /** The settings panel of this tool, or null when it has none. */
  settings: ReactNode;
}): ReactNode {
  const me = useMe();
  const toast = useToast();
  const { query } = useRoute();
  const n = d.feature.no;
  const family = me.accountType === 'individual';
  const STEPS = family ? FAMILY_STEPS : STUDIO_STEPS;
  const role = (text: string): string => (family ? familyWords(text) : text);
  const needsFile = d.feature.archetype !== 'device' && d.feature.archetype !== 'connect' && d.feature.archetype !== 'mail';
  const files = useResource(() => call(library.files, { limit: 200, offset: 0 }), `tool-files-${n}`);
  const [file, setFile] = useState(() => query.get('file') ?? '');
  const results = useResource(() => call(features.results, file ? { file } : {}, { n }), `tool-results-${n}-${file}`);
  const [settled, setSettled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ job: Job | null; approver: string; problem: string } | null>(null);
  const [typed, setTyped] = useState('');
  const [typing, setTyping] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const canRun = d.can.run !== 'deny';
  const canType = d.can.correct !== 'deny';
  const canDecide = d.can.approve !== 'deny';
  const canExport = d.can.export !== 'deny';
  const chosen = files.data?.files.find((x) => x.id === file);
  const fileHref = chosen ? (family ? familyHome(chosen) : fileHome(chosen)) : '';
  const list = results.data?.results ?? [];
  const accepted = list.filter((r) => r.state === 'accepted');
  const waiting = list.filter((r) => r.state === 'draft');
  const offline = !d.engine.connected && d.feature.status !== 'built';
  // Each step is done when its part is; the first one not done is where you are.
  const done = [
    !needsFile || file !== '',
    settled || last !== null || list.length > 0,
    last !== null || list.length > 0,
    accepted.length > 0,
    accepted.length > 0,
  ];
  const at = Math.max(
    0,
    done.findIndex((x) => !x),
  );
  const current = done.every(Boolean) ? STEPS.length - 1 : at;
  const go = (i: number): void => {
    document.getElementById(`tool-step-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById(`tool-step-${i}`)?.querySelector<HTMLElement>('select, textarea, button, a')?.focus({ preventScroll: true });
  };
  const next = (): void => {
    if (current === 1) setSettled(true);
    go(Math.min(current + 1, STEPS.length - 1));
  };
  const run = async (): Promise<void> => {
    setBusy(true);
    setLast(null);
    setSettled(true);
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
  const keep = async (): Promise<void> => {
    setTyping('loading');
    setProblem('');
    try {
      const r = await call(features.saveResult, { fileId: file || null, page: 0, body: { text: typed.trim() } }, { n });
      setTyped('');
      setTyping('success');
      window.setTimeout(() => setTyping('idle'), 1500);
      if (!last) setLast({ job: null, approver: r.approval?.approver ?? '', problem: '' });
      results.reload();
      // your role may check its own result (the server decides); then it counts at once and shows on the file
      if (r.result?.state === 'accepted')
        toast('Saved as checked. It shows on the file.', {
          tone: 'ok',
          action: fileHref ? { label: 'Open the file', onAction: () => navigate(fileHref) } : undefined,
        });
      else
        toast(
          r.approval
            ? `Sent for approval to ${r.approval.approver}.`
            : family
              ? 'Kept. It waits under Check for a second person.'
              : 'Kept. It waits in the Review queue for a second person.',
          family ? { tone: 'ok' } : { tone: 'ok', action: { label: 'Open the Review queue', onAction: () => navigate('/studio/review') } },
        );
    } catch (e) {
      setProblem(say(e));
      setTyping('idle');
    }
  };
  const decide = async (r: Result, decision: 'accept' | 'reject'): Promise<void> => {
    setProblem('');
    try {
      await call(features.decide, { decision, note: '' }, { n, id: r.id });
      results.reload();
      if (decision === 'accept' && fileHref)
        toast('Accepted. It now shows on the file.', {
          tone: 'ok',
          action: { label: 'Open the file', onAction: () => navigate(fileHref) },
        });
    } catch (e) {
      setProblem(say(e));
    }
  };
  const exportAll = async (): Promise<void> => {
    setProblem('');
    try {
      const out = await call(features.exportResults, {}, { n });
      saveText(`${d.feature.title} results.json`, JSON.stringify(out, null, 2), 'application/json');
      toast(`${out.manifest.count} checked ${out.manifest.count === 1 ? 'result' : 'results'} saved to this computer.`, { tone: 'ok' });
    } catch (e) {
      setProblem(say(e));
    }
  };
  return (
    <>
      <nav className={styles.steps} aria-label="Steps">
        <ol>
          {STEPS.map((s, i) => (
            <li key={s} data-done={(done[i] && i < current) || undefined} aria-current={i === current ? 'step' : undefined}>
              <button type="button" className={cx(styles.stepBtn, i === current && styles.stepOn)} onClick={() => go(i)}>
                <span className={styles.stepDot}>{done[i] && i < current ? <Icon name="check" size={13} /> : i + 1}</span>
                {s}
              </button>
            </li>
          ))}
        </ol>
        {current < STEPS.length - 1 ? (
          <Button size="sm" icon="chev" onClick={next}>
            Next: {STEPS[current + 1]}
          </Button>
        ) : (
          <Chip tone="ok">Done</Chip>
        )}
      </nav>

      <section id="tool-step-0" className={styles.stepPanel} aria-label="Choose">
        <Panel title="1. Choose a file" aside={chosen ? <Chip tone="teal">{chosen.name}</Chip> : null}>
          {needsFile ? (
            <Status q={files} rows={1}>
              {(f) => (
                <div className={styles.footer}>
                  <div className={styles.field}>
                    <label htmlFor={`run-file-${n}`}>File</label>
                    <select id={`run-file-${n}`} value={file} onChange={(e) => setFile(e.target.value)}>
                      <option value="">{f.files.length ? 'Choose a file' : 'No files yet'}</option>
                      {f.files.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {fileHref ? (
                    <Link className={styles.link} to={fileHref}>
                      Open this file
                    </Link>
                  ) : f.files.length === 0 ? (
                    <Link className={styles.link} to={family ? '/app/add' : '/studio/files'}>
                      Add a file first
                    </Link>
                  ) : null}
                </div>
              )}
            </Status>
          ) : (
            <p className={styles.mut}>This tool works on the whole workspace, so there is no file to choose.</p>
          )}
        </Panel>
      </section>

      <section id="tool-step-1" className={styles.stepPanel} aria-label="Settings">
        {settings ?? (
          <Panel title="2. Settings">
            <p className={styles.mut}>This tool has nothing to set. Go on to Run.</p>
          </Panel>
        )}
      </section>

      <section id="tool-step-2" className={styles.stepPanel} aria-label="Run">
        <Panel
          title="3. Run"
          aside={
            <Chip tone={canRun ? 'ok' : 'neutral'}>
              {d.can.run === 'request' ? 'Needs approval' : canRun ? 'You can run this' : 'Not for your role'}
            </Chip>
          }
        >
          <div className={styles.footer}>
            <Button state={busy ? 'loading' : 'idle'} icon="play" disabled={!canRun || (needsFile && !file)} onClick={() => void run()}>
              {d.can.run === 'request' ? 'Ask for approval to run' : 'Run'}
            </Button>
            {!canRun ? (
              <span className={styles.mut}>{role(`Your role (${me.roleLabel}) cannot run this. An Admin or Operator can.`)}</span>
            ) : needsFile && !file ? (
              <span className={styles.mut}>Choose a file first.</span>
            ) : null}
          </div>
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
          {last?.job && last.job.status !== 'not_connected' ? (
            <p className={styles.banner} role="status" data-tone={last.job.status === 'failed' ? 'bad' : 'ok'}>
              {last.job.message || `The run is ${last.job.status}.`}
            </p>
          ) : null}
          {offline || last?.job?.status === 'not_connected' ? (
            <>
              <NotConnected
                what={d.feature.title}
                why={
                  last?.job?.message ||
                  'The engine that makes this result is not switched on yet, so a run makes nothing. You can type the result yourself.'
                }
              />
              {canType ? (
                <div className={styles.typeBox}>
                  <label htmlFor={`typed-${n}`}>Type the result yourself</label>
                  <textarea
                    id={`typed-${n}`}
                    rows={4}
                    maxLength={4000}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder={chosen ? `What this tool would say about ${chosen.name}` : 'What this tool would say'}
                  />
                  <div className={styles.footer}>
                    <Button state={typing} disabled={typed.trim().length < 2 || (needsFile && !file)} onClick={() => void keep()}>
                      {family ? 'Keep it to check' : 'Keep it for review'}
                    </Button>
                    <span className={styles.mut}>
                      {d.can.approve === 'allow'
                        ? 'Your role checks it as you keep it. A result about a person still needs a second person.'
                        : 'A second person checks it before it counts.'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className={styles.mut}>Your role cannot type a result here.</p>
              )}
            </>
          ) : null}
        </Panel>
      </section>

      <section id="tool-step-3" className={styles.stepPanel} aria-label={STEPS[3]}>
        <Panel
          title={`4. ${STEPS[3]}`}
          aside={
            family ? null : (
              <Link className={styles.link} to="/studio/review">
                Review queue
              </Link>
            )
          }
        >
          <Status q={results} rows={1}>
            {() =>
              list.length === 0 ? (
                <p className={styles.mut}>
                  {family
                    ? 'Nothing to check yet. A result from Run, or one you type, waits here.'
                    : 'Nothing to check yet. A result from Run, or one you type, waits here and in the Review queue.'}
                </p>
              ) : (
                <ul className={styles.results}>
                  {list.map((x) => (
                    <li key={x.id}>
                      <span className={styles.resultText}>{words(x)}</span>
                      <Chip tone={x.state === 'accepted' ? 'ok' : x.state === 'rejected' ? 'red' : 'amber'}>
                        {x.state === 'draft' ? 'Waiting for a check' : x.state === 'accepted' ? 'Accepted' : 'Rejected'}
                      </Chip>
                      {x.state === 'draft' && canDecide ? (
                        <span className={styles.asides}>
                          <Button size="sm" onClick={() => void decide(x, 'accept')}>
                            Accept
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void decide(x, 'reject')}>
                            Reject
                          </Button>
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )
            }
          </Status>
          {waiting.length > 0 && !canDecide ? (
            <p className={styles.mut}>
              {family ? 'The Owner or a Checker decides on these.' : 'A checker decides on these in the Review queue.'}
            </p>
          ) : null}
          {problem ? (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          ) : null}
        </Panel>
      </section>

      <section id="tool-step-4" className={styles.stepPanel} aria-label="Done">
        <Panel title="5. Done">
          {accepted.length > 0 ? (
            <p className={styles.mut}>
              {accepted.length} checked {accepted.length === 1 ? 'result is' : 'results are'} kept
              {chosen ? ` with ${chosen.name}` : ''}.{' '}
              {fileHref ? (
                <Link className={styles.link} to={fileHref}>
                  See it on the file
                </Link>
              ) : null}
            </p>
          ) : (
            <p className={styles.mut}>When a result is accepted it is kept with the file and shows on the file&apos;s page.</p>
          )}
          {canExport ? (
            <div className={styles.footer}>
              <Button variant="ghost" icon="download" onClick={() => void exportAll()}>
                Export checked results
              </Button>
            </div>
          ) : null}
        </Panel>
      </section>
    </>
  );
}
