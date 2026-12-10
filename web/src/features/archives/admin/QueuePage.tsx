import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin } from '../../../../../shared/contract/admin.ts';
import { Link } from '../../../router.tsx';
import { Reveal } from '../../../motion/Reveal.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, tableView, useData, when } from '../data.ts';
import styles from './admin.module.css';

type Item = z.output<typeof admin.queue.out>['items'][number];
const KIND: Record<Item['kind'], string> = { result: 'Catalogue record', page: 'Page text', request: 'Access request' };

/** Where the person goes to answer. The answer itself is given on the item's own screen, so the audit log names the thing that changed. */
const destination = (i: Item): string =>
  i.kind === 'request'
    ? '/admin/requests'
    : i.collection && i.fileId
      ? `/studio/collections/${i.collection}?item=${i.fileId}` // an Archives draft opens on its own record, where it is accepted or declined
      : i.kind === 'page' && i.fileId
        ? `/app/files/${i.fileId}`
        : `/app/tools/${i.featureNo}`;
const state = (i: Item): string => (i.mine ? 'Needs a colleague' : 'Needs you');

const COLUMNS: readonly Column<Item>[] = [
  { id: 'type', header: 'Type', cell: (i) => KIND[i.kind], sortValue: (i) => KIND[i.kind] },
  { id: 'item', header: 'Item', cell: (i) => <b>{i.title}</b>, sortValue: (i) => i.title, sortWords: ['A to Z', 'Z to A'] },
  { id: 'by', header: 'Asked by', cell: (i) => (i.mine ? 'You' : i.by), sortValue: (i) => i.by, phoneHidden: true },
  { id: 'at', header: 'Asked', cell: (i) => when(i.at), sortValue: (i) => i.at, sortWords: ['oldest first', 'newest first'] },
  {
    id: 'state',
    header: 'State',
    cell: (i) => <Chip tone={i.mine ? 'neutral' : 'amber'}>{state(i)}</Chip>,
    sortValue: (i) => state(i),
    phoneHidden: true,
  },
];

/** S10-06: everything that waits for a second person to look at it. Nobody checks their own work. */
export function QueuePage(): ReactNode {
  const q = useData(() => call(admin.queue), 'review-queue');
  const [tab, setTab] = useState('me');
  return (
    <Page title="Review queue" sub="Things waiting for a second person to look at them.">
      <Loaded q={q} feature={153}>
        {(d) => {
          const mineCount = d.items.filter((i) => i.mine).length;
          const shown = d.items.filter((i) => (tab === 'me' ? !i.mine : tab === 'asked' ? i.mine : true));
          return (
            <>
              <Tabs
                label="Review queue"
                idBase="queue"
                value={tab}
                onChange={setTab}
                items={[
                  { id: 'me', label: `Waiting for me (${d.items.length - mineCount})` },
                  { id: 'asked', label: `I asked (${mineCount})` },
                  { id: 'all', label: `All (${d.items.length})` },
                ]}
              />
              <Items rows={shown} />
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}

function Items({ rows }: { rows: Item[] }): ReactNode {
  const [pick, setPick] = useState<string | null>(null);
  const key = (i: Item): string => `${i.kind}:${i.id}`;
  const row = rows.find((i) => key(i) === pick) ?? rows[0];
  if (rows.length === 0) return <p className={styles.empty}>Nothing is waiting for a second look.</p>;
  return (
    <div className={styles.split}>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>Waiting</h2>
        <Collection<Item>
          id="archive-queue"
          label="Review queue"
          items={rows}
          getKey={key}
          getLabel={(i) => `${KIND[i.kind]}: ${i.title}`}
          columns={COLUMNS}
          defaultView={tableView()}
          onOpen={(i) => setPick(key(i))}
          renderCard={(i) => (
            <CollectionCard
              icon="clock"
              title={i.title}
              facts={[KIND[i.kind], i.mine ? 'You asked' : i.by, when(i.at)]}
              badge={row && key(i) === key(row) ? 'Showing' : undefined}
            />
          )}
          renderThumb={(i) => <CollectionThumb icon="clock" caption={`${KIND[i.kind]}: ${i.title}`} />}
        />
      </Card>
      {row ? (
        <Reveal as="div" key={key(row)}>
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>{row.title}</h2>
            <p className={styles.hint}>
              {KIND[row.kind]}, asked {row.mine ? 'by you' : `by ${row.by}`} {when(row.at)}.
            </p>
            {row.mine ? (
              <p className={styles.note}>
                <Icon name="lock" size={18} />
                <span>You cannot check your own work. Someone else has to look at this one.</span>
              </p>
            ) : (
              <p className={styles.note}>
                <Icon name="shield" size={18} />
                <span>
                  Open it to see the change. You accept it or decline it there, with a note if you like, and your answer is written to the
                  audit log.
                </span>
              </p>
            )}
            <div className={styles.actions}>
              <Link className={styles.link} to={destination(row)}>
                {row.mine ? 'Open it' : 'Open to answer'}
              </Link>
            </div>
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}
