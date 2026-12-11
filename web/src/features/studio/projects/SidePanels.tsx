import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { call } from '../../../api.ts';
import { LiveFeed, type FeedItem } from '../../../motion/LiveFeed.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { IconButton } from '../../../ui/Button.tsx';
import { Link } from '../../../router.tsx';
import { cx } from '../../../ui/cx.ts';
import { Panel } from '../kit/Panel.tsx';
import { useResource } from '../hooks.ts';
import { relativeTime } from '../../../time.ts';
import { useNow } from '../../../useNow.ts';
import { activityWords, type Attention } from './derive.ts';
import styles from './projects.module.css';

/** Things that need a person. "Hide for now" slides a row away; it comes back the next time the page loads, because nothing has been done about it. */
export function AttentionPanel({ items }: { items: readonly Attention[] }): ReactNode {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const shown = items.filter((i) => !hidden.has(i.id));
  return (
    <Panel title="Needs your attention">
      {shown.length === 0 ? (
        <p className={styles.allClear}>
          <Icon name="check" size={18} motion="draw" /> Nothing needs you right now.
        </p>
      ) : null}
      <ul className={styles.list}>
        {items.map((a) => (
          <li
            key={a.id}
            className={cx(styles.item, hidden.has(a.id) && styles.gone)}
            aria-hidden={hidden.has(a.id) || undefined}
            data-icon-scope=""
          >
            <Icon name={a.icon} size={18} motion="pop" />
            <span className={styles.itemText}>{a.text}</span>
            <Link to={a.to} className={styles.itemAction} tabIndex={hidden.has(a.id) ? -1 : 0}>
              <Chip tone={a.tone === 'amber' ? 'amber' : a.tone === 'red' ? 'red' : 'teal'}>{a.action}</Chip>
            </Link>
            <IconButton
              icon="x"
              label={`Hide for now: ${a.text}`}
              variant="quiet"
              size="sm"
              tabIndex={hidden.has(a.id) ? -1 : 0}
              onClick={() => setHidden((h) => new Set([...h, a.id]))}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** What people did lately, from the workspace history. It asks again every 20 seconds, and new rows slide in at the top. */
export function ActivityPanel(): ReactNode {
  const q = useResource(() => call(admin.audit, { limit: 40, offset: 0 }), 'studio-activity', 20_000);
  const now = useNow();
  const items: FeedItem[] =
    q.status === 'ready'
      ? q.data.rows.flatMap((r) => {
          const words = activityWords(r.action, r.target);
          return words ? [{ id: String(r.seq), text: `${r.actor} ${words}`, time: relativeTime(r.at, now), icon: 'history' as const }] : [];
        })
      : [];
  return (
    <Panel title="Recent activity">
      {q.status === 'error' ? (
        <p className={styles.mut}>
          {q.error.status === 403 ? 'The history is shown to people who may read it.' : 'The history could not load.'}
        </p>
      ) : q.status === 'loading' ? (
        <p className={styles.mut}>Loading…</p>
      ) : (
        <LiveFeed items={items.slice(0, 8)} label="Recent activity" empty="Nothing has happened here yet." />
      )}
    </Panel>
  );
}
