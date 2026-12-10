import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { people } from '../../../../../shared/contract/people.ts';
import { Link } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, useData, useMe, useToast } from '../data.ts';
import styles from './admin.module.css';

/** S10-13: who sees people who might be alive, and children. The ages are fixed by the platform; who is kept out is yours to choose. */
export function PrivacyPage(): ReactNode {
  const q = useData(() => call(admin.privacy), 'privacy');
  const everyone = useData(() => call(people.list, { limit: 200, offset: 0 }), 'privacy-people');
  const me = useMe();
  const toast = useToast();
  const can = me.platform['privacy.rules'] === 'Full';
  const [hide, setHide] = useState<string[] | null>(null);
  const save = async (): Promise<void> => {
    try {
      await call(admin.setPrivacy, { hideFrom: hide ?? q.data?.hideFrom ?? [] });
      toast('Privacy rules saved. The change is written to the audit log.');
      setHide(null);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const open = async (id: string, opened: boolean): Promise<void> => {
    try {
      await call(people.open, { opened }, { id });
      everyone.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page
      title="Living people and children"
      sub="Who sees people who might be alive."
      actions={
        <Link className={styles.link} to="/admin/who-can-look">
          Who can look
        </Link>
      }
    >
      <Loaded q={q}>
        {(d) => {
          const cur = hide ?? d.hideFrom;
          const living = (everyone.data?.people ?? []).filter((p) => p.living || p.opened);
          return (
            <div className={styles.stack}>
              <Card as="section" className={styles.card}>
                <h2 className={styles.h2}>The rule</h2>
                <p className={styles.note}>
                  <Icon name="shield" size={18} />
                  <span>
                    A person born in the last {d.livingYears} years with no death date counts as living. Under {d.minorAge} always counts as
                    private. These ages are set by the platform.
                  </span>
                </p>
                <h3 className={styles.h2}>Hide living people from these roles</h3>
                {d.roles.map((r) => (
                  <Toggle
                    key={r}
                    label={r}
                    checked={cur.includes(r)}
                    disabled={!can}
                    onChange={(on) => setHide(on ? [...cur, r] : cur.filter((x) => x !== r))}
                  />
                ))}
                <div className={styles.actions}>
                  <Button icon="check" disabled={!can || hide === null} onClick={() => void save()}>
                    Save
                  </Button>
                </div>
                <p className={styles.hint}>Permission for face tools can be given only by an Admin, one person at a time.</p>
              </Card>
              {living.length > 0 ? (
                <Card as="section" className={styles.card}>
                  <h2 className={styles.h2}>People treated as living</h2>
                  {living.map((p) => (
                    <Toggle
                      key={p.id}
                      label={`Show ${p.masked ? 'a living person' : p.name} to the roles above`}
                      checked={p.opened}
                      disabled={!can}
                      onChange={(on) => void open(p.id, on)}
                    />
                  ))}
                </Card>
              ) : null}
            </div>
          );
        }}
      </Loaded>
    </Page>
  );
}
