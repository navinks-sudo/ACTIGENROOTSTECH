import type { ReactNode } from 'react';
import { Chip } from '../../ui/index.ts';
import { sampleFor } from './records/index.ts';
import { PICS } from './pictures.ts';
import { usedPictures } from './used.ts';
import { BlockView } from './views/BlockView.tsx';
import styles from './Sample.module.css';

export const SAMPLE_NOTE = 'This is a prepared example. It is not a reading of your file.';

/** The prepared result for one of the 161 features. Always says Sample; says "AI draft · you decide" when a real run would be made by AI. Never claims anything about the person's own files. */
export function SampleResult({ no }: { no: number }): ReactNode {
  const s = sampleFor(no);
  if (!s) return <p role="status">There is no prepared example for feature {no}.</p>;
  const pics = usedPictures(s);
  return (
    <section className={styles.result} data-sample={no} aria-label="Prepared example">
      <div className={styles.head}>
        <div className={styles.tags}>
          <span data-sample-tag="">
            <Chip tone="teal" icon="tag">
              Sample
            </Chip>
          </span>
          {s.ai ? (
            <span data-ai-tag="">
              <Chip tone="amber" icon="sparkle">
                AI draft · you decide
              </Chip>
            </span>
          ) : null}
        </div>
        <p className={styles.note}>{SAMPLE_NOTE}</p>
        <p className={styles.note}>{s.shows}</p>
        {s.note ? <p className={styles.note}>{s.note}</p> : null}
      </div>
      <div className={styles.blocks}>
        {s.blocks.map((b, i) => (
          <BlockView key={i} block={b} index={i} />
        ))}
      </div>
      {pics.length ? (
        <details className={styles.credits}>
          <summary>Picture credits ({pics.length})</summary>
          <ul>
            {pics.map((id) => (
              <li key={id}>{PICS[id].credit}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
