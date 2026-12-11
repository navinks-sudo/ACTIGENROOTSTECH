// Account security in Settings: passkeys, where you are signed in, your e-mail address, two-step sign-in, deleting the account,
// and (for an organisation's Admin) single sign-on. Each part talks to the server itself and says plainly what happened.
import { useState, type ReactNode } from 'react';
import { account } from '../../../../shared/contract/account.ts';
import { auth } from '../../../../shared/contract/auth.ts';
import { call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { EnrolFlow } from '../../pages/auth.tsx';
import { useMe, useSession } from '../../session.tsx';
import { msg, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import styles from '../space/Space.module.css';
import { addPasskey, deviceLabel, passkeyAssertion, passkeyProblem, passkeysWork } from './passkey.ts';

type Note = { ok: boolean; text: string } | null;
function Said({ note }: { note: Note }): ReactNode {
  if (!note) return null;
  return (
    <p className={note.ok ? undefined : styles.error} role={note.ok ? 'status' : 'alert'}>
      {note.text}
    </p>
  );
}

export function Passkeys(): ReactNode {
  const q = useData(() => call(account.passkeys), 'passkeys');
  const [name, setName] = useState(() => deviceLabel(navigator.userAgent));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const works = passkeysWork();
  const add = async (): Promise<void> => {
    setBusy(true);
    setNote(null);
    try {
      await addPasskey(name.trim() || 'Passkey');
      setNote({ ok: true, text: 'Passkey added. You can now sign in with it.' });
      q.reload();
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error && !(e instanceof DOMException) ? msg(e) : passkeyProblem(e) });
    } finally {
      setBusy(false);
    }
  };
  const rename = async (id: string, old: string): Promise<void> => {
    const next = window.prompt('A new name for this passkey', old)?.trim();
    if (!next || next === old) return;
    await call(account.passkeyRename, { name: next }, { id }).then(q.reload, (e: unknown) => setNote({ ok: false, text: msg(e) }));
  };
  const remove = async (id: string): Promise<void> => {
    await call(account.passkeyRemove, undefined, { id }).then(q.reload, (e: unknown) => setNote({ ok: false, text: msg(e) }));
  };
  const list = q.data?.passkeys ?? [];
  return (
    <section className={styles.panel} aria-labelledby="passkeys-title">
      <h2 id="passkeys-title">Passkeys</h2>
      <p>A passkey signs you in with your fingerprint, face or device PIN instead of a password. Nobody can copy it from a fake site.</p>
      {list.length ? (
        <ul className="col" style={{ gap: 8, listStyle: 'none', padding: 0, margin: 0 }}>
          {list.map((k) => (
            <li key={k.id} className={styles.row}>
              <b>{k.name}</b>
              <small>{k.lastUsed ? `Last used ${agoText(k.lastUsed)}` : `Added ${agoText(k.created)}`}</small>
              <Button size="sm" variant="ghost" onClick={() => void rename(k.id, k.name)}>
                Rename
              </Button>
              <Button size="sm" variant="ghost" icon="x" onClick={() => void remove(k.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>You have no passkeys yet.</p>
      )}
      {works ? (
        <form
          className={styles.row}
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <label className={styles.field}>
            Name for this device
            <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" icon="lock" state={busy ? 'loading' : 'idle'}>
            Add a passkey
          </Button>
        </form>
      ) : (
        <p>This browser cannot make passkeys.</p>
      )}
      <Said note={note} />
    </section>
  );
}

export function MySessions(): ReactNode {
  const q = useData(() => call(account.sessions), 'my-sessions');
  const [note, setNote] = useState<Note>(null);
  const { refresh } = useSession();
  const end = async (id: string, current: boolean): Promise<void> => {
    try {
      await call(account.endSession, undefined, { id });
      if (current) await refresh();
      else q.reload();
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    }
  };
  const others = async (): Promise<void> => {
    try {
      const r = await call(account.endOthers);
      setNote({ ok: true, text: r.ended === 1 ? 'Signed out of 1 other place.' : `Signed out of ${r.ended} other places.` });
      q.reload();
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    }
  };
  const list = q.data?.sessions ?? [];
  return (
    <section className={styles.panel} aria-labelledby="sessions-title">
      <h2 id="sessions-title">Where you are signed in</h2>
      <ul className="col" style={{ gap: 8, listStyle: 'none', padding: 0, margin: 0 }}>
        {list.map((s) => (
          <li key={s.id} className={styles.row}>
            <b>{s.device || 'A browser'}</b>
            <small>
              {s.ip} · last used {agoText(s.seen)}
            </small>
            {s.current ? <Chip tone="teal">This browser</Chip> : null}
            <Button size="sm" variant="ghost" icon="x" onClick={() => void end(s.id, s.current)}>
              Sign out
            </Button>
          </li>
        ))}
      </ul>
      {list.length > 1 ? (
        <div className={styles.row}>
          <Button variant="ghost" onClick={() => void others()}>
            Sign out everywhere else
          </Button>
        </div>
      ) : null}
      <Said note={note} />
    </section>
  );
}

export function ChangeEmail(): ReactNode {
  const me = useMe();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const go = async (): Promise<void> => {
    setBusy(true);
    setNote(null);
    try {
      await call(account.emailStart, { email, password });
      setPassword('');
      setNote({ ok: true, text: `Check ${email}: open the link there to finish. Your address stays ${me.email} until then.` });
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className={styles.panel}
      aria-labelledby="email-title"
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <h2 id="email-title">E-mail address</h2>
      <p>
        You sign in with <b>{me.email}</b>. To change it, we send a link to the new address; your old address is told too.
      </p>
      <div className={styles.form}>
        <label className={styles.field}>
          New e-mail address
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className={styles.field}>
          Your password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      </div>
      <div className={styles.row}>
        <Button type="submit" icon="mail" state={busy ? 'loading' : 'idle'} disabled={!email || !password}>
          Send the link
        </Button>
      </div>
      <Said note={note} />
    </form>
  );
}

export function ChangePassword(): ReactNode {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const go = async (): Promise<void> => {
    setBusy(true);
    setNote(null);
    try {
      await call(auth.changePassword, { current, next });
      setCurrent('');
      setNext('');
      setNote({ ok: true, text: 'Your password is changed. Every other sign-in was ended.' });
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className={styles.panel}
      aria-labelledby="pw-title"
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <h2 id="pw-title">Password</h2>
      <div className={styles.form}>
        <label className={styles.field}>
          Your password now
          <input
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          A new password
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            aria-describedby="pw-rule"
          />
          <small id="pw-rule" className={styles.rule}>
            At least 12 characters. Not a common word, your name or a run of keys.
          </small>
        </label>
      </div>
      <label className={styles.check}>
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Show the passwords
      </label>
      <div className={styles.row}>
        <Button type="submit" icon="lock" state={busy ? 'loading' : 'idle'} disabled={!current || !next}>
          Change password
        </Button>
      </div>
      <Said note={note} />
    </form>
  );
}

export function TwoStep(): ReactNode {
  const me = useMe();
  const { refresh } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <section className={styles.panel} aria-labelledby="twostep-title">
      <h2 id="twostep-title">Two-step code</h2>
      <p>
        {me.mfa.enabled
          ? 'On. You are asked for a code from your phone each time you sign in with a password.'
          : 'Off. Turn it on to ask for a code from an authenticator app after your password.'}
        {me.mfa.required && !me.mfa.enabled ? ' Your space requires it.' : ''}
      </p>
      {!me.mfa.enabled && !open ? (
        <div className={styles.row}>
          <Button variant="ghost" icon="lock" onClick={() => setOpen(true)}>
            Turn on two-step sign-in
          </Button>
        </div>
      ) : null}
      {open ? (
        <EnrolFlow
          onDone={() => {
            setOpen(false);
            void refresh();
          }}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </section>
  );
}

export function DeleteAccount(): ReactNode {
  const { refresh } = useSession();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const done = async (after: string): Promise<void> => {
    toast(`Your account will be deleted on ${new Date(after).toLocaleDateString()}. Sign in before then to keep it.`);
    await refresh();
  };
  const go = async (how: 'password' | 'passkey'): Promise<void> => {
    setBusy(true);
    setNote(null);
    try {
      const r =
        how === 'password' ? await call(account.remove, { password }) : await call(account.remove, { passkey: await passkeyAssertion() });
      await done(r.after);
    } catch (e) {
      setNote({ ok: false, text: e instanceof DOMException ? passkeyProblem(e) : msg(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={styles.panel} aria-labelledby="delete-title">
      <h2 id="delete-title">Delete my account</h2>
      <p>
        Your account is deleted 7 days after you ask. Until then, signing in again keeps it. If other people use your workspace and you are
        its only Admin, make someone else an Admin first.
      </p>
      {!open ? (
        <div className={styles.row}>
          <Button variant="danger" onClick={() => setOpen(true)}>
            Delete my account…
          </Button>
        </div>
      ) : (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void go('password');
          }}
        >
          <label className={styles.field}>
            Your password, to confirm
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <div className={styles.row}>
            <Button type="submit" variant="danger" state={busy ? 'loading' : 'idle'} disabled={!password}>
              Delete in 7 days
            </Button>
            {passkeysWork() ? (
              <Button variant="ghost" onClick={() => void go('passkey')}>
                Confirm with a passkey instead
              </Button>
            ) : null}
            <Button variant="quiet" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <Said note={note} />
    </section>
  );
}

/** For an organisation's Admin: let people sign in with the organisation's own sign-in service (OpenID Connect). */
export function SsoAdmin(): ReactNode {
  const me = useMe();
  const q = useData(() => call(account.sso), 'sso-admin');
  const [form, setForm] = useState<{ issuer: string; clientId: string; clientSecret: string; domain: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  if (me.baseRole !== 'Admin' || me.accountType === 'individual') return null;
  const d = q.data;
  if (!d) return null;
  const f = form ?? {
    issuer: d.config?.issuer ?? '',
    clientId: d.config?.clientId ?? '',
    clientSecret: '',
    domain: d.config?.domain ?? '',
  };
  const set = (k: keyof typeof f) => (v: string) => setForm({ ...f, [k]: v });
  const save = async (): Promise<void> => {
    setBusy(true);
    setNote(null);
    try {
      await call(account.ssoSave, {
        issuer: f.issuer.trim(),
        clientId: f.clientId.trim(),
        domain: f.domain.trim(),
        ...(f.clientSecret ? { clientSecret: f.clientSecret } : {}),
      });
      setForm(null);
      setNote({ ok: true, text: `Saved. People with an @${f.domain.trim()} address can now choose "Single sign-on" on the sign-in page.` });
      q.reload();
    } catch (e) {
      setNote({ ok: false, text: msg(e) });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (): Promise<void> => {
    await call(account.ssoRemove).then(
      () => {
        setForm(null);
        setNote({ ok: true, text: 'Single sign-on is off.' });
        q.reload();
      },
      (e: unknown) => setNote({ ok: false, text: msg(e) }),
    );
  };
  const field = (label: string, k: keyof typeof f, type = 'text', hint?: string): ReactNode => (
    <label className={styles.field}>
      {label}
      <input type={type} value={f[k]} placeholder={hint} autoComplete="off" onChange={(e) => set(k)(e.target.value)} />
    </label>
  );
  return (
    <form
      className={styles.panel}
      aria-labelledby="sso-title"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h2 id="sso-title">Single sign-on for your organisation</h2>
      <p>
        People in your workspace can sign in with your organisation’s own sign-in service (OpenID Connect: Microsoft Entra, Google
        Workspace, Okta and others). Register this return address there: <code>{d.callback}</code>. Only people you have already invited can
        sign in this way.
      </p>
      <div className={styles.form}>
        {field('Issuer address', 'issuer', 'url', 'https://login.example.org')}
        {field('Client ID', 'clientId')}
        {field('Client secret', 'clientSecret', 'password', d.config ? 'Saved. Leave empty to keep it.' : '')}
        {field('E-mail domain', 'domain', 'text', 'example.org')}
      </div>
      <div className={styles.row}>
        <Button type="submit" icon="lock" state={busy ? 'loading' : 'idle'} disabled={!f.issuer || !f.clientId || !f.domain}>
          Save
        </Button>
        {d.config ? (
          <Button variant="ghost" onClick={() => void remove()}>
            Turn off
          </Button>
        ) : null}
      </div>
      <Said note={note} />
    </form>
  );
}

/** Everything above, for the settings boards of organisations and archives. */
export function AccountSecurity(): ReactNode {
  return (
    <div className={styles.main} style={{ maxWidth: 880, margin: '24px auto', padding: '0 24px' }}>
      <ChangePassword />
      <TwoStep />
      <Passkeys />
      <MySessions />
      <ChangeEmail />
      <SsoAdmin />
      <DeleteAccount />
    </div>
  );
}
