import type { ReactNode } from 'react';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import type { Resource } from '../hooks.ts';
import styles from './kit.module.css';

/** Shows what a load is doing: a quiet skeleton while it works, a plain sentence and a retry if it failed, and the page once it has arrived. */
export function Status<T>({
  q,
  children,
  rows = 4,
  missing = 'This is not here.',
}: {
  q: Resource<T>;
  children: (data: T) => ReactNode;
  rows?: number;
  /** The heading when the thing asked for does not exist (for example "This file is not here."). */
  missing?: string;
}): ReactNode {
  const family = useMe().accountType === 'individual';
  if (q.status === 'ready') return <>{children(q.data)}</>;
  if (q.status === 'error' && q.error.status === 404)
    return (
      <div className={styles.problem} role="alert">
        <h1 tabIndex={-1}>{missing}</h1>
        <p>{q.error.message}</p>
        <Link className={styles.link} to={family ? '/app/home' : '/studio/projects'}>
          {family ? 'Back to Home' : 'Back to the projects'}
        </Link>
      </div>
    );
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
