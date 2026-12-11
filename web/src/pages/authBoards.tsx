// The public screens, drawn from the canvas boards (S1 landing, S2 sign-in and sign-up, S3 first run) with real fields and buttons where
// the boards draw sample ones. The boards are sample data, loaded with every database, so a signed-out visitor can see them.
// A social provider with no keys (and no development provider) is drawn as the
// board draws it, and its button shows a plain "Not connected" notice. Passkeys, single sign-on and e-mail are real.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react';
import { account } from '../../../shared/contract/account.ts';
import { auth } from '../../../shared/contract/auth.ts';
import { ApiError } from '../api.ts';
import { passkeyAssertion, passkeyProblem, passkeysWork } from '../features/settings/passkey.ts';
import { Provider, social } from '../../../shared/contract/social.ts';
import { boards, type Board } from '../../../shared/contract/boards.ts';
import { call } from '../api.ts';
import { hasCls, kids, Node, parseStyle, textOf, Tree, type El, type Patch } from '../canvasView.tsx';
import { Icon } from '../Icon.tsx';
import { Compare, livePatch, type Extra, type Live } from '../live.tsx';
import { t } from '../messages.ts';
import { navigate, useRoute } from '../router.tsx';
import { useSession } from '../session.tsx';
import { ErrorState, Skeleton, msg, useData, useToast } from '../ui.tsx';
import { Button } from '../ui/Button.tsx';
import { signInProblem } from './formCheck.ts';
import { FilmPanel, LogoFilm } from './logoFilm.tsx';
import { socialNotice, ssoNotice } from './socialNotice.ts';

/** True below 1024 px; the boards have a one-column version of sign-in and of the landing page, which also fits a tablet. */
function useNarrow(): boolean {
  const q = '(max-width: 1023px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = (): void => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}

/** One board with no menus around it, filling the window. */
function Bare({ b, patch }: { b: Board; patch: Patch }): ReactNode {
  const style = parseStyle(b.rootStyle);
  return (
    <div className={`${b.rootClass} bare`.trim()} style={{ ...style, width: '100%', height: undefined, minHeight: '100dvh' }}>
      <Tree nodes={b.main} patch={patch} />
    </div>
  );
}
/** The look the owner approved for every sign-in screen: the logo film on the left, the board's own form on the right. Fields, steps and wording are the board's. */
export function Split({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="fr as">
      <FilmPanel />
      <main className="as-form">{children}</main>
    </div>
  );
}

export function OpenBoard({ id, patch }: { id: string; patch: Patch }): ReactNode {
  const q = useData(() => call(boards.open, {}, { id }), `open-${id}`);
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const b = q.data;
  if (!b) return <Skeleton rows={4} />;
  const top = kids({ t: 'div', c: b.main });
  // sign-in, SSO, sign-up and the second step: the board's right-hand column
  if (b.rootClass.split(/\s+/).includes('auth') && top[1])
    return (
      <Split>
        <Tree nodes={[top[1]]} patch={patch} />
      </Split>
    );
  // forgot password: the heading and the first card (the other two cards are the board's later states)
  if (id === 'S2-05') {
    const [back, heading, cards] = [kids(top[0]).find((k) => k.t === 'a'), top[1], kids(top[2])[0]];
    return (
      <Split>
        <div className="col" style={{ gap: 24, width: 'min(400px, 100%)' }}>
          <div className="row">{back ? <Node el={back} patch={patch} /> : null}</div>
          {heading ? <Node el={heading} patch={patch} /> : null}
          {cards ? <Node el={cards} patch={patch} /> : null}
        </div>
      </Split>
    );
  }
  // sign-in on a phone: a short strip with the film, then the form
  if (id === 'S2-07')
    return (
      <main id="main">
        <div className="as-strip">
          <LogoFilm />
        </div>
        <Bare b={b} patch={(el, p) => (hasCls(el, 'row') && hasCls(kids(el)[0], 'logo') ? null : patch(el, p))} />
      </main>
    );
  return <Bare b={b} patch={patch} />;
}

/** Runs one request for a form: busy while it works, the plain words of the failure when it does not, and the field the server named. */
export function useRun(): {
  busy: boolean;
  error: string;
  /** the key of the field to mark ("email"), or '' when the failure is not about one field */
  field: string;
  fails: number;
  run: (f: () => Promise<void>) => (e?: SyntheticEvent) => void;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [field, setField] = useState('');
  const [fails, setFails] = useState(0);
  return {
    busy,
    error,
    field,
    fails,
    run: (f) => (e) => {
      e?.preventDefault();
      setBusy(true);
      setError('');
      setField('');
      f()
        .catch((x: unknown) => {
          setError(msg(x));
          setField(x instanceof ApiError ? (x.refusal?.field ?? '') : '');
          setFails((n) => n + 1);
        })
        .finally(() => setBusy(false));
    },
  };
}
/** The error and shake for one field: shown when the failure names this field, or (for the main field) when it names no field this form has. */
export function onField(r: { error: string; field: string; fails: number }, key: string, main = false): { error?: string; shake?: number } {
  const mine = r.field === key || (main && !['email', 'name', 'orgName', 'password'].includes(r.field));
  return mine && r.error ? { error: r.error, shake: r.fails } : {};
}
export const Problem = ({ text }: { text: string }): ReactNode =>
  text ? (
    <div className="ban err" role="alert">
      {text}
    </div>
  ) : null;

/** The button the board draws for something that cannot work here: it shows a plain notice. */
export function useNotConnected(): (what: string) => () => void {
  const toast = useToast();
  return (what) => () => toast(`Not connected: ${what}.`);
}
const SOCIAL = ['Google', 'Microsoft', 'Apple', 'Facebook'];
/** The four social buttons. A provider that is switched on sends the browser out to sign in; one that is not says so plainly. */
function useSocialActs(): NonNullable<Live['act']> {
  const nc = useNotConnected();
  return Object.fromEntries(
    SOCIAL.map((n) => {
      const p = Provider.parse(n.toLowerCase());
      // asked at the moment of the click, so it is always the server's answer now
      const click = (): void => {
        call(social.providers).then(
          (on) => (on[p] ? window.location.assign(`/api/auth/social/${p}/start`) : nc(`${n} sign-in`)()),
          () => nc(`${n} sign-in`)(),
        );
      };
      return [`${n === 'Facebook' ? 'f' : n[0]}${n}`, { onClick: click }];
    }),
  );
}

/** Puts the failure words just above a button of the board. */
const above =
  (label: string, text: string, base: Patch): Patch =>
  (el, path) => {
    const b = base(el, path);
    if (b !== undefined && el.t === 'a' && textOf(el).trim() === label)
      return (
        <>
          <Problem text={text} />
          {b}
        </>
      );
    return b;
  };

export function SignIn(): ReactNode {
  const { refresh } = useSession();
  const { query } = useRoute();
  const narrow = useNarrow();
  const acts = useSocialActs();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [unverified, setUnverified] = useState(false);
  const r = useRun();
  const inside = async (): Promise<void> => {
    await refresh();
    const next = query.get('next');
    navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/app/home', true);
  };
  const go = r.run(async () => {
    setUnverified(false);
    const bad = signInProblem(email, password);
    if (bad) throw new ApiError(400, bad.text, 'invalid', { error: bad.text, code: 'invalid', field: bad.field });
    try {
      await call(auth.login, { email, password });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unverified') setUnverified(true);
      throw e;
    }
    await inside();
  });
  const passkey = (): void => {
    if (!passkeysWork()) return toast('This browser cannot use passkeys. Sign in with your password.');
    passkeyAssertion()
      .then((a) => call(auth.passkeyLogin, a))
      .then(inside)
      .catch((e: unknown) => toast(e instanceof ApiError ? e.message : passkeyProblem(e)));
  };
  const resend = (): void => {
    call(auth.signupResend, { email }).then(
      () => toast(`A new confirmation link is on its way to ${email}.`),
      (e: unknown) => toast(msg(e)),
    );
  };
  const base = livePatch({
    form: 'signin',
    fields: {
      // the error goes on the field it is about; a wrong pair (or anything else) stays under Password
      Email: { value: email, set: setEmail, type: 'email', auto: 'username', focus: true, ...onField(r, 'email') },
      Password: { value: password, set: setPassword, type: 'password', auto: 'current-password', ...onField(r, 'password', true) },
    },
    act: {
      'Sign in': { submit: true, disabled: r.busy },
      'Create an account': { to: '/signup' },
      'Forgot your password?': { to: '/forgot' },
      'Sign in with a passkey': { onClick: passkey },
      Passkey: { onClick: passkey },
      ...acts,
      'Single sign-on for your organisation': { to: '/signin/sso' },
    },
  });
  return (
    <>
      <form id="signin" onSubmit={go} />
      <OpenBoard id={narrow ? 'S2-07' : 'S2-01'} patch={above('Sign in', socialNotice(query) || ssoNotice(query), base)} />
      {unverified ? (
        <div className="as-fixed-note" role="status" style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 20 }}>
          <Button variant="ghost" onClick={resend}>
            Send the confirmation link again
          </Button>
        </div>
      ) : null}
    </>
  );
}

/** S2-02: the organisation is found from the address, and the browser goes on to the organisation's own sign-in service. */
export function Sso(): ReactNode {
  const [email, setEmail] = useState('');
  const r = useRun();
  const patch = livePatch({
    form: 'sso',
    fields: {
      'Work email': { value: email, set: setEmail, type: 'email', auto: 'username', focus: true, error: r.error, shake: r.fails },
    },
    act: { 'Continue with single sign-on': { submit: true, disabled: r.busy }, 'Use a password instead': { to: '/signin' } },
  });
  return (
    <>
      <form
        id="sso"
        onSubmit={r.run(async () => {
          const { url } = await call(account.ssoStart, { email });
          window.location.assign(url);
        })}
      />
      <OpenBoard id="S2-02" patch={patch} />
    </>
  );
}

const strength = (pw: string): number => {
  if (!pw) return 0;
  let s = pw.length >= 8 ? 1 : 0;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw)) s++;
  if (pw.length >= 16 || /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.max(1, Math.min(4, s));
};
const BAR = ['', 'Weak', 'Fair', 'Good', 'Strong'];
export const deep = (el: El, pred: (e: El) => boolean): El | undefined => {
  if (pred(el)) return el;
  for (const k of kids(el)) {
    const f = deep(k, pred);
    if (f) return f;
  }
  return undefined;
};
export const styleOf = (el: El): CSSProperties => parseStyle(el.a?.style ?? '');

/** S2-03 (one person) and S2-04 (an organisation): real fields. The account waits for the link in the confirmation e-mail (in local and test runs the mail is kept in the local mailbox, /dev/mail). */
export function SignUp({ org }: { org: boolean }): ReactNode {
  const acts = useSocialActs();
  const { query } = useRoute();
  const r = useRun();
  const [sentTo, setSentTo] = useState('');
  const kind = org ? (query.get('type') === 'archives' ? 'Archives' : 'Enterprise') : 'Individual';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [pw, setPw] = useState('');
  const [terms, setTerms] = useState(true);
  const [news, setNews] = useState(false);
  const extra: Extra = (el, _path, patch) => {
    if (el.t === 'div' && hasCls(el, 'acct')) {
      const title = textOf(deep(el, (e) => hasCls(e, 'h5'))).trim();
      const on = title === kind;
      const to =
        title === 'Individual' ? '/signup' : title === 'Enterprise' ? '/signup/organisation' : '/signup/organisation?type=archives';
      const inner: Patch = (k) => {
        if (k.t === 'span' && hasCls(k, 'rad')) return <span className={`rad${on ? ' on' : ''}`} style={styleOf(k)} />;
        if (k.t === 'span' && hasCls(k, 'badge')) return <span className={`badge${on ? ' ai' : ''}`}>{textOf(k)}</span>;
        return undefined;
      };
      return (
        <div
          className={`acct${on ? ' on' : ''}`}
          role="radio"
          aria-checked={on}
          tabIndex={0}
          onClick={() => navigate(to)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate(to);
            }
          }}
        >
          <Tree nodes={el.c ?? []} patch={inner} />
        </div>
      );
    }
    // the bars show the real strength; empty until something is typed (the board draws a sample "Good")
    if (el.t === 'div' && hasCls(el, 'row') && kids(el).filter((k) => k.t === 'i').length === 4) {
      const s = strength(pw);
      const colour = s <= 1 ? 'var(--red)' : s === 2 ? 'var(--amber)' : 'var(--teal)';
      return (
        <div className="row" style={{ gap: 4 }} aria-live="polite">
          {[1, 2, 3, 4].map((n) => (
            <i
              key={n}
              style={{ flex: 1, height: 4, borderRadius: 4, background: n <= s ? colour : 'var(--line2)', transition: 'background 120ms' }}
            />
          ))}
          <span className="xs b" style={{ marginLeft: 8, color: colour, minWidth: 40 }}>
            {BAR[s]}
          </span>
        </div>
      );
    }
    if (el.t === 'div' && hasCls(el, 'row') && hasCls(kids(el)[0], 'chk')) {
      const isTerms = textOf(el).includes('Terms');
      const on = isTerms ? terms : news;
      const flip = (): void => (isTerms ? setTerms : setNews)((v) => !v);
      return (
        <div className={el.a?.class} style={styleOf(el)}>
          <span
            className={`chk${on ? ' on' : ''}`}
            role="checkbox"
            aria-checked={on}
            aria-label={isTerms ? 'I agree to the Terms' : 'News about new features'}
            tabIndex={0}
            style={{ cursor: 'pointer' }}
            onClick={flip}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                flip();
              }
            }}
          >
            {on ? <Icon name="check" size={12} sw={3} /> : null}
          </span>
          <Tree nodes={(el.c ?? []).slice(1)} patch={patch} />
        </div>
      );
    }
    return undefined;
  };
  const patch = livePatch(
    {
      form: 'signup',
      fields: {
        'Your name': { value: name, set: setName, auto: 'name', focus: true, ...onField(r, 'name') },
        Email: { value: email, set: setEmail, type: 'email', auto: 'email', ...onField(r, 'email') },
        'Organisation name': { value: company, set: setCompany, auto: 'organization', ...onField(r, 'orgName') },
        Password: { value: pw, set: setPw, type: 'password', auto: 'new-password', ...onField(r, 'password', true) },
      },
      act: { 'Sign in': { to: '/signin' }, 'Create account': { submit: true, disabled: r.busy || !terms }, ...acts },
    },
    extra,
  );
  if (sentTo) return <CheckEmail email={sentTo} onChange={() => setSentTo('')} />;
  return (
    <>
      <form
        id="signup"
        onSubmit={r.run(async () => {
          await call(auth.signup, {
            name,
            email,
            password: pw,
            accountType: kind === 'Individual' ? 'individual' : kind === 'Archives' ? 'archives' : 'enterprise',
            orgName: org ? company : undefined,
            terms: true,
            termsVersion: TERMS_VERSION,
            news,
          });
          setSentTo(email);
        })}
      />
      <OpenBoard id={org ? 'S2-04' : 'S2-03'} patch={patch} />
    </>
  );
}

/** The version of the terms a person agrees to at sign-up; kept with the account. */
export const TERMS_VERSION = '2026-12';

/** Shown only where the server keeps mail on this computer (local and test runs). */
function LocalMailbox(): ReactNode {
  const q = useData(() => call(auth.options), 'auth-options');
  if (!q.data?.localMailbox) return null;
  return (
    <a className="xs" href="/dev/mail" target="_blank" rel="noopener">
      Open the local mailbox
    </a>
  );
}

/** After sign-up: the link is in the mail. Send it again (the server limits how often), or go back and use another address. */
function CheckEmail({ email, onChange }: { email: string; onChange: () => void }): ReactNode {
  const toast = useToast();
  const [wait, setWait] = useState(30);
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);
  const resend = (): void => {
    setWait(60);
    call(auth.signupResend, { email }).then(
      () => toast(`A new link is on its way to ${email}.`),
      (e: unknown) => toast(msg(e)),
    );
  };
  return (
    <Split>
      <div className="col" style={{ gap: 16, width: 'min(400px, 100%)' }}>
        <h1 className="d2" tabIndex={-1}>
          Check your email
        </h1>
        <p>
          We sent a link to <b>{email}</b>. Open it to confirm your address and finish making your account. The link works once, for 24
          hours.
        </p>
        <p className="sub">Nothing there? Look in your spam folder, or send it again.</p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={wait > 0} onClick={resend}>
            {wait > 0 ? `Send again in ${wait}s` : 'Send again'}
          </Button>
          <Button variant="quiet" onClick={onChange}>
            Change address
          </Button>
        </div>
        <LocalMailbox />
      </div>
    </Split>
  );
}

/** /verify/<token>: the link from the confirmation e-mail. Confirms, signs in, and opens the first-run guide. */
export function Verify({ token }: { token: string }): ReactNode {
  const { refresh } = useSession();
  const [error, setError] = useState('');
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    call(auth.verify, { token })
      .then(async () => {
        await refresh();
        navigate('/welcome', true);
      })
      .catch((e: unknown) => setError(msg(e)));
  }, [token, refresh]);
  return (
    <Split>
      <div className="col" style={{ gap: 16, width: 'min(400px, 100%)' }}>
        <h1 className="d2">{error ? 'This link did not work' : 'Confirming your email…'}</h1>
        <Problem text={error} />
        {error ? (
          <a className="btn" href="/signin">
            Go to sign in
          </a>
        ) : null}
      </div>
    </Split>
  );
}

/** /email/<token>: the link sent to a new address. Works in any browser. */
export function ConfirmEmail({ token }: { token: string }): ReactNode {
  const [state, setState] = useState<{ done: boolean; error: string }>({ done: false, error: '' });
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    call(account.emailConfirm, { token }).then(
      () => setState({ done: true, error: '' }),
      (e: unknown) => setState({ done: false, error: msg(e) }),
    );
  }, [token]);
  return (
    <Split>
      <div className="col" style={{ gap: 16, width: 'min(400px, 100%)' }}>
        <h1 className="d2">
          {state.done ? 'Your email address is changed' : state.error ? 'This link did not work' : 'Changing your address…'}
        </h1>
        {state.done ? <p>Sign in again with your new address. Your old address was told about the change.</p> : null}
        <Problem text={state.error} />
        {state.done || state.error ? (
          <a className="btn" href="/signin">
            Go to sign in
          </a>
        ) : null}
      </div>
    </Split>
  );
}

export function Forgot(): ReactNode {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const r = useRun();
  const go = r.run(async () => {
    await call(auth.forgot, { email });
    setSent(true);
    toast(`If an account uses ${email}, a link to choose a new password is on its way. It works once, for one hour.`);
  });
  const base = livePatch({
    form: 'forgot',
    fields: { Email: { value: email, set: setEmail, type: 'email', auto: 'username', focus: true, error: r.error, shake: r.fails } },
    act: { 'Send me a link': { submit: true, disabled: r.busy }, 'Back to sign in': { to: '/signin' } },
  });
  // the address in step 2 is the one that was typed
  const patch: Patch = (el, path) => (el.t === 'b' && textOf(el).includes('@') && email ? <b>{email}</b> : base(el, path));
  return (
    <>
      <form id="forgot" onSubmit={go} />
      <OpenBoard id="S2-05" patch={patch} />
      {sent ? (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 20 }}>
          <LocalMailbox />
        </div>
      ) : null}
    </>
  );
}

/** The second step: six boxes the board draws, over one real field that takes the code. */
export function MfaCode(): ReactNode {
  const { refresh, signOut } = useSession();
  const nc = useNotConnected();
  const [code, setCode] = useState('');
  const r = useRun();
  const go = r.run(async () => {
    await call(auth.mfa, { code: code.trim() });
    await refresh();
  });
  const base = livePatch({
    form: 'mfa',
    act: {
      'Verify and continue': { submit: true, disabled: r.busy || code.trim().length < 6 },
      'Use a passkey instead': { onClick: nc('passkey') },
      'Use an authenticator app': { onClick: () => undefined },
      'Send again in 0:28': { onClick: nc('email') },
    },
  });
  const withProblem = above('Verify and continue', r.error, base);
  const patch: Patch = (el, path) => {
    if (el.t === 'div' && hasCls(el, 'otp')) {
      const typed = code.replace(/\s/g, '').slice(0, 6);
      const boxes = kids(el);
      // until something is typed, the boxes show the board's own example digits and cursor
      const digits = typed || boxes.map((x) => textOf(x)).join('');
      const at = typed ? Math.min(typed.length, 5) : boxes.findIndex((x) => hasCls(x, 'f'));
      return (
        <div className={`otp${r.error ? ' bad' : ''}`} style={{ position: 'relative' }}>
          {boxes.map((_s, i) => (
            <span key={i} className={i === at ? 'f' : ''}>
              {digits[i] ?? ''}
            </span>
          ))}
          <input
            aria-label={t('mfa.code')}
            form="mfa"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
            maxLength={24}
            style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'text' }}
          />
        </div>
      );
    }
    return withProblem(el, path);
  };
  return (
    <>
      <form id="mfa" onSubmit={go} />
      <OpenBoard id="S2-06" patch={patch} />
      <button type="button" className="sr" onClick={() => void signOut()}>
        {t('common.cancel')}
      </button>
    </>
  );
}

/** A board shown as it is, for the screens that have no working parts yet. */
export function OpenPage({ id }: { id: string }): ReactNode {
  return (
    <div data-drawn-board={id} style={{ display: 'contents' }}>
      <OpenBoard id={id} patch={() => undefined} />
    </div>
  );
}

// ---- the landing page ----
const SECTION: Record<string, string> = { 'How it works': 'how', 'What it does': 'what', 'Who it is for': 'who', Pricing: 'pricing' };
const SCROLL: Record<string, string> = {
  'How it works': 'how',
  'See how it works': 'how',
  'What it does': 'what',
  'Who it is for': 'who',
  Pricing: 'pricing',
  Individuals: 'who',
  Enterprises: 'who',
  Archives: 'who',
};
const toId = (id: string): void => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};

export function PricingPage(): ReactNode {
  const narrow = useNarrow();
  const nc = useNotConnected();
  const { path } = useRoute();
  useEffect(() => {
    if (path === '/pricing') window.setTimeout(() => toId('pricing'), 400);
  }, [path]);
  const act: NonNullable<Live['act']> = {
    'Sign in': { to: '/signin' },
    'Get started': { to: '/signup' },
    'Start free': { to: '/signup' },
    'Talk to us': { onClick: nc('the contact form, which needs email') },
    Guide: { onClick: nc('the guide') },
    Privacy: { onClick: nc('the privacy notice') },
    Terms: { onClick: nc('the terms') },
    Contact: { onClick: nc('the contact form, which needs email') },
  };
  for (const [label, id] of Object.entries(SCROLL)) act[label] = { onClick: () => toId(id), href: `#${id}` };
  const extra: Extra = (el, _path, patch) => {
    if (el.t === 'div' && hasCls(el, 'sec')) {
      const id = SECTION[textOf(deep(el, (e) => hasCls(e, 'eyebrow'))).trim()];
      if (id)
        return (
          <div className={el.a?.class} style={styleOf(el)} id={id}>
            <Tree nodes={el.c ?? []} patch={patch} />
          </div>
        );
    }
    if (el.t === 'div' && hasCls(el, 'cmp')) {
      const hero = /left:\s*54%/.test(deep(el, (e) => hasCls(e, 'hd'))?.a?.style ?? '');
      return <Compare el={el} patch={patch} sweep={hero} />;
    }
    return undefined;
  };
  return <OpenBoard id={narrow ? 'S1-02' : 'S1-01'} patch={livePatch({ act }, extra)} />;
}
