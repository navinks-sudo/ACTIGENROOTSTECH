import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type RequestRow } from '../../../../../shared/contract/admin.ts';
import { Reveal } from '../../../motion/Reveal.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useMe, useToast, when } from '../data.ts';
import { LevelPill, toLevel } from './parts.tsx';
import { useLater } from './useLater.ts';
import styles from './admin.module.css';
import mine from './RequestsPage.module.css';

type Row = z.output<typeof RequestRow>;
const COLUMNS: readonly Column<Row>[] = [
  {
    id: 'who',
    header: 'From',
    cell: (r) => <b>{r.mine ? 'You' : r.requester}</b>,
    sortValue: (r) => r.requester,
    sortWords: ['A to Z', 'Z to A'],
  },
  { id: 'what', header: 'Wants', cell: (r) => r.featureName, sortValue: (r) => r.featureName },
  { id: 'level', header: 'Level', cell: (r) => <LevelPill level={toLevel(r.wants)} />, phoneHidden: true },
  { id: 'days', header: 'Days', cell: (r) => String(r.days), sortValue: (r) => r.days, align: 'end', phoneHidden: true },
  { id: 'when', header: 'Asked', cell: (r) => when(r.created), sortValue: (r) => r.created, sortWords: ['oldest first', 'newest first'] },
];
const DAYS = [1, 7, 14, 30, 90] as const;

/** S10-07: people ask here when something is not open to them. Every request gets an answer, and the person is told either way. */
export function RequestsPage(): ReactNode {
  const me = useMe();
  const inbox = (me.platform['requests.decide'] ?? 'Hidden') !== 'Hidden';
  const [tab, setTab] = useState(inbox ? 'open' : 'mine');
  const q = useData(
    () => call(admin.requests, { scope: tab === 'mine' ? 'mine' : 'inbox' }),
    `requests-${tab === 'mine' ? 'mine' : 'inbox'}`,
  );
  return (
    <Page
      title="Access requests"
      sub="People ask here when something is not open to them. Every request gets an answer, and the person is told either way."
    >
      <Tabs
        label="Requests"
        idBase="req"
        value={tab}
        onChange={setTab}
        items={[
          ...(inbox
            ? [
                {
                  id: 'open',
                  label: `Open${q.data && tab === 'open' ? ` (${q.data.requests.filter((r) => r.status === 'pending').length})` : ''}`,
                },
                { id: 'answered', label: 'Answered' },
              ]
            : []),
          { id: 'mine', label: 'My requests' },
        ]}
      />
      <Loaded q={q}>
        {(d) => {
          const rows = d.requests.filter((r) =>
            tab === 'open' ? r.status === 'pending' : tab === 'answered' ? r.status !== 'pending' : true,
          );
          return <Inbox rows={rows} mineTab={tab === 'mine'} reload={q.reload} />;
        }}
      </Loaded>
    </Page>
  );
}

function Inbox({ rows: all, mineTab, reload }: { rows: Row[]; mineTab: boolean; reload: () => void }): ReactNode {
  const toast = useToast();
  const { hidden, later } = useLater();
  const rows = all.filter((r) => !hidden.has(r.id));
  const [pick, setPick] = useState<string | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const row = rows.find((r) => r.id === pick) ?? rows[0];
  // the row goes at once; the answer is sent when the Undo has had its time, and the person is told then
  const decide = (r: Row, decision: 'approve' | 'decline'): void => {
    setProblem(null);
    setPick(null);
    const d = days ?? r.days;
    later(
      r.id,
      decision === 'approve' ? `Access given to ${r.requester}.` : `Declined for ${r.requester}.`,
      () => call(admin.decideRequest, { decision, days: d }, { id: r.id }),
      reload,
    );
  };
  if (rows.length === 0) return <p className={styles.empty}>There is nothing here.</p>;
  return (
    <div className={styles.split} style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>Inbox</h2>
        <Collection<Row>
          id="archive-requests"
          label="Access requests"
          items={rows}
          getKey={(r) => r.id}
          getLabel={(r) => `${r.mine ? 'Your request' : r.requester} for ${r.featureName}`}
          columns={COLUMNS}
          defaultView={tableView()}
          onOpen={(r) => (setPick(r.id), setDays(null), setProblem(null))}
          renderCard={(r) => (
            <CollectionCard
              icon="key"
              title={r.featureName}
              facts={[r.mine ? 'You' : r.requester, `${r.wants} for ${r.days} ${r.days === 1 ? 'day' : 'days'}`, when(r.created)]}
              badge={r.id === row?.id ? 'Showing' : undefined}
            />
          )}
          renderThumb={(r) => <CollectionThumb icon="key" caption={`${r.mine ? 'You' : r.requester}: ${r.featureName}`} />}
          empty={<p>There is nothing here.</p>}
        />
      </Card>
      {row ? (
        <Reveal as="div" key={row.id}>
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>
              {row.mine ? 'Your request' : `${row.requester} asks`} for {row.featureName}
            </h2>
            <p className={styles.hint}>
              {row.kind === 'access' ? 'To open something' : 'To do something'} as a {row.requesterRole}, asked {when(row.created)}.
            </p>
            <blockquote className={mine.quote}>“{row.reason}”</blockquote>
            <div className={styles.tools}>
              <span className={styles.hint}>Asking for</span>
              <LevelPill level={toLevel(row.wants)} />
              <span className={styles.hint}>
                for {row.days} {row.days === 1 ? 'day' : 'days'}
              </span>
              <span className={styles.hint}>Status: {row.status}</span>
            </div>
            {row.status === 'pending' && !mineTab && !row.mine ? (
              <>
                <div className={cx(styles.field, mine.gap)}>
                  <label htmlFor="rq-days">Access ends</label>
                  <select id="rq-days" className={styles.input} value={days ?? row.days} onChange={(e) => setDays(Number(e.target.value))}>
                    {[...new Set([row.days, ...DAYS])]
                      .sort((a, b) => a - b)
                      .map((n) => (
                        <option key={n} value={n}>
                          After {n} {n === 1 ? 'day' : 'days'}
                        </option>
                      ))}
                  </select>
                </div>
                <p className={cx(styles.note, styles.teal)}>
                  <Icon name="shield" size={18} />
                  They get only what is shown above. Living people, voices of people who have not agreed and anything not asked for stay
                  closed.
                </p>
                {problem ? (
                  <p className={styles.problem} role="alert">
                    {problem}
                  </p>
                ) : null}
                <div className={styles.actions}>
                  <Button icon="check" onClick={() => decide(row, 'approve')}>
                    Give access
                  </Button>
                  <Button variant="danger" onClick={() => decide(row, 'decline')}>
                    Decline
                  </Button>
                </div>
                <p className={styles.hint}>Your answer and the end date are written to the audit log.</p>
              </>
            ) : null}
            {row.status === 'pending' && row.mine ? (
              <div className={styles.actions}>
                <Button
                  variant="ghost"
                  onClick={() => void call(admin.cancelRequest, {}, { id: row.id }).then(reload, (e: unknown) => toast(msg(e)))}
                >
                  Cancel request
                </Button>
              </div>
            ) : null}
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}
