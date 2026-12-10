import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import enter from '../../motion/enter.module.css';
import { sizeText } from '../home/logic.ts';
import type { QueueRow } from './useUploadQueue.ts';
import styles from './Add.module.css';

const ICON = { image: 'image', audio: 'mic', video: 'video', paper: 'file' } as const;
const WORD = { waiting: 'Waiting', sending: 'Saving', done: 'Added', failed: 'Not added' } as const;

/** One file in the list: its name and size, where it has got to, and (when it is saved) a link to open it. The main part is a button that shows this file's steps on the right. */
export function FileRow({
  row,
  index,
  selected,
  onSelect,
}: {
  row: QueueRow;
  index: number;
  selected: boolean;
  onSelect: () => void;
}): ReactNode {
  return (
    <li className={cx(enter.in, styles.fileRow, selected && styles.selected)} style={cssVars({ '--i': Math.min(index, 6) })}>
      <button type="button" className={styles.pick} aria-pressed={selected} onClick={onSelect}>
        <span className={styles.kind}>
          <Icon name={ICON[row.kind]} size={20} />
        </span>
        <span className={styles.main}>
          <span className={styles.top}>
            <b className={styles.name}>{row.file.name}</b>
            <span className={styles.size}>{sizeText(row.file.size)}</span>
            <span className={cx(styles.state, styles[row.state])}>
              {row.state === 'sending' ? <span className={styles.dot} aria-hidden="true" /> : null}
              {row.state === 'done' ? <Icon name="check" size={13} strokeWidth={2.5} motion="draw" /> : null}
              {WORD[row.state]}
            </span>
          </span>
          {row.state === 'sending' ? (
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`Saving ${row.file.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={row.pct}
            >
              <i style={cssVars({ '--p': row.pct / 100 })} />
            </span>
          ) : null}
          {row.state === 'failed' ? (
            <span className={styles.problem} role="alert">
              {row.error}
            </span>
          ) : null}
          {row.state === 'done' && row.saved ? (
            <span className={styles.sub}>
              {row.saved.scan === 'clean'
                ? 'Saved safely and checked for viruses'
                : 'Saved safely. Not checked for viruses: the scanner is not installed'}
            </span>
          ) : null}
        </span>
      </button>
      {row.saved ? (
        <Link to={`/app/files/${row.saved.id}`} className={styles.open}>
          Open
        </Link>
      ) : null}
    </li>
  );
}
