import type { ReactNode } from 'react';
import { Icon } from '../ui/Icon.tsx';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { cx } from '../ui/cx.ts';
import styles from './PipelineSteps.module.css';

/** waiting: not started. running: working now. done. failed. skipped: not needed. notConnected: this step needs something that is not switched on, and the detail says what. */
export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'skipped' | 'notConnected';
export interface PipelineStep {
  id: string;
  label: string;
  state: StepState;
  /** One plain sentence under the label. */
  detail?: string;
}

const WORDS: Record<StepState, string> = {
  waiting: 'Waiting',
  running: 'Working',
  done: 'Done',
  failed: 'Stopped',
  skipped: 'Skipped',
  notConnected: 'Not connected',
};

function Mark({ state }: { state: StepState }): ReactNode {
  if (state === 'done') return <Icon name="check" size={16} strokeWidth={2.5} motion="draw" />;
  if (state === 'failed') return <Icon name="alert" size={16} />;
  if (state === 'running') return <span className={styles.spin} />;
  return <span className={styles.dot} />;
}

/** The steps a file goes through (Reading, Restoring, Organising). The step that is running turns; a finished step draws its check mark. A step that cannot run says "Not connected" and why, never a fake result. */
export function PipelineSteps({ steps, label }: { steps: readonly PipelineStep[]; label: string }): ReactNode {
  const now = steps.find((s) => s.state === 'running') ?? steps.find((s) => s.state === 'failed');
  return (
    <>
      <ol className={styles.steps} aria-label={label}>
        {steps.map((s) => (
          <li key={s.id} className={cx(styles.step, styles[s.state])}>
            <span className={styles.mark} aria-hidden="true">
              <Mark state={s.state} />
            </span>
            <span className={styles.text}>
              <span className={styles.name}>
                {s.label} <span className={styles.state}>{WORDS[s.state]}</span>
              </span>
              {s.detail ? <span className={styles.detail}>{s.detail}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      <VisuallyHidden>
        <span role="status">{now ? `${now.label}: ${WORDS[now.state]}` : ''}</span>
      </VisuallyHidden>
    </>
  );
}
