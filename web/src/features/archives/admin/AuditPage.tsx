import { useEffect, useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { Reveal } from '../../../motion/Reveal.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, useData, when } from '../data.ts';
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
const words = (action: string): string => WORDS[action] ?? action;

/** S10-08: who did what, when, in which role. Nobody can edit the log or switch it off; it can be checked for gaps. */
export function AuditPage(): ReactNode {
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
  return (
    <Page
      title="Audit log"
      sub="Who did what, when, in which role. Nobody can edit the log or switch it off."
      actions={
        <Button variant="ghost" icon="shield" onClick={verify}>
          Check the log is intact
        </Button>
      }
    >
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
          return (
            <div className={styles.split}>
              <Card as="section" className={styles.card}>
                {d.rows.length === 0 ? (
                  <p className={styles.empty}>Nothing matches.</p>
                ) : (
                  <div className={styles.scroll} role="region" aria-label="Table, scrolls sideways" tabIndex={0}>
                    <table className={styles.tbl}>
                      <thead>
                        <tr>
                          <th scope="col">When</th>
                          <th scope="col">Who</th>
                          <th scope="col">Role then</th>
                          <th scope="col">What</th>
                          <th scope="col">Item</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.rows.map((r) => (
                          <tr key={r.seq} className={mine.row} data-on={r.seq === row?.seq}>
                            <td className={mine.mono}>
                              <button type="button" className={mine.open} aria-pressed={r.seq === row?.seq} onClick={() => setOpen(r.seq)}>
                                {when(r.at)}
                              </button>
                            </td>
                            <td>{r.actor || 'The system'}</td>
                            <td>{r.role ? <RoleChip name={r.role} /> : null}</td>
                            <td>{words(r.action)}</td>
                            <td className={styles.hint}>{r.target}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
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
              </Card>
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
    </Page>
  );
}
