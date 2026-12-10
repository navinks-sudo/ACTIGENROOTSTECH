import type { ReactNode } from 'react';
import { projects } from '../../../../../shared/contract/projects.ts';
import { call } from '../../../api.ts';
import { Chip } from '../../../ui/Chip.tsx';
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

/** Runs this project started by itself when files arrived. Shown only when there are some. Nothing here has made output: steps that need the engine say so. */
export function RunsPanel({ projectId }: { projectId: string }): ReactNode {
  const q = useResource(() => call(projects.runs, {}, { id: projectId }), `project-runs-${projectId}`);
  const runs = q.data?.runs ?? [];
  if (runs.length === 0) return null;
  return (
    <Panel title="Started by itself">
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
            <Chip tone={r.status === 'failed' ? 'red' : r.status === 'done' ? 'ok' : 'neutral'}>
              {r.status === 'queued' ? 'Waiting' : r.status === 'done' ? 'Done' : r.status === 'failed' ? 'Failed' : 'Not connected'}
            </Chip>
            <ol className={styles.runSteps} aria-label="Steps">
              {r.steps.map((s) => (
                <li key={s.id}>
                  <Chip tone={s.state === 'not_connected' ? 'amber' : 'neutral'}>
                    {STEP_WORDS[s.kind] ?? s.kind}: {s.state === 'not_connected' ? 'Not connected' : 'Waiting'}
                  </Chip>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
      <p className={kit.mutInline}>
        Steps marked Not connected need the reading engine, which is not connected. Nothing has been made for them.
      </p>
    </Panel>
  );
}
