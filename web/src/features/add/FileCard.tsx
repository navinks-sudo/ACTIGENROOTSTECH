import type { ReactNode } from 'react';
import { PipelineSteps } from '../../motion/PipelineSteps.tsx';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import { sizeText } from '../home/logic.ts';
import { stepsFor } from './steps.ts';
import type { QueueRow } from './useUploadQueue.ts';
import styles from './Add.module.css';

const ICON = { image: 'image', audio: 'mic', video: 'video', paper: 'file' } as const;

/** The card on the right: the steps for the chosen file, its own picture (with a scan line while it is being sent) and what happens next. */
export function FileCard({ row }: { row: QueueRow | undefined }): ReactNode {
  return (
    <section className={styles.card} aria-labelledby="file-title">
      <header className={styles.cardHead}>
        <h2 id="file-title" className={styles.cardTitle}>
          {row ? row.file.name : 'Your files'}
        </h2>
        {row?.state === 'sending' ? (
          <span className={styles.live}>
            <span className={styles.dot} aria-hidden="true" />
            Live
          </span>
        ) : null}
      </header>
      <PipelineSteps steps={stepsFor(row)} label={row ? `Steps for ${row.file.name}` : 'What happens to a file you add'} />
      {row ? (
        <div className={cx(styles.preview, row.state === 'sending' && styles.scanning)}>
          {row.preview ? (
            <img src={row.preview} alt="" />
          ) : (
            <span className={styles.facts}>
              <Icon name={row.kind === 'image' ? 'image' : ICON[row.kind]} size={34} strokeWidth={1.5} />
              <span>{sizeText(row.file.size)}</span>
            </span>
          )}
        </div>
      ) : null}
      <p className={styles.note}>
        You can leave this page. Your files are saved safely and the original is never changed. Reading is not connected yet, so nothing
        else happens to them.
      </p>
    </section>
  );
}
