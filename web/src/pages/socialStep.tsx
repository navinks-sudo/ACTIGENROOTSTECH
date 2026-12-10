// What happens after a social sign-in brings someone back to ACTIGEN, built from the canvas boards:
//  - "One more step" for a brand-new person (the board's own "What will you use ACTIGEN for?" cards and the terms tick, S2-03),
//  - "Confirm it is you" for someone whose e-mail already has an account (the board's sign-in form, S2-01),
//  - the first-run guide that follows (S3-02), and the sign-in methods card in Settings (S4-14).
import { useEffect, useState, type ReactNode } from 'react';
import type { Out } from '../../../shared/api.ts';
import { PROVIDER_LABEL, Provider, social } from '../../../shared/contract/social.ts';
import type { AccountType } from '../../../shared/schema.ts';
import { BrandMark } from '../brandMarks.tsx';
import { call } from '../api.ts';
import { hasCls, kids, Node, textOf, Tree, type El, type Patch } from '../canvasView.tsx';
import { Icon } from '../Icon.tsx';
import { livePatch, type Extra } from '../live.tsx';
import { navigate, useRoute } from '../router.tsx';
import { useMe, useSession } from '../session.tsx';
import { Skeleton, msg, useData, useToast } from '../ui.tsx';
import { BoardPage } from './board.tsx';
import { OpenBoard, OpenPage, Problem, Split, deep, styleOf, useRun } from './authBoards.tsx';
import { socialNotice } from './socialNotice.ts';
import { IndividualFirstRun } from '../features/firstrun/IndividualFirstRun.tsx';

type Waiting = Out<typeof social.pending>;
const KINDS: { title: string; type: AccountType }[] = [
  { title: 'Individual', type: 'individual' },
  { title: 'Enterprise', type: 'enterprise' },
  { title: 'Archives', type: 'archives' },
];
const ORG_FIELD: El = {
  t: 'div',
  a: { class: 'fld' },
  c: [
    { t: 'label', c: ['Organisation name'] },
    {
      t: 'div',
      a: { class: 'inp' },
      c: [
        { t: 'span', c: [''] },
        { t: 'span', a: { class: 'sp' } },
      ],
    },
  ],
};

/** /signin/social: where a social sign-in lands when it needs one more thing from the person. */
export function SocialStep(): ReactNode {
  const q = useData(() => call(social.pending), 'social-pending');
  if (q.status === 'error' || (q.status === 'ready' && !q.data))
    return (
      <Split>
        <div className="col" style={{ gap: 18, width: 'min(400px, 100%)' }}>
          <h1 className="d2">That sign-in has run out</h1>
          <Problem text={q.error?.message ?? 'Please start again.'} />
          <button type="button" className="btn p lg blk" onClick={() => navigate('/signin')}>
            Back to sign in
          </button>
        </div>
      </Split>
    );
  if (!q.data)
    return (
      <Split>
        <Skeleton rows={4} />
      </Split>
    );
  return q.data.kind === 'new' ? <OneMoreStep who={q.data} /> : <ConfirmIt who={q.data} />;
}

function Cancel({ label }: { label: string }): ReactNode {
  return (
    <button
      type="button"
      className="btn blk"
      onClick={() => {
        void call(social.cancel).finally(() => navigate('/signin'));
      }}
    >
      {label}
    </button>
  );
}

function OneMoreStep({ who }: { who: Waiting }): ReactNode {
  const { refresh } = useSession();
  const [kind, setKind] = useState<AccountType>('individual');
  const [org, setOrg] = useState('');
  const [terms, setTerms] = useState(false);
  const r = useRun();
  const label = PROVIDER_LABEL[who.provider];
  const ready = terms && (kind === 'individual' || org.trim() !== '');
  const go = r.run(async () => {
    await call(social.create, { accountType: kind, ...(kind === 'individual' ? {} : { orgName: org.trim() }), agree: true });
    navigate('/welcome', true); // the first-run guide; it stays in the address through a second step, if one is asked for
    await refresh();
  });
  const extra: Extra = (el, _path, patch) => {
    if (el.t === 'div' && hasCls(el, 'col') && kids(el)[0]?.t === 'h1')
      return (
        <div className="col" style={{ gap: 6 }}>
          <h1 className="d2">One more step</h1>
          <p className="mut">
            You signed in with {label} as <b>{who.email}</b>. Say what you will use ACTIGEN for.
          </p>
        </div>
      );
    if (el.t === 'div' && hasCls(el, 'acct')) {
      const title = textOf(deep(el, (e) => hasCls(e, 'h5'))).trim();
      const mine = KINDS.find((k) => k.title === title);
      const on = mine?.type === kind;
      const inner: Patch = (k) => {
        if (k.t === 'span' && hasCls(k, 'rad')) return <span className={`rad${on ? ' on' : ''}`} style={styleOf(k)} />;
        if (k.t === 'span' && hasCls(k, 'badge')) return <span className={`badge${on ? ' ai' : ''}`}>{textOf(k)}</span>;
        return undefined;
      };
      const choose = (): void => mine && setKind(mine.type);
      return (
        <div
          className={`acct${on ? ' on' : ''}`}
          role="radio"
          aria-checked={on}
          tabIndex={0}
          onClick={choose}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose();
            }
          }}
        >
          <Tree nodes={el.c ?? []} patch={inner} />
        </div>
      );
    }
    // the name and e-mail come from the provider; an organisation is named here
    if (el.t === 'div' && hasCls(el, 'g2')) return kind === 'individual' ? null : <Node el={ORG_FIELD} patch={patch} />;
    // no password for an account that signs in with a provider
    if (el.t === 'div' && hasCls(el, 'col') && hasCls(kids(el)[0], 'fld') && textOf(kids(el)[0]).startsWith('Password')) return null;
    if (el.t === 'div' && hasCls(el, 'row') && hasCls(kids(el)[0], 'chk')) {
      if (!textOf(el).includes('Terms')) return null; // the news tick is not asked here
      return (
        <div className={el.a?.class} style={styleOf(el)}>
          <span
            className={`chk${terms ? ' on' : ''}`}
            role="checkbox"
            aria-checked={terms}
            aria-label="I agree to the Terms and have read the Privacy notice"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
            onClick={() => setTerms((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setTerms((v) => !v);
              }
            }}
          >
            {terms ? <Icon name="check" size={12} sw={3} /> : null}
          </span>
          <Tree nodes={(el.c ?? []).slice(1)} patch={patch} />
        </div>
      );
    }
    if (el.t === 'a' && textOf(el).trim() === 'Create account')
      return (
        <>
          <Problem text={r.error} />
          <button type="submit" form="onemore" className={el.a?.class} disabled={r.busy || !ready}>
            Continue
          </button>
        </>
      );
    if (hasCls(el, 'sso-sep')) return null;
    if (el.t === 'div' && !hasCls(el, 'col') && kids(el).some((k) => hasCls(k, 'sso')))
      return <Cancel label="Use a different way to sign in" />;
    return undefined;
  };
  const patch = livePatch(
    { form: 'onemore', fields: { 'Organisation name': { value: org, set: setOrg, auto: 'organization', focus: true } } },
    extra,
  );
  return (
    <>
      <form id="onemore" onSubmit={go} />
      <OpenBoard id="S2-03" patch={patch} />
    </>
  );
}

function ConfirmIt({ who }: { who: Waiting }): ReactNode {
  const { refresh } = useSession();
  const [pw, setPw] = useState('');
  const r = useRun();
  const label = PROVIDER_LABEL[who.provider];
  const go = r.run(async () => {
    await call(social.link, { password: pw });
    navigate('/app/home', true);
    await refresh();
  });
  const extra: Extra = (el) => {
    if (el.t === 'div' && hasCls(el, 'col') && kids(el)[0]?.t === 'h1')
      return (
        <div className="col" style={{ gap: 6 }}>
          <h1 className="d2">Confirm it is you</h1>
          <p className="mut">
            <b>{who.email}</b> already has an ACTIGEN account. Enter its password once to add {label} as a way to sign in.
          </p>
        </div>
      );
    if (el.t === 'a' && textOf(el).trim() === 'Sign in')
      return (
        <button type="submit" form="confirm" className={el.a?.class} disabled={r.busy || pw === ''}>
          Add {label} and sign in
        </button>
      );
    // the other ways in are not offered while this one is being finished
    if (hasCls(el, 'sso-sep') || hasCls(el, 'sample') || (el.t === 'p' && hasCls(el, 'xs'))) return null;
    if (el.t === 'a' && /passkey|Single sign-on/.test(textOf(el))) return null;
    if (el.t === 'div' && !hasCls(el, 'col') && kids(el).some((k) => hasCls(k, 'sso'))) return <Cancel label="Cancel" />;
    return undefined;
  };
  const patch = livePatch(
    {
      form: 'confirm',
      fields: {
        Email: { value: who.email, set: () => undefined, type: 'email', readOnly: true },
        Password: { value: pw, set: setPw, type: 'password', auto: 'current-password', focus: true, error: r.error, shake: r.fails },
      },
      act: { 'Forgot your password?': { to: '/forgot' } },
    },
    extra,
  );
  return (
    <>
      <form id="confirm" onSubmit={go} />
      <OpenBoard id="S2-01" patch={patch} />
    </>
  );
}

const TYPE_LABEL: Record<AccountType, string> = { individual: 'Individual', enterprise: 'Enterprise', archives: 'Archives' };
/** /welcome when signed in: the first-run guide (S3-02) with a way on to Home. */
export function FirstRun(): ReactNode {
  const me = useMe();
  if (me.accountType === 'individual') return <IndividualFirstRun />;
  return (
    <>
      <OpenPage id="S3-02" />
      <div className="fr firstrun" role="region" aria-label="Your first steps">
        <span>
          {me.accountType ? `This guide is for an ${TYPE_LABEL[me.accountType]} account.` : 'This is the guide to your first steps.'}
        </span>
        <button type="button" className="btn p" onClick={() => navigate('/app/home')}>
          Continue to Home
        </button>
      </div>
    </>
  );
}

/** Which ways of signing in are linked to this account, inside the "Sign-in and security" card of Settings. */
export function Methods(): ReactNode {
  const q = useData(() => call(social.methods), 'social-methods');
  const toast = useToast();
  const d = q.data;
  if (!d) return null;
  const left = d.methods.length + (d.password ? 1 : 0);
  const unlink = (p: Provider): void => {
    call(social.unlink, { provider: p }).then(
      () => {
        toast(`${PROVIDER_LABEL[p]} is no longer linked.`);
        q.reload();
      },
      (e: unknown) => toast(msg(e)),
    );
  };
  const linked = new Set(d.methods.map((m) => m.provider));
  const more = Provider.options.filter((p) => d.available[p] && !linked.has(p));
  return (
    <div className="col" style={{ gap: 10, borderTop: '1px solid var(--line2)', paddingTop: 12, marginTop: 12 }}>
      <span className="h5">Sign-in methods</span>
      {d.password ? (
        <div className="row" style={{ gap: 10 }}>
          <Icon name="lock" size={18} className="mut" />
          <span className="b">Password</span>
          <span className="sub">Your e-mail and password</span>
        </div>
      ) : null}
      {d.methods.map((m) => (
        <div className="row" key={m.provider} style={{ gap: 10 }}>
          <BrandMark name={m.provider} />
          <span className="b">{PROVIDER_LABEL[m.provider]}</span>
          <span className="sub">{m.email}</span>
          <span className="sp" />
          <button type="button" className="btn sm" disabled={left <= 1} onClick={() => unlink(m.provider)}>
            Unlink
          </button>
        </div>
      ))}
      {left <= 1 ? <span className="sub">This is your only way to sign in, so it cannot be removed. Add another one first.</span> : null}
      {more.length ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {more.map((p) => (
            <a key={p} className="btn sm" href={`/api/auth/social/${p}/start?link=1`}>
              <BrandMark name={p} />
              Link {PROVIDER_LABEL[p]}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** /app/settings: the canvas board, with the real sign-in methods added to its "Sign-in and security" card. */
export function SettingsBoard(): ReactNode {
  const { query } = useRoute();
  const toast = useToast();
  useEffect(() => {
    const p = Provider.safeParse(query.get('p'));
    const bad = socialNotice(query);
    if (bad) toast(bad);
    else if (query.get('social') === 'linked' && p.success) toast(`${PROVIDER_LABEL[p.data]} is now linked to your account.`);
    // said once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const patch: Patch = (el) => {
    if (el.t === 'div' && hasCls(el, 'card') && textOf(el).includes('Sign-in and security'))
      return (
        <div className={el.a?.class} style={styleOf(el)}>
          <Tree nodes={el.c ?? []} patch={patch} />
          <Methods />
        </div>
      );
    return undefined;
  };
  return <BoardPage id="S4-14" patch={patch} />;
}
