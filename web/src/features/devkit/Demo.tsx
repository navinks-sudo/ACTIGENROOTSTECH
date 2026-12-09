import { useState, type ReactNode } from 'react';
import { IconButton } from '../../ui/Button.tsx';
import styles from './DevKit.module.css';

/** One thing on the kit page: a title, what it shows, and a button that plays any entrance animation again. */
export function Demo({
  title,
  note,
  children,
  replay = true,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  replay?: boolean;
}): ReactNode {
  const [run, setRun] = useState(0);
  return (
    <section className={styles.demo} aria-label={title}>
      <header className={styles.demoHead}>
        <h3 className={styles.h3}>{title}</h3>
        {replay ? (
          <IconButton icon="refresh" label={`Play ${title} again`} size="sm" iconMotion="spin" onClick={() => setRun((n) => n + 1)} />
        ) : null}
      </header>
      {note ? <p className={styles.note}>{note}</p> : null}
      <div key={run} className={styles.stage}>
        {children}
      </div>
    </section>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }): ReactNode {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className={styles.h2}>
        {title}
      </h2>
      <div className={styles.grid}>{children}</div>
    </section>
  );
}
