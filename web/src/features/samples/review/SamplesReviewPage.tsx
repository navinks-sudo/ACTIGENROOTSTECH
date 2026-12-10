import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import { MotionPreference, usePrefersReducedMotion } from '../../../motion/preference.tsx';
import { Button, ToggleButton } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/index.ts';
import { navigate, useRoute } from '../../../router.tsx';
import { CATEGORIES, SAMPLE_COUNT } from '../index.ts';
import { SampleResult } from '../SampleResult.tsx';
import styles from './Review.module.css';

const ALL = CATEGORIES.flatMap((c) => c.items);

/** /dev/samples: every prepared result, for reviewers. One at a time with a picker, or all 161 on one page. Not served in production. */
export function SamplesReviewPage(): ReactNode {
  const asked = usePrefersReducedMotion();
  const [forced, setForced] = useState<boolean | null>(null);
  const reduced = forced ?? asked;
  const { query } = useRoute();
  const everything = query.get('all') === '1';
  const picked = Number(query.get('n') ?? ALL[0]?.no ?? 1);
  const at = Math.max(
    0,
    ALL.findIndex((s) => s.no === picked),
  );
  const current = ALL[at];
  const kinds = useMemo(() => (current ? [...new Set(current.blocks.map((b) => b.kind))].join(', ') : ''), [current]);
  const go = (no: number): void => navigate(`/dev/samples?n=${no}`, true);
  const pick = (e: ChangeEvent<HTMLSelectElement>): void => go(Number(e.target.value));
  const step = (d: number): void => {
    const next = ALL[(at + d + ALL.length) % ALL.length];
    if (next) go(next.no);
  };
  return (
    <MotionPreference reduced={reduced}>
      <main className={styles.page}>
        <header className={styles.top}>
          <h1 className={styles.h1}>Prepared results</h1>
          <p className={styles.note}>
            For designers and developers. The prepared example of each of the {SAMPLE_COUNT} features, as the tool page shows it under the
            Task card. All names and numbers are made up. This page does not exist in production.
          </p>
          <div className={styles.row}>
            <label className={styles.pick}>
              <span>Feature</span>
              <select value={current?.no ?? 1} onChange={pick} disabled={everything}>
                {CATEGORIES.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {c.items.map((s) => (
                      <option key={s.no} value={s.no}>
                        {s.no}. {s.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <Button variant="ghost" size="sm" onClick={() => step(-1)} disabled={everything}>
              Previous
            </Button>
            <Button variant="ghost" size="sm" onClick={() => step(1)} disabled={everything}>
              Next
            </Button>
            <ToggleButton
              size="sm"
              pressed={everything}
              onPressedChange={(on) => navigate(on ? '/dev/samples?all=1' : `/dev/samples?n=${current?.no ?? 1}`, true)}
            >
              All {SAMPLE_COUNT} on one page
            </ToggleButton>
            <ToggleButton size="sm" pressed={reduced} onPressedChange={setForced} icon="eye">
              Reduced motion
            </ToggleButton>
          </div>
          {everything ? (
            <nav aria-label="Steps" className={styles.nav}>
              {CATEGORIES.map((c) => (
                <a key={c.id} href={`#${c.id}`}>
                  {c.name} ({c.items.length})
                </a>
              ))}
            </nav>
          ) : null}
        </header>
        {everything ? (
          CATEGORIES.map((c) => (
            <section key={c.id} id={c.id} className={styles.section}>
              <h2 className={styles.h2}>
                {c.name} <span className={styles.count}>{c.items.length}</span>
              </h2>
              {c.items.map((s) => (
                <article key={s.no} id={`f${s.no}`} className={styles.item} data-feature={s.no}>
                  <h3 className={styles.h3}>
                    {s.no}. {s.name}
                  </h3>
                  <SampleResult no={s.no} />
                </article>
              ))}
            </section>
          ))
        ) : current ? (
          <article className={styles.item} data-feature={current.no}>
            <h2 className={styles.h2}>
              {current.no}. {current.name}
            </h2>
            <p className={styles.kinds}>
              Kinds in this result: <Chip tone="neutral">{kinds}</Chip>
            </p>
            <SampleResult no={current.no} />
          </article>
        ) : null}
      </main>
    </MotionPreference>
  );
}
