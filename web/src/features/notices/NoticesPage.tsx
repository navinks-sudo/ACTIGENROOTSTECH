import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { notices, type Notice } from '../../../../shared/contract/home.ts';
import { call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { Link, navigate } from '../../router.tsx';
import { ErrorState, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import styles from './Notices.module.css';

type Item = z.infer<typeof Notice>;
const ICON: Record<Item['kind'], IconName> = {
  done: 'check',
  restored: 'sparkle',
  problem: 'alert',
  shared: 'share',
  credits: 'card',
  tape: 'mic',
  request: 'flag',
  info: 'bell',
};
/** The server sends where a notice leads. Only addresses inside the app are followed. */
const inside = (to: string): boolean => /^\/(app|studio|admin)\//.test(to);

/** Notifications: what happened while you were away. New ones have a dot. Opening one marks it read and goes to the thing it is about. */
export function NoticesPage(): ReactNode {
  const q = useData(() => call(notices.list, { limit: 100, offset: 0 }), 'notices-page');
  const [failed, setFailed] = useState<string | null>(null);
  const items = q.data?.items ?? [];
  const unread = q.data?.unread ?? 0;

  const open = async (n: Item): Promise<void> => {
    setFailed(null);
    try {
      if (!n.read) {
        await call(notices.read, {}, { id: n.id });
        window.dispatchEvent(new Event('actigen:notices'));
      }
    } catch (e) {
      setFailed(msg(e));
    }
    if (inside(n.to)) navigate(n.to);
    else q.reload();
  };
  const readAll = async (): Promise<void> => {
    setFailed(null);
    try {
      await call(notices.readAll, {});
      window.dispatchEvent(new Event('actigen:notices'));
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };

  const columns: readonly Column<Item>[] = [
    {
      id: 'title',
      header: 'What happened',
      cell: (n) => (
        <span className={styles.what}>
          <Icon name={ICON[n.kind]} size={18} />
          <span>
            <b>{n.title}</b>
            {n.body ? <span className={styles.body}>{n.body}</span> : null}
          </span>
        </span>
      ),
      sortValue: (n) => n.title,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'when',
      header: 'When',
      cell: (n) => agoText(n.at),
      sortValue: (n) => n.at,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'new', header: 'New', cell: (n) => (n.read ? '' : <Chip tone="teal">New</Chip>), sortValue: (n) => (n.read ? 1 : 0) },
  ];

  return (
    <div>
      <PageHeader
        title="Notifications"
        sub={
          q.data
            ? unread > 0
              ? `${unread} new. What happened while you were away.`
              : 'Nothing new. What happened while you were away.'
            : undefined
        }
        actions={
          <>
            <Button variant="ghost" icon="check" disabled={unread === 0} onClick={() => void readAll()}>
              Mark all as read
            </Button>
            <Link to="/app/settings" className="btn g">
              <Icon name="sliders" size={16} /> Settings
            </Link>
          </>
        }
      />
      {failed ? (
        <p className={styles.error} role="alert">
          {failed}
        </p>
      ) : null}
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<Item>
          id="notices"
          label="Notifications"
          items={items}
          loading={q.status === 'loading' && !q.data}
          defaultView="table"
          getKey={(n) => n.id}
          getLabel={(n) => n.title}
          columns={columns}
          onOpen={(n) => void open(n)}
          empty={<p>Nothing yet. When a file is added, read or shared, or your credits change, it shows here.</p>}
          renderCard={(n) => (
            <CollectionCard
              title={n.title}
              icon={ICON[n.kind]}
              badge={n.read ? null : <Chip tone="teal">New</Chip>}
              facts={[n.body, agoText(n.at)].filter(Boolean)}
              actions={n.action && inside(n.to) ? <span className={styles.action}>{n.action}</span> : null}
            />
          )}
          renderThumb={(n) => (
            <CollectionThumb
              caption={`${n.title}. ${agoText(n.at)}`}
              icon={ICON[n.kind]}
              badge={n.read ? null : <Chip tone="teal">New</Chip>}
            />
          )}
        />
      )}
    </div>
  );
}
