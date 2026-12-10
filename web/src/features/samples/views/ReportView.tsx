import type { ReactNode } from 'react';
import { Chip } from '../../../ui/index.ts';
import type { ReportBlock } from '../types.ts';
import { Figure } from './parts.tsx';
import styles from '../Sample.module.css';

export function ReportView({ b }: { b: ReportBlock }): ReactNode {
  const body = (
    <article className={styles.report}>
      {b.sections.map((s) => (
        <section key={s.heading}>
          <h4>{s.heading}</h4>
          <p>{s.body}</p>
          {s.cites?.length ? (
            <p className={styles.chips} aria-label={`Sources for ${s.heading}`}>
              {s.cites.map((c) => (
                <Chip key={c} tone="neutral" icon="link">
                  {c}
                </Chip>
              ))}
            </p>
          ) : null}
        </section>
      ))}
      {b.sources?.length ? (
        <section>
          <h4>Sources</h4>
          <ul className={styles.plain}>
            {b.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
  return b.picture ? (
    <div className={styles.two}>
      <Figure id={b.picture} />
      {body}
    </div>
  ) : (
    body
  );
}
