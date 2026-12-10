// The public screens, drawn from the canvas boards (S1 landing, S2 sign-in and sign-up, S3 first run) with real fields and buttons where
// the boards draw sample ones. The boards are sample data, loaded with every database, so a signed-out visitor can see them.
// What cannot work on this computer (passkey, Google, Microsoft, Apple and Facebook sign-in, single sign-on, e-mail) is drawn as the
// board draws it, and its button shows a plain "Not connected" notice.
import { useEffect, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react';
import { auth } from '../../../shared/contract/auth.ts';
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
import { FilmPanel, LogoFilm } from './logoFilm.tsx';
import { socialNotice } from './socialNotice.ts';

/** True on a phone-sized window; the boards have a separate phone version of sign-in and of the landing page. */
function useNarrow(): boolean {
  const q = '(max-width: 700px)';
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
      <>
        <div className="as-strip">
          <LogoFilm />
        </div>
        <Bare b={b} patch={(el, p) => (hasCls(el, 'row') && hasCls(kids(el)[0], 'logo') ? null : patch(el, p))} />
      </>
    );
  return <Bare b={b} patch={patch} />;
}

/** Runs one request for a form: busy while it works, the plain words of the failure when it does not. */
export function useRun(): { busy: boolean; error: string; fails: number; run: (f: () => Promise<void>) => (e?: SyntheticEvent) => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fails, setFails] = useState(0);
  return {
    busy,
    error,
    fails,
    run: (f) => (e) => {
      e?.preventDefault();
      setBusy(true);
      setError('');
      f()
        .catch((x: unknown) => {
          setError(msg(x));
          setFails((n) => n + 1);
        })
        .finally(() => setBusy(false));
    },
  };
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
  const nc = useNotConnected();
  const acts = useSocialActs();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const r = useRun();
  const go = r.run(async () => {
    await call(auth.login, { email, password });
    await refresh();
    const next = query.get('next');
    navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/app/home', true);
  });
  const base = livePatch({
    form: 'signin',
    fields: {
      Email: { value: email, set: setEmail, type: 'email', auto: 'username', focus: true },
      Password: { value: password, set: setPassword, type: 'password', auto: 'current-password', error: r.error, shake: r.fails },
    },
    act: {
      'Sign in': { submit: true, disabled: r.busy },
      'Create an account': { to: '/signup' },
      'Forgot your password?': { to: '/forgot' },
      'Sign in with a passkey': { onClick: nc('passkey') },
      Passkey: { onClick: nc('passkey') },
      ...acts,
      'Single sign-on for your organisation': { to: '/signin/sso' },
    },
  });
  return (
    <>
      <form id="signin" onSubmit={go} />
      <OpenBoard id={narrow ? 'S2-07' : 'S2-01'} patch={above('Sign in', socialNotice(query), base)} />
    </>
  );
}

/** S2-02: the organisation is found from the address. Nothing can be connected here, so the button says so. */
export function Sso(): ReactNode {
  const nc = useNotConnected();
  const [email, setEmail] = useState('');
  const patch = livePatch({
    form: 'sso',
    fields: { 'Work email': { value: email, set: setEmail, type: 'email', auto: 'username', focus: true } },
    act: { 'Continue with single sign-on': { submit: true }, 'Use a password instead': { to: '/signin' } },
  });
  return (
    <>
      <form
        id="sso"
        onSubmit={(e) => {
          e.preventDefault();
          nc('single sign-on')();
        }}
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

/** S2-03 (one person) and S2-04 (an organisation): real fields. On this computer (local mode) the account is made at once; elsewhere the server says e-mail is not connected. */
export function SignUp({ org }: { org: boolean }): ReactNode {
  const acts = useSocialActs();
  const { query } = useRoute();
  const { refresh } = useSession();
  const r = useRun();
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
    // until something is typed, the bars stay as the board draws them
    if (el.t === 'div' && hasCls(el, 'row') && kids(el).filter((k) => k.t === 'i').length === 4 && pw) {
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
        'Your name': { value: name, set: setName, auto: 'name', focus: true },
        Email: { value: email, set: setEmail, type: 'email', auto: 'email' },
        'Organisation name': { value: company, set: setCompany, auto: 'organization' },
        Password: { value: pw, set: setPw, type: 'password', auto: 'new-password', error: r.error, shake: r.fails },
      },
      act: { 'Sign in': { to: '/signin' }, 'Create account': { submit: true, disabled: r.busy || !terms }, ...acts },
    },
    extra,
  );
  return (
    <>
      <form
        id="signup"
        onSubmit={r.run(async () => {
          // the server makes the account straight away only on this computer (local mode); elsewhere it says e-mail is not connected
          await call(auth.signupLocal, {
            name,
            email,
            password: pw,
            accountType: kind === 'Individual' ? 'individual' : kind === 'Archives' ? 'archives' : 'enterprise',
            orgName: org ? company : undefined,
          });
          await refresh();
          navigate('/app/home', true);
        })}
      />
      <OpenBoard id={org ? 'S2-04' : 'S2-03'} patch={patch} />
    </>
  );
}

export function Forgot(): ReactNode {
  const nc = useNotConnected();
  const [email, setEmail] = useState('');
  const r = useRun();
  const go = r.run(async () => {
    await call(auth.forgot, { email });
    nc('e-mail, so no link can be sent from this computer')();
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
      'Send again in 0:28': { onClick: nc('e-mail') },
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
  return <OpenBoard id={id} patch={() => undefined} />;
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
    'Talk to us': { onClick: nc('the contact form, which needs e-mail') },
    Guide: { onClick: nc('the guide') },
    Privacy: { onClick: nc('the privacy notice') },
    Terms: { onClick: nc('the terms') },
    Contact: { onClick: nc('the contact form, which needs e-mail') },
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
