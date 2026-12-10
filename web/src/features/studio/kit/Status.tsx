import type { ReactNode } from 'react';
import { Button } from '../../../ui/Button.tsx';
import type { Resource } from '../hooks.ts';
import styles from './kit.module.css';

/** Shows what a load is doing: a quiet skeleton while it works, a plain sentence and a retry if it failed, and the page once it has arrived. */
export function Status<T>({ q, children, rows = 4 }: { q: Resource<T>; children: (data: T) => ReactNode; rows?: number }): ReactNode {
  if (q.status === 'ready') return <>{children(q.data)}</>;
  if (q.status === 'error')
    return (
      <div className={styles.problem} role="alert">
        <h1 tabIndex={-1}>{q.error.status === 403 ? 'This page is not open to you.' : 'This page could not load.'}</h1>
        <p>{q.error.message}</p>
        <Button variant="ghost" size="sm" icon="refresh" iconMotion="spin" onClick={q.reload}>
          Try again
        </Button>
      </div>
    );
  return (
    <div className={styles.skeleton} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_x, i) => (
        <span key={i} />
      ))}
    </div>
  );
}
