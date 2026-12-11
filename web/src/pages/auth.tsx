import { useEffect, useState, type SyntheticEvent, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { admin } from '../../../shared/contract/admin.ts';
import { auth } from '../../../shared/contract/auth.ts';
import { call } from '../api.ts';
import { t } from '../messages.ts';
import { Link, navigate } from '../router.tsx';
import { useMe, useSession } from '../session.tsx';
import { Banner, Button, Card, Empty, PageHead, StateView, TextInput, msg, useData, when } from '../ui.tsx';

function Frame({ title, sub, children }: { title: string; sub?: string; children: ReactNode }): ReactNode {
  return (
    <div className="fr auth" style={{ minHeight: '100dvh' }}>
      <div
        className="art"
        style={{
          background: '#0B3F3A',
          color: '#EAF3F0',
          padding: '48px 56px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div>
          <span className="logo onteal">
            <img src="/brand/actigen-logo-reversed.png" alt="ACTIGEN" style={{ height: 140 }} />
          </span>
        </div>
      </div>
      <main id="main" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div className="col" style={{ gap: 20, width: 400 }}>
          <div className="col" style={{ gap: 6 }}>
            <h1 className="d2" id="page-title" tabIndex={-1}>
              {title}
            </h1>
            {sub ? <p className="mut">{sub}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </div>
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
          <Link to="/signin" className="btn p">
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
              <Link to="/signin" className="btn p">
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
  // A pass link carries the code after the #, so it never reaches a server log.
  const [code, setCode] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('code') ?? '');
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

// The authenticator link drawn as a QR code, made in the browser so the key never leaves this page.
function EnrolQr({ uri }: { uri: string }): ReactNode {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(uri, { margin: 1, width: 200 }).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [uri]);
  return src ? (
    <img src={src} width={200} height={200} alt={t('enrol.qr')} data-enrol-qr="" style={{ borderRadius: 8, alignSelf: 'center' }} />
  ) : null;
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
          <EnrolQr uri={d.uri} />
          <p className="hint">{t('enrol.key')}</p>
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
        <Link to="/operator" className="btn g">
          {t('support.platform')}
        </Link>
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
        <Link to="/app/home" className="btn p">
          {t('nav.home')}
        </Link>
      }
    />
  </div>
);
