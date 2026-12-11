import { useState, type ReactNode } from 'react';
import { projects, type RunOut, type RunStep } from '../../../../../shared/contract/projects.ts';
import { ApiError, call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import type { IconName } from '../../../ui/Icon.tsx';
import { useResource } from '../hooks.ts';
import { Panel } from '../kit/Panel.tsx';
import kit from '../kit/kit.module.css';
import styles from './projects.module.css';

const STEP_WORDS: Record<string, string> = {
  upload: 'Upload',
  restore: 'Restoration',
  read: 'Reading',
  tags: 'Tags',
  faces: 'Faces',
  review: 'Review',
  export: 'Export',
  condition: 'Condition',
  approval: 'Approval',
  notify: 'Tell someone',
};
const STATE: Record<RunStep['state'], { words: string; icon: IconName; tone: ChipTone }> = {
  waiting: { words: 'Not reached', icon: 'clock', tone: 'neutral' },
  working: { words: 'Working', icon: 'refresh', tone: 'teal' },
  person: { words: 'Waiting for a person', icon: 'user', tone: 'amber' },
  done: { words: 'Done', icon: 'check', tone: 'ok' },
  not_connected: { words: 'Not connected', icon: 'cpu', tone: 'amber' },
  skipped: { words: 'Passed over', icon: 'chev', tone: 'neutral' },
  sent_back: { words: 'Sent back', icon: 'undo', tone: 'red' },
  stopped: { words: 'Stopped', icon: 'stop', tone: 'red' },
  failed: { words: 'Failed', icon: 'alert', tone: 'red' },
};
const STATUS: Record<RunOut['status'], { words: string; tone: ChipTone }> = {
  queued: { words: 'Waiting to start', tone: 'neutral' },
  running: { words: 'Running', tone: 'teal' },
  waiting: { words: 'Waiting for a person', tone: 'amber' },
  done: { words: 'Done', tone: 'ok' },
  sent_back: { words: 'Sent back', tone: 'red' },
  stopped: { words: 'Stopped', tone: 'red' },
  failed: { words: 'Failed', tone: 'red' },
  not_connected: { words: 'Not connected', tone: 'amber' },
};
const GOING = new Set<RunOut['status']>(['queued', 'running', 'waiting']);
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** Where a step points: the Review queue while a person is needed, or the PDF an Export step made. */
function StepLink({ s }: { s: RunStep }): ReactNode {
  if (!s.to) return null;
  if (s.to.startsWith('/api/'))
    return (
      <a className={kit.link} href={s.to} download>
        Download the PDF
      </a>
    );
  return s.state === 'person' ? (
    <Link className={kit.link} to={s.to}>
      Open the Review queue
    </Link>
  ) : null;
}

/** The project's workflow runs: each step with its state and the plain reason, a link to Review while a person is needed, Stop for Admins, and Run this workflow now. */
export function RunsPanel({ projectId }: { projectId: string }): ReactNode {
  const q = useResource(() => call(projects.runs, {}, { id: projectId }), `project-runs-${projectId}`, 5000);
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState('');
  const runs = q.data?.runs ?? [];
  const may = q.data?.may ?? { start: false, stop: false };
  if (runs.length === 0 && !may.start) return null;
  const act = async (key: string, fn: () => Promise<string>): Promise<void> => {
    setBusy(key);
    try {
      setSaid(await fn());
      q.reload();
    } catch (e) {
      setSaid(say(e));
    } finally {
      setBusy('');
    }
  };
  return (
    <Panel
      title="Workflow runs"
      aside={
        may.start ? (
          <Button
            size="sm"
            icon="play"
            state={busy === 'start' ? 'loading' : 'idle'}
            onClick={() =>
              void act('start', async () => {
                const r = await call(projects.runNow, {}, { id: projectId });
                return r.started === 0
                  ? 'Every file here already has a run going.'
                  : `Started ${r.started} ${r.started === 1 ? 'run' : 'runs'}${r.going > 0 ? `; ${r.going} already going` : ''}.`;
              })
            }
          >
            Run this workflow now
          </Button>
        ) : null
      }
    >
      {q.data?.workflowName ? (
        <p className={kit.mutInline}>
          Workflow: <b>{q.data.workflowName}</b>
        </p>
      ) : null}
      {said ? (
        <p className={kit.mutInline} role="status">
          {said}
        </p>
      ) : null}
      {runs.length === 0 ? <p className={kit.empty}>No runs yet. Run this workflow now sends the files already here through it.</p> : null}
      <ul className={styles.runs}>
        {runs.map((r) => (
          <li key={r.id} className={styles.run}>
            <span>
              <b>{r.workflowName}</b> for {r.fileName ?? 'a file you cannot see'}
              <span className={kit.mutInline}>
                {' '}
                · {r.trigger === 'auto' ? 'Started by itself' : `Started by ${r.by}`} on {r.created.slice(0, 10)} · settings version{' '}
                {r.settingsVersion}
              </span>
            </span>
            <span className={styles.runEnd}>
              <Chip tone={STATUS[r.status].tone}>{STATUS[r.status].words}</Chip>
              {may.stop && GOING.has(r.status) ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon="stop"
                  state={busy === r.id ? 'loading' : 'idle'}
                  onClick={() =>
                    void act(r.id, async () => {
                      await call(projects.stopRun, {}, { id: projectId, run: r.id });
                      return `Stopped the run for ${r.fileName ?? 'the file'}.`;
                    })
                  }
                >
                  Stop
                </Button>
              ) : null}
            </span>
            <ol className={styles.runSteps} aria-label="Steps">
              {r.steps.map((s) => (
                <li key={s.id} className={styles.runStep}>
                  <Chip tone={STATE[s.state].tone} icon={STATE[s.state].icon}>
                    {STEP_WORDS[s.kind] ?? s.kind}: {STATE[s.state].words}
                  </Chip>
                  {s.note && s.state !== 'waiting' ? <span className={kit.mutInline}>{s.note}</span> : null}
                  <StepLink s={s} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
