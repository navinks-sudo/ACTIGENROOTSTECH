import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type SupportGrant } from '../../../../../shared/contract/admin.ts';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useMe, useToast, when } from '../data.ts';
import styles from './admin.module.css';

type Grant = z.output<typeof SupportGrant>;

/** S10-12: a time-limited pass that lets platform support look at this archive, with a reason and your agreement. Every use is logged. */
export function SupportPage(): ReactNode {
  const q = useData(() => call(admin.support), 'support');
  const me = useMe();
  const toast = useToast();
  const can = me.platform['support.grant'] === 'Full';
  const [staff, setStaff] = useState('');
  const [reason, setReason] = useState('');
  const [hours, setHours] = useState(1);
  const [consent, setConsent] = useState(false);
  const grant = async (): Promise<void> => {
    try {
      await call(admin.grantSupport, { staffId: staff, reason: reason.trim(), hours, consent: true });
      toast('The pass is open. It ends by itself.');
      setReason('');
      setConsent(false);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const end = (g: Grant): ReactNode =>
    g.active ? (
      <Button
        size="sm"
        variant="ghost"
        disabled={!can}
        aria-label={`End the pass for ${g.supportName} now`}
        onClick={() => void call(admin.endSupport, {}, { id: g.id }).then(q.reload, (e: unknown) => toast(msg(e)))}
      >
        End now
      </Button>
    ) : (
      <Chip>Ended</Chip>
    );
  const columns: readonly Column<Grant>[] = [
    { id: 'who', header: 'Support person', cell: (g) => <b>{g.supportName}</b>, sortValue: (g) => g.supportName },
    { id: 'why', header: 'Why', cell: (g) => g.reason, phoneHidden: true },
    {
      id: 'ends',
      header: 'Ends',
      cell: (g) => (g.active ? when(g.expires) : 'Ended'),
      sortValue: (g) => g.expires,
      sortWords: ['soonest first', 'latest first'],
    },
    { id: 'end', header: 'Actions', cell: end },
  ];
  return (
    <Page
      title="Support access"
      sub="Platform support can look at this archive only while a pass is open. A pass has a reason, an end time and your agreement."
    >
      <Loaded q={q}>
        {(d) => (
          <div className={styles.split}>
            <Card as="section" className={styles.card}>
              <h2 className={styles.h2}>Passes</h2>
              <Collection<Grant>
                id="archive-support"
                label="Support passes"
                items={d.grants}
                getKey={(g) => g.id}
                getLabel={(g) => g.supportName}
                columns={columns}
                defaultView={tableView()}
                renderCard={(g) => (
                  <CollectionCard
                    icon="shield"
                    title={g.supportName}
                    facts={[g.reason, g.active ? `Ends ${when(g.expires)}` : 'Ended']}
                    actions={end(g)}
                  />
                )}
                renderThumb={(g) => <CollectionThumb icon="shield" caption={g.supportName} />}
                empty={<p>No passes have been opened.</p>}
              />
            </Card>
            <Card as="section" className={styles.card}>
              <h2 className={styles.h2}>Open a pass for platform support</h2>
              <div className={styles.field}>
                <label htmlFor="sup-who">Support person</label>
                <select id="sup-who" className={styles.input} value={staff} disabled={!can} onChange={(e) => setStaff(e.target.value)}>
                  <option value="">Choose a person</option>
                  {d.staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="sup-why">Why</label>
                <textarea
                  id="sup-why"
                  className={styles.input}
                  rows={3}
                  maxLength={300}
                  value={reason}
                  disabled={!can}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="sup-hours">Hours</label>
                <input
                  id="sup-hours"
                  className={styles.input}
                  type="number"
                  min={1}
                  max={d.maxHours}
                  value={hours}
                  disabled={!can}
                  onChange={(e) => setHours(Math.min(d.maxHours, Math.max(1, Number(e.target.value) || 1)))}
                />
                <span className={styles.hint}>
                  Usually {d.defaultHours} hour, at most {d.maxHours} hours.
                </span>
              </div>
              <Toggle
                label="I agree that platform support may look at this archive"
                checked={consent}
                disabled={!can}
                onChange={setConsent}
              />
              <p className={styles.note}>
                <Icon name="shield" size={18} />
                <span>Support sees only this archive, only until the pass ends, and every use is written to the audit log.</span>
              </p>
              <div className={styles.actions}>
                <Button icon="check" disabled={!can || !staff || reason.trim().length < 5 || !consent} onClick={() => void grant()}>
                  Open the pass
                </Button>
              </div>
              {can ? null : <p className={styles.hint}>Only an Admin opens or ends a pass.</p>}
            </Card>
          </div>
        )}
      </Loaded>
    </Page>
  );
}
