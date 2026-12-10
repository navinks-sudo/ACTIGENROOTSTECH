import type { ReactNode } from 'react';
import { navigate, useRoute } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { Page } from '../components/Page.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { useMe } from '../data.ts';
import { AuditPage } from './AuditPage.tsx';
import { KeysPage } from './KeysPage.tsx';
import { PeopleCard } from './PeoplePage.tsx';
import { AddCredits, UsageBody } from './UsagePanels.tsx';
import styles from './admin.module.css';
import mine from './AdminAreaPage.module.css';

export type AdminSection = 'users' | 'audit' | 'usage';
const TITLE: Record<AdminSection, string> = {
  users: 'Admin: users and sign-in',
  audit: 'Admin: audit log and API keys',
  usage: 'Admin: usage and billing',
};
/** Each tab opens one address. A tab is listed only if the person's role may open what it shows, so no tab leads to a refusal. */
const TABS = [
  { id: 'users', label: 'Users and roles', to: '/admin/users', platform: 'members.invite' },
  { id: 'sso', label: 'Single sign-on', to: '/admin/users?tab=sso', platform: 'members.invite' },
  { id: 'audit', label: 'Audit log', to: '/admin/audit', platform: 'audit.read' },
  { id: 'keys', label: 'API keys', to: '/admin/audit?tab=keys', platform: 'apikeys.manage' },
  { id: 'usage', label: 'Usage and billing', to: '/admin/usage', platform: 'billing.manage' },
] as const;

/** S5-15, S5-16, S5-17: one admin area for a Studio account (Enterprise or Archives) with five tabs and three addresses. */
export function AdminAreaPage({ section }: { section: AdminSection }): ReactNode {
  const me = useMe();
  const { query } = useRoute();
  const tab =
    section === 'users'
      ? query.get('tab') === 'sso'
        ? 'sso'
        : 'users'
      : section === 'audit'
        ? query.get('tab') === 'keys'
          ? 'keys'
          : 'audit'
        : 'usage';
  const tabs = TABS.filter((t) => (me.platform[t.platform] ?? 'Hidden') !== 'Hidden');
  const canInvite = me.platform['members.invite'] === 'Full';
  return (
    <Page
      title={TITLE[section]}
      sub={me.spaceName}
      actions={
        section === 'users' && canInvite ? (
          <Button icon="plus" onClick={() => navigate('/admin/users/invite')}>
            Invite people
          </Button>
        ) : section === 'usage' ? (
          <AddCredits />
        ) : undefined
      }
    >
      <Tabs
        label="Admin sections"
        idBase="area"
        value={tab}
        onChange={(id) => {
          const to = TABS.find((t) => t.id === id)?.to;
          if (to) navigate(to);
        }}
        items={tabs.map((t) => ({ id: t.id, label: t.label }))}
      />
      <div role="tabpanel" aria-labelledby={`area-tab-${tab}`} className={mine.panel}>
        {section === 'users' ? (
          <div className={mine.split}>
            {tab === 'sso' ? null : <PeopleCard area />}
            <SingleSignOn />
          </div>
        ) : null}
        {section === 'audit' ? (
          <div className={mine.split}>
            {tab === 'keys' ? null : <AuditPage embedded />}
            <KeysPage embedded />
          </div>
        ) : null}
        {section === 'usage' ? <UsageBody /> : null}
      </div>
    </Page>
  );
}

/** Single sign-on needs an identity provider ACTIGEN is not connected to. The fields are shown switched off so the layout is the same as when it is connected. */
function SingleSignOn(): ReactNode {
  return (
    <Card as="section" className={styles.card}>
      <div className={styles.between}>
        <h2 className={styles.h2}>Single sign-on</h2>
        <Chip tone="neutral" icon="alert">
          Not connected
        </Chip>
      </div>
      <p className={styles.note} role="note">
        <Icon name="alert" size={18} />
        <span>
          Single sign-on is not set up. It needs your organisation’s sign-in service to be linked to ACTIGEN, and that link is not built
          yet. Everyone signs in with an e-mail and password, and a second check where one is required.
        </span>
      </p>
      <fieldset className={mine.off} disabled>
        <div className={styles.field}>
          <label htmlFor="sso-domain">Organisation domain</label>
          <input id="sso-domain" className={styles.input} placeholder="Not set" />
        </div>
        <div className={styles.field}>
          <label htmlFor="sso-provider">Provider</label>
          <select id="sso-provider" className={styles.input}>
            <option>Not chosen</option>
          </select>
        </div>
        <Toggle label="Require sign-in with the organisation" checked={false} onChange={() => undefined} disabled />
        <Toggle label="Allow password sign-in as well" checked onChange={() => undefined} disabled />
      </fieldset>
    </Card>
  );
}
