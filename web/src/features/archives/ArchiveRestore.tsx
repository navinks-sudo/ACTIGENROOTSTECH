// Module 3 on an archive's file page: the same two views as the Studio. Staff who may run or check the clean-up (feature 14 Full or
// Limited) get the Studio view; readers get the shown copy, its label and the original. The server decides which view each role may have.
import { useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { restoration } from '../../../../shared/contract/restoration.ts';
import { ApiError, call } from '../../api.ts';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { useData } from '../../ui.tsx';
import { Compare } from '../record/Compare.tsx';
import { CleanPanel, History, ResultReport } from '../studio/measure/RestoreStudio.tsx';
import styles from '../studio/measure/measure.module.css';

const say = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.');

export function ArchiveRestore({ file }: { file: FileOut }): ReactNode {
  const level = useLevel();
  const lv = level(14);
  const staff = lv === 'Full' || lv === 'Limited';
  const q = useData(
    () => call(restoration.results, { view: staff ? 'studio' : 'simple', page: 1 }, { id: file.id }),
    `restoration-${file.id}-${staff ? 's' : 'p'}`,
  );
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  if (!file.mime.startsWith('image/')) return null;
  const picture = `/api/files/${file.id}/content?inline=1`;
  const history = q.data?.history ?? [];
  const latest = history.find((r) => r.id === picked) ?? history[0] ?? null;
  const shown = q.data?.shown ?? null;
  const review = async (decision: 'accept' | 'reject'): Promise<void> => {
    if (!latest) return;
    setBusy(true);
    setSaid('');
    try {
      await call(restoration.review, { decision, note: '' }, { rid: latest.id });
      setSaid(
        decision === 'accept'
          ? 'Accepted. This copy is the one shown.'
          : 'Rejected. The original is shown again; the copy stays in the history.',
      );
      q.reload();
    } catch (e) {
      setSaid(say(e));
    }
    setBusy(false);
  };
  const after = staff ? latest?.image : shown?.image;
  const label = staff
    ? latest?.review === 'rejected'
      ? 'Rejected: the original is shown'
      : (latest?.label ?? 'Original')
    : (shown?.label ?? 'Original');
  return (
    <section className={styles.cols} aria-label="Clean up">
      <div className={styles.pic}>
        {after ? (
          <Compare before={picture} after={after} alt={file.name} afterLabel={label} />
        ) : (
          <img className={styles.solo} src={picture} alt={file.name} />
        )}
        {staff && latest?.decision === 'enhanced' ? (
          <div className={styles.picBar}>
            <span className={styles.grow} />
            <Button
              size="sm"
              variant="ghost"
              icon="x"
              disabled={busy || latest.review === 'rejected'}
              onClick={() => void review('reject')}
            >
              Reject
            </Button>
            <Button size="sm" icon="check" disabled={busy || latest.review === 'accepted'} onClick={() => void review('accept')}>
              Accept
            </Button>
          </div>
        ) : null}
        {said ? <p role="status">{said}</p> : null}
      </div>
      <div className={styles.cards}>
        {staff ? (
          <>
            <CleanPanel file={file} src={picture} mayRun={lv === 'Full'} latest={latest} onDone={() => (setPicked(''), q.reload())} />
            {latest ? <ResultReport r={latest} /> : null}
            {history.length > 1 ? (
              <section className={styles.card} aria-label="Earlier results">
                <h2>Earlier results</h2>
                <History rows={history} picked={latest?.id ?? ''} onPick={setPicked} />
              </section>
            ) : null}
          </>
        ) : (
          <section className={styles.card} aria-label="What is shown">
            <div className={styles.cardHead}>
              <h2>What is shown</h2>
              <Chip tone={shown ? 'teal' : 'neutral'} icon={shown ? 'wand' : 'shield'}>
                {shown?.label ?? 'Original'}
              </Chip>
            </div>
            <p className={styles.mut}>
              {shown
                ? 'A cleaned copy is shown. Drag the handle to see the original, which is never changed.'
                : 'The original is shown. No cleaned copy has been kept for it.'}
            </p>
          </section>
        )}
      </div>
    </section>
  );
}
