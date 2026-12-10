import { useEffect, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type AuditRow } from '../../../../../shared/contract/admin.ts';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Reveal } from '../../../motion/Reveal.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { saveText, csvCell } from '../csv.ts';
import { call, msg, tableView, useData, when } from '../data.ts';
import { RoleChip } from './parts.tsx';
import styles from './admin.module.css';
import mine from './AuditPage.module.css';

const LIMIT = 50;
const TABS = [
  { id: 'all', label: 'All events' },
  { id: 'role.', label: 'Role changes' },
  { id: 'export', label: 'Exports' },
  { id: 'share', label: 'Sharing' },
  { id: 'support.', label: 'Break-glass' },
  { id: 'settings.', label: 'Settings' },
] as const;
const WORDS: Record<string, string> = {
  'role.cell': 'Changed a role rule',
  'role.custom.add': 'Made a custom role',
  'role.custom.remove': 'Removed a custom role',
  'share.created': 'Shared a file',
  'share.revoked': 'Withdrew a share',
  'sharing.changed': 'Changed collection sharing',
  'support.granted': 'Gave support access',
  'support.ended': 'Ended support access',
  'support.access': 'Support opened the space',
  export: 'Exported',
  'file.view': 'Opened an item',
  'file.add': 'Added an item',
  'request.asked': 'Asked for access',
  'session.ended': 'Ended a session',
  'settings.changed': 'Changed a setting',
  'privacy.changed': 'Changed a privacy rule',
  'workflow.changed': 'Changed an approval rule',
  'user.created': 'Added a person',
  'member.password_reset': 'Reset a password',
  'catalogue.saved': 'Saved a catalogue record',
};
type Row = z.output<typeof AuditRow>;
const COLUMNS: readonly Column<Row>[] = [
  {
    id: 'at',
    header: 'When',
    cell: (r) => <span className={mine.mono}>{when(r.at)}</span>,
    sortValue: (r) => r.at,
    sortWords: ['oldest first', 'newest first'],
  },
  { id: 'actor', header: 'Who', cell: (r) => r.actor || 'The system', sortValue: (r) => r.actor, sortWords: ['A to Z', 'Z to A'] },
  {
    id: 'role',
    header: 'Role then',
    cell: (r) => (r.role ? <RoleChip name={r.role} /> : null),
    sortValue: (r) => r.role,
    phoneHidden: true,
  },
  { id: 'what', header: 'What', cell: (r) => words(r.action), sortValue: (r) => words(r.action), sortWords: ['A to Z', 'Z to A'] },
  { id: 'item', header: 'Item', cell: (r) => <span className={styles.hint}>{r.target}</span>, phoneHidden: true },
];
const words = (action: string): string => WORDS[action] ?? action;

/** S10-08: who did what, when, in which role. Nobody can edit the log or switch it off; it can be checked for gaps.
 *  `embedded` (S5-16) draws only the log card, without its own heading or the event detail, so the Admin area can put the API keys beside it. */
export function AuditPage({ embedded = false }: { embedded?: boolean } = {}): ReactNode {
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(0);
  const [who, setWho] = useState('');
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null);
  // Ask the server after a pause in typing, and go back to the first page when the filter changes.
  useEffect(() => {
    const t = window.setTimeout(() => (setWho(typed.trim()), setPage(0)), 250);
    return () => window.clearTimeout(t);
  }, [typed]);
  const q = useData(
    () =>
      call(admin.audit, { limit: LIMIT, offset: page * LIMIT, ...(tab !== 'all' ? { action: tab } : {}), ...(who ? { actor: who } : {}) }),
    `audit-${tab}-${who}-${page}`,
  );
  const verify = (): void => {
    void call(admin.auditVerify, {}).then(
      (r) =>
        setCheck({
          ok: r.intact,
          text: r.intact
            ? `The log is intact: ${r.lines.toLocaleString('en')} lines, none missing or changed.`
            : `The log has a gap or a change at line ${r.brokenAt ?? '?'}.`,
        }),
      (e: unknown) => setCheck({ ok: false, text: msg(e) }),
    );
  };
  const checkButton = (
    <Button variant="ghost" icon="shield" onClick={verify}>
      Check the log is intact
    </Button>
  );
  const body = (
    <>
      {check ? (
        <p className={cx(styles.note, check.ok && styles.teal)} role="status">
          <Icon name={check.ok ? 'check' : 'alert'} size={18} />
          {check.text}
        </p>
      ) : null}
      <Tabs
        label="Kinds of event"
        idBase="audit"
        value={tab}
        onChange={(t) => (setTab(t), setPage(0), setOpen(null))}
        items={TABS.map((t) => ({ id: t.id, label: t.label }))}
      />
      <label className={mine.search}>
        <Icon name="search" size={18} />
        <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
          Search people
        </span>
        <input type="search" maxLength={80} placeholder="Search people" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
      <Loaded q={q}>
        {(d) => {
          const row = d.rows.find((r) => r.seq === open) ?? d.rows[0];
          const download = (): void =>
            saveText(
              'audit-log-page.csv',
              `${['When', 'Who', 'Role then', 'What', 'Item'].map(csvCell).join(',')}\r\n${d.rows
                .map((r) => [r.at, r.actor || 'The system', r.role, words(r.action), r.target].map(csvCell).join(','))
                .join('\r\n')}\r\n`,
            );
          const list = (
            <Card as="section" className={styles.card}>
              {embedded ? (
                <div className={styles.actions}>
                  {checkButton}
                  <Button variant="ghost" icon="download" disabled={d.rows.length === 0} onClick={download}>
                    Download this page
                  </Button>
                </div>
              ) : null}
              <Collection<Row>
                id="audit-log"
                label="Audit events"
                items={d.rows}
                getKey={(r) => String(r.seq)}
                getLabel={(r) => `${words(r.action)} by ${r.actor || 'the system'}`}
                columns={COLUMNS}
                defaultView={tableView()}
                onOpen={(r) => setOpen(r.seq)}
                renderCard={(r) => (
                  <CollectionCard
                    icon="history"
                    title={words(r.action)}
                    facts={[r.actor || 'The system', when(r.at), r.role].filter(Boolean)}
                  />
                )}
                renderThumb={(r) => <CollectionThumb icon="history" caption={`${words(r.action)}, ${r.actor || 'the system'}`} />}
                empty={<p>Nothing matches.</p>}
              />
              <div className={styles.actions}>
                <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Newer
                </Button>
                <span className={styles.hint}>
                  {d.total === 0
                    ? '0 events'
                    : `${page * LIMIT + 1} to ${Math.min(d.total, (page + 1) * LIMIT)} of ${d.total.toLocaleString('en')}`}
                </span>
                <Button size="sm" variant="ghost" disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage(page + 1)}>
                  Older
                </Button>
              </div>
              {embedded ? (
                <p className={styles.hint}>
                  {d.limitedToYou ? 'You see your own entries only. An Admin sees everyone’s.' : 'The log cannot be edited.'}
                </p>
              ) : null}
            </Card>
          );
          return embedded ? (
            list
          ) : (
            <div className={styles.split}>
              {list}
              <div className={styles.stack}>
                {row ? (
                  <Reveal as="div" key={row.seq}>
                    <Card as="section" className={styles.card}>
                      <h2 className={styles.h2}>Event detail</h2>
                      <dl className={mine.dl}>
                        <dt>Event</dt>
                        <dd>{words(row.action)}</dd>
                        <dt>Code</dt>
                        <dd className={mine.mono}>{row.action}</dd>
                        <dt>Who</dt>
                        <dd>{row.actor || 'The system'}</dd>
                        <dt>Role then</dt>
                        <dd>{row.role || 'None'}</dd>
                        <dt>Item</dt>
                        <dd>{row.target || 'None'}</dd>
                        <dt>Detail</dt>
                        <dd className={mine.mono}>{row.detail || 'None'}</dd>
                        <dt>Request</dt>
                        <dd className={mine.mono}>{row.rid || 'None'}</dd>
                      </dl>
                    </Card>
                  </Reveal>
                ) : null}
                <p className={cx(styles.note, styles.teal)}>
                  <Icon name="lock" size={18} />
                  {d.limitedToYou ? 'You see your own entries only. An Admin sees everyone’s.' : 'You see every entry in this space.'}
                </p>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
  if (embedded) return <div className={styles.stack}>{body}</div>;
  return (
    <Page title="Audit log" sub="Who did what, when, in which role. Nobody can edit the log or switch it off." actions={checkButton}>
      {body}
    </Page>
  );
}
