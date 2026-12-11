import { useState, type ReactNode } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { call } from '../../api.ts';
import { Methods, SettingsBoard } from '../../pages/socialStep.tsx';
import { Link, navigate, useRoute } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { Switch, msg, useData } from '../../ui.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import styles from '../space/Space.module.css';
import { AccountSecurity, ChangeEmail, ChangePassword, DeleteAccount, MySessions, Passkeys, TwoStep } from './Security.tsx';

type Tab = 'privacy' | 'signin' | 'data';

/** /app/settings: an Individual account gets the typed screen; the other account types keep their own board, with the account security parts under it. */
export function SettingsRoute(): ReactNode {
  const me = useMe();
  return me.accountType === 'individual' ? (
    <SettingsPage />
  ) : (
    <>
      <SettingsBoard />
      <AccountSecurity />
    </>
  );
}

/** Settings and privacy (S4-14): who may see living people, how you sign in, where you are signed in, and your data. Everything is off or careful until you change it. */
function SettingsPage(): ReactNode {
  // the tab is in the address (?tab=signin), so Back, Forward and a shared link all reach it
  const q = useRoute().query.get('tab');
  const tab: Tab = q === 'signin' || q === 'data' ? q : 'privacy';
  const setTab = (id: Tab): void => navigate(id === 'privacy' ? '/app/settings' : `/app/settings?tab=${id}`);
  return (
    <div className={styles.main}>
      <PageHeader title="Settings & privacy" sub="Everything here is off or careful until you change it." />
      <Tabs
        label="Settings"
        idBase="settings"
        value={tab}
        onChange={(id) => setTab(id === 'signin' || id === 'data' ? id : 'privacy')}
        items={[
          { id: 'privacy', label: 'Privacy' },
          { id: 'signin', label: 'Sign-in and security' },
          { id: 'data', label: 'My data' },
        ]}
      />
      <div role="tabpanel" aria-labelledby={`settings-tab-${tab}`} className={styles.main}>
        {tab === 'privacy' ? <Privacy /> : tab === 'signin' ? <SignIn /> : <MyData />}
      </div>
    </div>
  );
}

function Privacy(): ReactNode {
  const me = useMe();
  const q = useData(() => call(admin.privacy).catch(() => null), 'settings-privacy');
  const [failed, setFailed] = useState<string | null>(null);
  const p = q.data ?? null;
  const may = (me.platform['privacy.rules'] ?? 'Hidden') === 'Full';
  const hidden = p !== null && p.roles.every((r) => p.hideFrom.includes(r));
  const set = async (on: boolean): Promise<void> => {
    if (!p) return;
    setFailed(null);
    try {
      await call(admin.setPrivacy, { hideFrom: on ? p.roles : [] });
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  return (
    <section className={styles.panel} aria-label="Privacy">
      <div className={styles.setting}>
        {p ? <Switch label="Hide living people" on={hidden} disabled={!may} onChange={(on) => void set(on)} /> : <b>Hide living people</b>}
        <small>
          People who may be alive show as “Private person” to everyone you share with, and in search.
          {p && !may ? ' Only the Owner can change this.' : ''}
        </small>
      </div>
      <div className={styles.setting}>
        <b>Face grouping</b>
        <small>
          Off for each person until they say yes. Only the Owner can switch one on, in <Link to="/app/faces">Faces</Link>.
        </small>
      </div>
      <div className={styles.setting}>
        <b>Keep originals</b>
        <small>Always on. Every original is kept and never changed. Repairs are copies.</small>
      </div>
      <div className={styles.setting}>
        <b>Who can look</b>
        <small>
          See who has a sign-in to this space and what each can open, on <Link to="/app/space/who-can-look">Who can look</Link>.
        </small>
      </div>
      {failed ? (
        <p className={styles.error} role="alert">
          {failed}
        </p>
      ) : null}
    </section>
  );
}

function MyData(): ReactNode {
  return (
    <>
      <section className={styles.panel} aria-label="My data">
        <h2>Download my data</h2>
        <p>One zip of your files, people and notes, with the originals. Living people are left out unless you choose otherwise.</p>
        <div className={styles.row}>
          <Link to="/app/tools/151" className="btn btn--primary">
            Download my data
          </Link>
        </div>
      </section>
      <DeleteAccount />
    </>
  );
}

/** Password, two-step code, social logins, passkeys, where you are signed in, and your e-mail address. */
function SignIn(): ReactNode {
  return (
    <>
      <ChangePassword />
      <TwoStep />
      <section className={styles.panel} aria-label="Other ways to sign in">
        <h2>Google, Microsoft, Apple, Facebook</h2>
        <Methods />
      </section>
      <Passkeys />
      <MySessions />
      <ChangeEmail />
    </>
  );
}
