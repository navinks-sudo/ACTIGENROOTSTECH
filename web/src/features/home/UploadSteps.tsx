import type { ReactNode } from 'react';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { UploadRow } from './logic.ts';
import styles from './UploadSteps.module.css';

const WORD = { running: 'Working', done: 'Done', notConnected: 'Not connected' } as const;

/** The steps of one file being added, as Add anything draws them: a name, a bar and a word. Saving fills its bar for real. The steps that need the AI engine stay empty and say "Not connected". */
export function UploadSteps({ rows, name }: { rows: readonly UploadRow[]; name: string }): ReactNode {
  return (
    <ol className={styles.steps} aria-label={`Steps for ${name}`}>
      {rows.map((r) => (
        <li key={r.id} className={cx(styles.step, styles[r.state])}>
          <b className={styles.name}>{r.label}</b>
          {r.pct === undefined ? (
            <span className={styles.track} aria-hidden="true" />
          ) : (
            <span
              className={styles.track}
              role="progressbar"
              aria-label={`${r.label} ${name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={r.pct}
            >
              <i className={styles.fill} style={cssVars({ '--p': r.pct / 100 })} />
            </span>
          )}
          <span className={styles.word}>
            {r.state === 'done' ? <Icon name="check" size={14} strokeWidth={2.5} motion="draw" /> : null}
            {r.state === 'running' && r.pct !== undefined ? `${r.pct}%` : WORD[r.state]}
          </span>
        </li>
      ))}
    </ol>
  );
}
