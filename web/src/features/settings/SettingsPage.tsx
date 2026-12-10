import { useState, type ReactNode } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { auth } from '../../../../shared/contract/auth.ts';
import { call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { Methods, SettingsBoard } from '../../pages/socialStep.tsx';
import { Link } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { Switch, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import styles from '../space/Space.module.css';

type Tab = 'privacy' | 'signin' | 'data';
type Session = { id: string; who: string; device: string; seen: string; current: boolean };

/** /app/settings: an Individual account gets the typed screen; the other account types keep their own board. */
export function SettingsRoute(): ReactNode {
  const me = useMe();
  return me.accountType === 'individual' ? <SettingsPage /> : <SettingsBoard />;
}

/** Settings and privacy (S4-14): who may see living people, how you sign in, where you are signed in, and your data. Everything is off or careful until you change it. */
function SettingsPage(): ReactNode {
  const [tab, setTab] = useState<Tab>('privacy');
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

function SignIn(): ReactNode {
  const me = useMe();
  const sessions = useData(() => call(admin.sessions).catch(() => null), 'settings-sessions');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const change = async (): Promise<void> => {
    setNote(null);
    setBusy('loading');
    try {
      await call(auth.changePassword, { current, next });
      setCurrent('');
      setNext('');
      setBusy('success');
      setNote({ ok: true, text: 'Your password is changed.' });
      window.setTimeout(() => setBusy('idle'), 1400);
    } catch (e) {
      setBusy('idle');
      setNote({ ok: false, text: msg(e) });
    }
  };
  const end = async (id: string): Promise<void> => {
    try {
      await call(admin.endSession, undefined, { id });
      sessions.reload();
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    }
  };
  const everyone = sessions.data?.all === true;
  const rows: Session[] = (sessions.data?.sessions ?? []).map((s) => ({
    id: s.id,
    who: s.user,
    device: s.device,
    seen: s.seen,
    current: s.current,
  }));
  const columns: readonly Column<Session>[] = [
    ...(everyone ? [{ id: 'who', header: 'Who', cell: (s: Session) => s.who, sortValue: (s: Session) => s.who }] : []),
    { id: 'device', header: 'Where', cell: (s) => <b>{s.device || 'A browser'}</b>, sortValue: (s) => s.device },
    {
      id: 'seen',
      header: 'Last used',
      cell: (s) => agoText(s.seen),
      sortValue: (s) => s.seen,
      sortWords: ['oldest first', 'newest first'],
    },
    {
      id: 'now',
      header: 'This one',
      cell: (s) =>
        s.current ? (
          <Chip tone="teal">This browser</Chip>
        ) : (
          <Button size="sm" variant="ghost" icon="x" onClick={() => void end(s.id)}>
            Sign out
          </Button>
        ),
    },
  ];
  return (
    <>
      <form
        className={styles.panel}
        aria-label="Change password"
        onSubmit={(e) => {
          e.preventDefault();
          void change();
        }}
      >
        <h2>Password</h2>
        <div className={styles.form}>
          <label className={styles.field}>
            Your password now
            <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          <label className={styles.field}>
            A new password
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
        </div>
        <div className={styles.row}>
          <Button type="submit" icon="lock" state={busy} disabled={current === '' || next === ''}>
            Change password
          </Button>
        </div>
        {note ? (
          <p className={note.ok ? undefined : styles.error} role={note.ok ? 'status' : 'alert'}>
            {note.text}
          </p>
        ) : null}
      </form>
      <section className={styles.panel} aria-label="Two-step code and sign-in methods">
        <h2>Two-step code</h2>
        <p>
          {me.mfa.enabled ? 'On. You are asked for a code from your phone each time you sign in.' : 'Off.'}
          {me.mfa.required && !me.mfa.enabled ? ' Your space requires it.' : ''}
        </p>
        <Methods />
      </section>
      {rows.length > 0 ? (
        <section aria-labelledby="where-title">
          <h2 id="where-title" className={styles.h2}>
            {everyone ? 'Where people are signed in' : 'Where you are signed in'}
          </h2>
          <Collection<Session>
            id="settings-sessions"
            label={everyone ? 'Where people are signed in' : 'Where you are signed in'}
            mirrorUrl={false}
            items={rows}
            defaultView="table"
            getKey={(s) => s.id}
            getLabel={(s) => s.device || 'A browser'}
            columns={columns}
            renderCard={(s) => (
              <CollectionCard title={s.device || 'A browser'} icon="lock" facts={[agoText(s.seen), s.current ? 'This browser' : '']} />
            )}
            renderThumb={(s) => <CollectionThumb caption={s.device || 'A browser'} icon="lock" />}
          />
        </section>
      ) : null}
      <NotConnected title="Passkeys: not connected">
        Signing in with a passkey is not available yet. Your password, and a two-step code if you use one, work.
      </NotConnected>
    </>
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
      <NotConnected title="Deleting the account: not connected">
        There is no button for this yet. Nothing here removes your account or your files.
      </NotConnected>
    </>
  );
}
