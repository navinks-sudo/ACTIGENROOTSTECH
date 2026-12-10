import { useState, type ReactNode } from 'react';
import { PAGE_STATE_WORDS, PAGE_STATES, studio, type DocPage, type StudioBatchDetail } from '../../../../../shared/contract/studio.ts';
import { ApiError, call } from '../../../api.ts';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Link } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Panel } from '../kit/Panel.tsx';
import kit from '../kit/kit.module.css';
import { isWorking, PageChip } from './PageChip.tsx';
import styles from './batches.module.css';

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
const STOPPABLE = (p: DocPage): boolean => isWorking(p.state) || p.state === 'needs_review' || p.state === 'ready' || p.state === 'failed';

/** Every page of a page run: where it stands, why, and Retry or Cancel where that makes sense. */
export function PagesPanel({ d, reload }: { d: StudioBatchDetail; reload: () => void }): ReactNode {
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const act = async (key: string, run: () => Promise<unknown>): Promise<void> => {
    setBusy(key);
    setProblem('');
    try {
      await run();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy('');
    reload();
  };
  const id = d.batch.id;
  const total = d.pages.length;
  const past = d.pages.filter((p) => !isWorking(p.state)).length;
  const counts = PAGE_STATES.map((s) => [s, d.pages.filter((p) => p.state === s).length] as const).filter(([, n]) => n > 0);
  const stoppable = d.pages.filter(STOPPABLE).length;
  return (
    <Panel
      title="Pages"
      aside={
        d.may.run && stoppable > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            state={busy === 'all' ? 'loading' : 'idle'}
            onClick={() => void act('all', () => call(studio.cancelPages, {}, { id }))}
          >
            Cancel all ({stoppable})
          </Button>
        ) : null
      }
    >
      <ProgressBar
        value={total === 0 ? 0 : (past / total) * 100}
        label={`${past} of ${total} pages have gone as far as they can`}
        showValue
      />
      <ul className={styles.counts} aria-label="Pages in each state">
        {counts.map(([s, n]) => (
          <li key={s}>
            <PageChip state={s} /> <b>{n}</b>
          </li>
        ))}
      </ul>
      {problem ? (
        <p className={kit.problemText} role="alert">
          {problem}
        </p>
      ) : null}
      {d.files.map((f) => {
        const mine = d.pages.filter((p) => p.fileId === f.id);
        if (mine.length === 0) return null;
        return (
          <section key={f.id} aria-label={f.name}>
            <h3 className={styles.fileHead}>
              <Link className={kit.link} to={`/studio/files/${f.id}/read`}>
                {f.name}
              </Link>
            </h3>
            <ul className={styles.pages}>
              {mine.map((p) => (
                <li key={p.id} className={styles.pageRow}>
                  <span>Page {p.page}</span>
                  <PageChip state={p.state} />
                  <small>
                    {p.reason || PAGE_STATE_WORDS[p.state]}
                    {p.notCleaned ? ' · Not cleaned: the original was used' : ''}
                    {p.blank ? ' · Blank page' : ''}
                  </small>
                  <span className={kit.rowActions}>
                    {p.notCleaned ? <Chip>Not cleaned</Chip> : null}
                    {d.may.run && p.state === 'failed' ? (
                      <Button
                        size="sm"
                        state={busy === p.id ? 'loading' : 'idle'}
                        onClick={() => void act(p.id, () => call(studio.retryPages, { pageIds: [p.id] }, { id }))}
                      >
                        Retry
                      </Button>
                    ) : null}
                    {d.may.run && STOPPABLE(p) ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        state={busy === `x${p.id}` ? 'loading' : 'idle'}
                        onClick={() => void act(`x${p.id}`, () => call(studio.cancelPages, { pageIds: [p.id] }, { id }))}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Panel>
  );
}
