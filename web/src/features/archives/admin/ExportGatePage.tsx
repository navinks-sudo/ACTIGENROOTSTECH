import type { ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, useData, useMe, useToast } from '../data.ts';
import { RoleChip } from './parts.tsx';
import styles from './admin.module.css';

/** S10-11: who can take everything out of this archive. Turned on, only an Admin can, and nobody can ask. */
export function ExportGatePage(): ReactNode {
  const q = useData(() => call(admin.exportGate), 'export-gate');
  const me = useMe();
  const toast = useToast();
  const can = me.platform['export.gate'] === 'Full';
  const set = async (adminOnly: boolean): Promise<void> => {
    try {
      await call(admin.setExportGate, { mode: adminOnly ? 'admin_only' : 'roles' });
      toast('Saved. The change is written to the audit log.');
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page title="Taking data out" sub="Controls who can take everything out of this archive.">
      <Loaded q={q}>
        {(d) => (
          <Card as="section" className={styles.card}>
            <Toggle
              label="Only the Admin may take data out"
              hint={
                d.mode === 'admin_only'
                  ? 'Nobody but an Admin can take data out, not even by asking.'
                  : 'The roles below may ask to take data out.'
              }
              checked={d.mode === 'admin_only'}
              disabled={!can}
              onChange={(on) => void set(on)}
            />
            {d.mode === 'admin_only' ? (
              <p className={styles.note}>
                <Icon name="lock" size={18} />
                <span>The catalogue export on a collection is closed to everyone but an Admin.</span>
              </p>
            ) : (
              <div className={styles.tools}>
                <span className={styles.hint}>Who may ask</span>
                {d.exportRoles.map((r) => (
                  <RoleChip key={r} name={r} />
                ))}
              </div>
            )}
            {can ? null : <p className={styles.hint}>Only an Admin changes this.</p>}
          </Card>
        )}
      </Loaded>
    </Page>
  );
}
