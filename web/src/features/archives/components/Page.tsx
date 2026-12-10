import type { ReactNode } from 'react';
import { Icon } from '../../../ui/Icon.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Link } from '../../../router.tsx';
import { RequestAccessCard, type ApiError, type Data } from '../data.ts';
import styles from './Page.module.css';

export interface PageProps {
  title: string;
  sub?: string;
  /** Where this page sits, for example "Collections". Each part may be a link. */
  crumbs?: readonly { label: string; to?: string }[];
  actions?: ReactNode;
  children: ReactNode;
}
/** The heading every Archives and Admin page starts with. The heading takes focus when the page opens, so a screen reader starts at the top. */
export function Page({ title, sub, crumbs, actions, children }: PageProps): ReactNode {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          {crumbs?.length ? (
            <nav aria-label="Where you are" className={styles.crumbs}>
              {crumbs.map((c, i) => (
                <span key={c.label}>
                  {i > 0 ? ' / ' : ''}
                  {c.to ? <Link to={c.to}>{c.label}</Link> : <b>{c.label}</b>}
                </span>
              ))}
            </nav>
          ) : null}
          <h1 tabIndex={-1} className={styles.h1}>
            {title}
          </h1>
          {sub ? <p className={styles.sub}>{sub}</p> : null}
        </div>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

/** Loading, failed, refused and ready, drawn the same way on every page of this area. A refusal is never a dead end: it says who decides. */
export function Loaded<T>({
  q,
  children,
  feature,
  title,
}: {
  q: Data<T>;
  children: (data: T) => ReactNode;
  feature?: number;
  /** For a page whose own heading depends on the data: what to call the page when the data cannot be had, so there is still one main heading. */
  title?: string;
}): ReactNode {
  if (q.status === 'error' && q.error) {
    const fail = <Failure error={q.error} onRetry={q.reload} {...(feature === undefined ? {} : { feature })} />;
    return title ? <Page title={title}>{fail}</Page> : fail;
  }
  if (!q.data) return <div className={styles.loading} role="status" aria-label="Loading" />;
  return <>{children(q.data)}</>;
}
function Failure({ error, onRetry, feature }: { error: ApiError; onRetry: () => void; feature?: number }): ReactNode {
  if (error.status === 403) return <RequestAccessCard error={error} {...(feature === undefined ? {} : { feature })} />;
  return (
    <div className={styles.fail} role="alert">
      <Icon name="alert" size={22} />
      <p>{error.message}</p>
      <Button variant="ghost" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** Says plainly that a part needs an AI model that is not set up. Nothing ran and nothing was charged. */
export function NotConnected({ what, children }: { what: string; children?: ReactNode }): ReactNode {
  return (
    <div className={styles.notConnected} role="note">
      <Icon name="alert" size={18} />
      <div>
        <b>Not connected.</b>{' '}
        {children ?? `${what} needs an AI model, and none is set up yet. Nothing ran and nothing was charged. You can do this by hand.`}
      </div>
    </div>
  );
}
