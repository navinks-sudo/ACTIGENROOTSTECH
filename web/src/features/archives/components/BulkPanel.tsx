import type { ReactNode } from 'react';
import { CountUp } from '../../../motion/CountUp.tsx';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Card } from '../../../ui/Card.tsx';
import { NotConnected } from './Page.tsx';
import styles from './BulkPanel.module.css';

export interface BulkPanelProps {
  /** Items with no record yet. */
  queued: number;
  /** Items whose record is accepted. */
  done: number;
  /** Items whose record is a draft that still needs a second look. */
  needChecking: number;
  /** The "Bulk process" button was pressed. */
  asked: boolean;
  /** Whether an AI engine is set up. Today none is. */
  engineConnected: boolean;
  /** What the engine said when it was asked, if it was. */
  result: string | null;
}

/** The three numbers are counted from the records, so they change when a record is accepted, and the number runs to its new value. */
export function BulkPanel({ queued, done, needChecking, asked, engineConnected, result }: BulkPanelProps): ReactNode {
  const total = queued + done + needChecking;
  return (
    <Card as="section" className={styles.panel}>
      <h2 className={styles.h2}>Bulk processing</h2>
      <dl className={styles.rows}>
        <div className={styles.row}>
          <dt>Queued</dt>
          <dd>
            <CountUp value={queued} ms={900} />
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Done</dt>
          <dd>
            <CountUp value={done} ms={900} />
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Need checking</dt>
          <dd>
            <CountUp value={needChecking} ms={900} />
          </dd>
        </div>
      </dl>
      <ProgressBar label="Items done" value={total ? (done / total) * 100 : 0} />
      <p className={styles.note}>Queued: no record yet. Done: record accepted. Need checking: a draft waiting for a second person.</p>
      {asked && !engineConnected ? <NotConnected what="Reading many items at once" /> : null}
      {result ? <p className={styles.note}>{result}</p> : null}
    </Card>
  );
}
