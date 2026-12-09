import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { admin } from '../../../shared/contract/admin.ts';
import { auth } from '../../../shared/contract/auth.ts';
import { call } from '../api.ts';
import { t } from '../messages.ts';
import { Link, navigate, useRoute } from '../router.tsx';
import { useMe, useSession } from '../session.tsx';
import { Banner, Button, Card, Empty, PageHead, StateView, TextInput, msg, useData, when } from '../ui.tsx';

function Frame({ title, sub, children }: { title: string; sub?: string; children: ReactNode }): ReactNode {
  return (
    <main className="auth" id="main">
      <div className="card stack">
        <img className="lg" src="/brand/actigen-logo.png" alt="ACTIGEN" />
        <div>
          <h1 id="page-title" tabIndex={-1} style={{ fontSize: 24 }}>
            {title}
          </h1>
          {sub ? <p className="mut">{sub}</p> : null}
        </div>
        {children}
      </div>
    </main>
  );
}
function useForm(): { busy: boolean; error: string | null; run: (f: () => Promise<void>) => (e?: SyntheticEvent) => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run =
    (f: () => Promise<void>) =>
    (e?: SyntheticEvent): void => {
      e?.preventDefault();
      setBusy(true);
      setError(null);
      f()
        .catch((x: unknown) => setError(msg(x)))
        .finally(() => setBusy(false));
    };
  return { busy, error, run };
}
const Err = ({ text }: { text: string | null }): ReactNode =>
  text ? (
    <Banner tone="bad" live="assertive">
      {text}
    </Banner>
  ) : null;

export function SignIn(): ReactNode {
  const { refresh } = useSession();
  const { query } = useRoute();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const f = useForm();
  const go = f.run(async () => {
    await call(auth.login, { email, password });
    await refresh();
    const next = query.get('next');
    navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/app/home', true);
  });
  return (
    <Frame title={t('signin.title')} sub={t('signin.sub')}>
      <form className="stack" onSubmit={go}>
        <Err text={f.error} />
        <TextInput label={t('field.email')} type="email" value={email} onChange={setEmail} autoComplete="username" required />
        <TextInput
          label={t('field.password')}
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
        />
        <Button kind="primary" type="submit" loading={f.busy}>
          {t('signin.button')}
        </Button>
        <div className="row sm">
          <Link to="/forgot">{t('signin.forgot')}</Link>
          <Link to="/guest">{t('signin.guest')}</Link>
        </div>
      </form>
    </Frame>
  );
}

export function Forgot(): ReactNode {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const f = useForm();
  const go = f.run(async () => {
    await call(auth.forgot, { email });
    setSent(true);
  });
  return (
    <Frame title={t('forgot.title')} sub={t('forgot.sub')}>
      {sent ? (
        <Banner tone="info" live="polite">
          {t('forgot.sent')}
        </Banner>
      ) : (
        <form className="stack" onSubmit={go}>
          <Err text={f.error} />
          <TextInput label={t('field.email')} type="email" value={email} onChange={setEmail} autoComplete="username" required />
          <Button kind="primary" type="submit" loading={f.busy}>
            {t('forgot.button')}
          </Button>
        </form>
      )}
      <Link to="/signin">{t('common.backSignin')}</Link>
    </Frame>
  );
}

function NewPassword({
  onSubmit,
  button,
  busy,
  error,
}: {
  onSubmit: (pw: string) => void;
  button: string;
  busy: boolean;
  error: string | null;
}): ReactNode {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const mismatch = b.length > 0 && a !== b;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!mismatch) onSubmit(a);
      }}
    >
      <Err text={error} />
      <TextInput
        label={t('field.newPassword')}
        type="password"
        value={a}
        onChange={setA}
        autoComplete="new-password"
        hint={t('password.rules')}
        required
      />
      <TextInput
        label={t('field.repeatPassword')}
        type="password"
        value={b}
        onChange={setB}
        autoComplete="new-password"
        error={mismatch ? t('password.mismatch') : null}
        required
      />
      <Button kind="primary" type="submit" loading={busy} disabled={!a || mismatch}>
        {button}
      </Button>
    </form>
  );
}
export function Reset({ token }: { token: string }): ReactNode {
  const [done, setDone] = useState(false);
  const f = useForm();
  return (
    <Frame title={t('reset.title')}>
      {done ? (
        <>
          <Banner tone="ok" live="polite">
            {t('reset.done')}
          </Banner>
          <Link to="/signin" className="btn btn--primary">
            {t('signin.button')}
          </Link>
        </>
      ) : (
        <NewPassword
          busy={f.busy}
          error={f.error}
          button={t('reset.button')}
          onSubmit={(pw) =>
            f.run(async () => {
              await call(auth.reset, { token, next: pw });
              setDone(true);
            })()
          }
        />
      )}
    </Frame>
  );
}
export function Invite({ token }: { token: string }): ReactNode {
  const q = useData(() => call(auth.inviteInfo, { token }), token);
  const [name, setName] = useState('');
  const [done, setDone] = useState(false);
  const f = useForm();
  const submit = (p: string): void =>
    f.run(async () => {
      await call(auth.acceptInvite, { token, name, password: p });
      setDone(true);
    })();
  return (
    <Frame title={t('invite.title')}>
      <StateView q={q} denied={() => <Banner tone="bad">{t('invite.gone')}</Banner>}>
        {(d) =>
          done ? (
            <>
              <Banner tone="ok" live="polite">
                {t('invite.done')}
              </Banner>
              <Link to="/signin" className="btn btn--primary">
                {t('signin.button')}
              </Link>
            </>
          ) : (
            <div className="stack">
              <p>{t('invite.sub', { space: d.spaceName, role: d.roleLabel, email: d.email })}</p>
              <TextInput label={t('field.name')} value={name} onChange={setName} autoComplete="name" required />
              <NewPassword busy={f.busy} error={f.error} button={t('invite.button')} onSubmit={submit} />
            </div>
          )
        }
      </StateView>
    </Frame>
  );
}
export function Guest(): ReactNode {
  const { refresh } = useSession();
  const [code, setCode] = useState('');
  const f = useForm();
  const go = f.run(async () => {
    await call(auth.guestJoin, { code });
    await refresh();
    navigate('/app/home', true);
  });
  return (
    <Frame title={t('guest.title')} sub={t('guest.sub')}>
      <form className="stack" onSubmit={go}>
        <Err text={f.error} />
        <TextInput label={t('guest.code')} value={code} onChange={setCode} required />
        <Button kind="primary" type="submit" loading={f.busy}>
          {t('guest.button')}
        </Button>
      </form>
      <Link to="/signin">{t('common.backSignin')}</Link>
    </Frame>
  );
}

export function MfaCode(): ReactNode {
  const { refresh, signOut } = useSession();
  const [code, setCode] = useState('');
  const f = useForm();
  const go = f.run(async () => {
    await call(auth.mfa, { code: code.trim() });
    await refresh();
  });
  return (
    <Frame title={t('mfa.title')} sub={t('mfa.sub')}>
      <form className="stack" onSubmit={go}>
        <Err text={f.error} />
        <TextInput label={t('mfa.code')} value={code} onChange={setCode} autoComplete="one-time-code" hint={t('mfa.hint')} required />
        <Button kind="primary" type="submit" loading={f.busy}>
          {t('mfa.button')}
        </Button>
        <Button kind="quiet" onClick={() => void signOut()}>
          {t('common.cancel')}
        </Button>
      </form>
    </Frame>
  );
}
export function EnrolFlow({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }): ReactNode {
  const start = useData(() => call(auth.mfaStart), 'enrol');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const f = useForm();
  const confirm = f.run(async () => {
    const r = await call(auth.mfaConfirm, { code: code.trim() });
    setRecovery(r.recovery);
  });
  if (recovery)
    return (
      <div className="stack">
        <Banner tone="warn">{t('enrol.recovery')}</Banner>
        <ul className="mono stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {recovery.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <Button kind="primary" onClick={onDone}>
          {t('enrol.done')}
        </Button>
      </div>
    );
  return (
    <StateView q={start}>
      {(d) => (
        <form className="stack" onSubmit={confirm}>
          <p>{t('enrol.step1')}</p>
          <code style={{ wordBreak: 'break-all', background: 'var(--paper2)', padding: 8, borderRadius: 8 }}>{d.secret}</code>
          <p className="hint">{t('enrol.step1b')}</p>
          <Err text={f.error} />
          <TextInput label={t('mfa.code')} value={code} onChange={setCode} autoComplete="one-time-code" required />
          <Button kind="primary" type="submit" loading={f.busy}>
            {t('enrol.button')}
          </Button>
          <Button kind="quiet" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        </form>
      )}
    </StateView>
  );
}
export function MfaEnrol(): ReactNode {
  const { refresh, signOut } = useSession();
  return (
    <Frame title={t('enrol.title')} sub={t('enrol.sub')}>
      <EnrolFlow onDone={() => void refresh()} onCancel={() => void signOut()} />
    </Frame>
  );
}

export function ChangePassword({ forced }: { forced?: boolean }): ReactNode {
  const { refresh, signOut } = useSession();
  const [current, setCurrent] = useState('');
  const [done, setDone] = useState(false);
  const f = useForm();
  const submit = (pw: string): void =>
    f.run(async () => {
      await call(auth.changePassword, { current, next: pw });
      setDone(true);
      await refresh();
    })();
  const body = (
    <div className="stack">
      {forced ? <Banner tone="warn">{t('password.must')}</Banner> : null}
      {done ? (
        <Banner tone="ok" live="polite">
          {t('password.changed')}
        </Banner>
      ) : null}
      <TextInput
        label={t('field.currentPassword')}
        type="password"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        required
      />
      <NewPassword busy={f.busy} error={f.error} button={t('password.button')} onSubmit={submit} />
    </div>
  );
  if (!forced)
    return (
      <Card>
        <h2>{t('password.title')}</h2>
        {body}
      </Card>
    );
  return (
    <Frame title={t('password.title')}>
      {body}
      <Button kind="quiet" onClick={() => void signOut()}>
        {t('shell.signOut')}
      </Button>
    </Frame>
  );
}

/** Platform support lands here: the spaces that opened a pass for them, and nothing else. */
export function SpacePicker(): ReactNode {
  const me = useMe();
  const { enterSpace, signOut } = useSession();
  const q = useData(() => call(admin.supportSpaces), 'spaces');
  return (
    <main className="auth" id="main">
      <div className="card stack" style={{ width: 'min(560px, 100%)' }}>
        <PageHead title={t('support.title')} sub={t('support.sub', { name: me.name })} />
        <StateView q={q} empty={(d) => d.spaces.length === 0} emptyText={t('support.none')}>
          {(d) => (
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {d.spaces.map((s) => (
                <li key={s.id} className="card card--flat">
                  <h2>{s.name}</h2>
                  <p className="mut sm">{t('support.reason', { reason: s.reason, when: when(s.until) })}</p>
                  <Button kind="primary" onClick={() => void enterSpace(s.id)}>
                    {t('support.open')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </StateView>
        <Button kind="quiet" onClick={() => void signOut()}>
          {t('shell.signOut')}
        </Button>
      </div>
    </main>
  );
}
export const NotFound = (): ReactNode => (
  <div className="stack">
    <PageHead title={t('notfound.title')} />
    <Empty
      text={t('notfound.text')}
      action={
        <Link to="/app/home" className="btn btn--primary">
          {t('nav.home')}
        </Link>
      }
    />
  </div>
);
