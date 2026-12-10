import { useState, type ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { DropArea } from './DropArea.tsx';
import { FileCard } from './FileCard.tsx';
import { FileRow } from './FileRow.tsx';
import { useUploadQueue } from './useUploadQueue.ts';
import styles from './Add.module.css';

/** Add anything (S4-02): drop or choose files, see each one's own progress, and the steps for the one you pick. Saving is real; reading, tidying and finding need the AI engine, which is not connected. */
export function AddPage(): ReactNode {
  const me = useMe();
  const { rows, add, clear } = useUploadQueue(() => undefined);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = rows.find((r) => r.key === picked) ?? rows.at(-1);
  const finished = rows.filter((r) => r.state === 'done' || r.state === 'failed').length;
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 id="page-title" tabIndex={-1} className={styles.h1}>
            Add anything
          </h1>
          <p className={styles.sub}>Photos, letters, tapes, films. You can add many at once.</p>
        </div>
        {me.balance ? (
          <Link to="/app/credits" className={styles.credits} aria-label={`${me.balance.available} credits`}>
            <Icon name="sparkle" size={14} />
            {me.balance.available} credits
          </Link>
        ) : null}
      </header>
      <div className={styles.cols}>
        <div className={styles.left}>
          <DropArea
            onFiles={(files) => {
              setPicked(null);
              add(files);
            }}
          />
          {rows.length > 0 ? (
            <section aria-labelledby="files-title">
              <header className={styles.listHead}>
                <h2 id="files-title" className={styles.h2}>
                  {rows.length === 1 ? '1 file' : `${rows.length} files`}
                </h2>
                <span className={styles.sub}>No credits are used: reading is not connected</span>
                {finished > 0 ? (
                  <button type="button" className={styles.clear} onClick={clear}>
                    Clear finished
                  </button>
                ) : null}
              </header>
              <ul className={styles.list}>
                {rows.map((r, i) => (
                  <FileRow key={r.key} row={r} index={i} selected={r.key === shown?.key} onSelect={() => setPicked(r.key)} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <FileCard row={shown} />
      </div>
    </div>
  );
}
