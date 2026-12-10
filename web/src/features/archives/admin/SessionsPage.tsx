import type { ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type SessionRow } from '../../../../../shared/contract/admin.ts';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useToast, when } from '../data.ts';
import styles from './admin.module.css';

type Row = z.output<typeof SessionRow>;

/** S10-09: where people are signed in. Ending a session signs that device out at once. */
export function SessionsPage(): ReactNode {
  const q = useData(() => call(admin.sessions), 'sessions');
  const toast = useToast();
  const end = (s: Row): void =>
    void call(admin.endSession, {}, { id: s.id }).then(
      () => {
        toast('Signed out.');
        q.reload();
      },
      (e: unknown) => toast(msg(e)),
    );
  const stop = (s: Row): ReactNode =>
    s.current ? (
      <Chip tone="teal">This device</Chip>
    ) : (
      <Button size="sm" variant="ghost" aria-label={`Sign out ${s.user} on ${s.device}`} onClick={() => end(s)}>
        Sign out this device
      </Button>
    );
  const columns: readonly Column<Row>[] = [
    { id: 'user', header: 'Person', cell: (s) => <b>{s.user}</b>, sortValue: (s) => s.user, sortWords: ['A to Z', 'Z to A'] },
    {
      id: 'device',
      header: 'Device',
      cell: (s) => (
        <span>
          {s.device}
          <span className={styles.sub}>{s.ip}</span>
        </span>
      ),
      sortValue: (s) => s.device,
      phoneHidden: true,
    },
    {
      id: 'created',
      header: 'Started',
      cell: (s) => when(s.created),
      sortValue: (s) => s.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'seen', header: 'Last used', cell: (s) => when(s.seen), sortValue: (s) => s.seen, sortWords: ['oldest first', 'newest first'] },
    { id: 'end', header: 'Actions', cell: stop },
  ];
  return (
    <Page title="Sessions and devices" sub="Where people are signed in. You can end any session.">
      <Loaded q={q}>
        {(d) => (
          <Card as="section" className={styles.card}>
            {d.all ? null : (
              <p className={styles.note}>
                <Icon name="eye" size={18} />
                <span>You can see your own sessions only.</span>
              </p>
            )}
            <Collection<Row>
              id="archive-sessions"
              label="Sessions"
              items={d.sessions}
              getKey={(s) => s.id}
              getLabel={(s) => `${s.user} on ${s.device}`}
              columns={columns}
              defaultView={tableView()}
              renderCard={(s) => (
                <CollectionCard icon="cpu" title={s.user} facts={[s.device, `Last used ${when(s.seen)}`]} actions={stop(s)} />
              )}
              renderThumb={(s) => <CollectionThumb icon="cpu" caption={`${s.user}, ${s.device}`} />}
              empty={<p>No sessions.</p>}
            />
          </Card>
        )}
      </Loaded>
    </Page>
  );
}
