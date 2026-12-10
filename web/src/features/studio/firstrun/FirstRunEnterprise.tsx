import { useId, useState, type ReactNode, type SyntheticEvent } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { research } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Reveal } from '../../../motion/Reveal.tsx';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cx } from '../../../ui/cx.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { say } from '../research/common.tsx';
import styles from './FirstRunEnterprise.module.css';

const WHO = [
  { role: 'Operator', label: 'Operator', hint: 'Adds files, runs work, corrects records' },
  { role: 'Checker', label: 'Checker', hint: 'Checks work and accepts or rejects it' },
  { role: 'Viewer', label: 'Viewer', hint: 'Looks at what is shared with them' },
] as const;

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }): ReactNode {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}

function Step({
  n,
  title,
  hint,
  open,
  done,
  onOpen,
  children,
}: {
  n: number;
  title: string;
  hint: string;
  open: boolean;
  done: boolean;
  onOpen: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <li className={cx(styles.step, open && styles.open, done && styles.done)}>
      <button type="button" className={styles.head} aria-expanded={open} onClick={onOpen}>
        <span className={styles.num} aria-hidden="true">
          {done ? <Icon name="check" size={16} motion="draw" /> : n}
        </span>
        <span className={styles.titles}>
          <b>{title}</b>
          <span>{hint}</span>
        </span>
        {done ? <Chip tone="ok">Done</Chip> : null}
      </button>
      {open ? <div className={styles.body}>{children}</div> : null}
    </li>
  );
}

/** The Enterprise column of the first-run guide (S3-02): four short steps that really set the workspace up. Each can be skipped. */
export function FirstRunEnterprise(): ReactNode {
  const [open, setOpen] = useState(1);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const finish = (n: number): void => {
    setDone((d) => new Set(d).add(n));
    setOpen(n + 1);
  };
  const step = (n: number, title: string, hint: string, body: ReactNode): ReactNode => (
    <Step n={n} title={title} hint={hint} open={open === n} done={done.has(n)} onOpen={() => setOpen(open === n ? 0 : n)}>
      {body}
    </Step>
  );
  return (
    <main className={styles.page}>
      <p className={styles.eyebrow}>FIRST RUN</p>
      <h1 className={styles.h1}>Set up your workspace</h1>
      <p className={styles.sub}>Technical but guided. It ends in a project ready for files. You can skip any step and come back later.</p>
      <Reveal as="div">
        <ol className={styles.steps}>
          {step(1, 'Name the workspace', 'What your team will see at the top of every page.', <NameStep onDone={() => finish(1)} />)}
          {step(2, 'Create a project', 'A project holds the files you work on together.', <ProjectStep onDone={() => finish(2)} />)}
          {step(3, 'Invite people', 'Operators, Checkers and Viewers.', <InviteStep onDone={() => finish(3)} />)}
          {step(4, 'Single sign-on (optional)', 'Let people sign in with your organisation account.', <SsoStep onDone={() => finish(4)} />)}
        </ol>
      </Reveal>
      <div className={styles.foot}>
        <Button variant={done.size >= 2 ? 'primary' : 'ghost'} onClick={() => navigate('/studio/projects')}>
          {done.size >= 2 ? 'Open my projects' : 'Skip for now'}
        </Button>
        <span className={styles.note}>{done.size} of 4 steps done</span>
      </div>
    </main>
  );
}

function NameStep({ onDone }: { onDone: () => void }): ReactNode {
  const q = useResource(() => call(research.workspace, {}), 'first-workspace');
  const [name, setName] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  if (!q.data) return <p className={styles.note}>{q.error ? q.error.message : 'Loading.'}</p>;
  const w = q.data;
  const value = name ?? w.name;
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    try {
      await call(research.rename, { name: value.trim() });
      setState('success');
      window.setTimeout(onDone, 700);
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <Field label="Workspace name">
        {(id) => (
          <input id={id} required maxLength={120} value={value} disabled={!w.may.rename} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      {w.sample ? <p className={styles.note}>This is a sample workspace. Every name in it is made up.</p> : null}
      {!w.may.rename ? <p className={styles.note}>Only an Admin can rename the workspace. You can carry on to the next step.</p> : null}
      <NotConnected what="Your own logo" why="Uploading a logo is not built yet, so the workspace keeps the ACTIGEN mark." />
      <p className={styles.note}>The screens are in English only for now. More languages are not available yet.</p>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles.row}>
        {w.may.rename ? (
          <Button type="submit" state={state} disabled={!value.trim() || value.trim() === w.name}>
            Save the name
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onDone}>
          {w.may.rename ? 'Keep this name' : 'Next step'}
        </Button>
      </div>
    </form>
  );
}

function ProjectStep({ onDone }: { onDone: () => void }): ReactNode {
  const levels = useResource(() => call(features.list, {}), 'first-levels');
  const may = ((): boolean => {
    const l = levels.data?.features.find((f) => f.no === 1)?.level;
    return l === 'Full' || l === 'Limited';
  })();
  const [name, setName] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [made, setMade] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    try {
      const r = await call(library.addCollection, { name: name.trim() });
      setMade(r.collection.name);
      setState('success');
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  if (made)
    return (
      <div className={styles.form}>
        <p>
          <b>{made}</b> is ready. It is empty until you add files.
        </p>
        <div className={styles.row}>
          <Button onClick={() => navigate('/studio/intake')}>Add files</Button>
          <Button variant="ghost" onClick={onDone}>
            Next step
          </Button>
        </div>
        <p className={styles.note}>
          Workflows (what happens to a file, and who checks it) are set up on the Workflows page once the project exists.
        </p>
      </div>
    );
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <p className={styles.note}>
        Pick a name that says what the files are, for example "Deeds and plans 2026 (example)". Photos, documents and audio or video can all
        go in the same project.
      </p>
      <Field label="Project name">
        {(id) => (
          <input
            id={id}
            required
            maxLength={120}
            value={name}
            disabled={levels.status === 'ready' && !may}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      {levels.status === 'ready' && !may ? (
        <p className={styles.note}>Your role cannot create projects. An Admin or an Operator can.</p>
      ) : null}
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles.row}>
        <Button type="submit" state={state} disabled={!name.trim() || (levels.status === 'ready' && !may)}>
          Create project
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Skip this step
        </Button>
      </div>
    </form>
  );
}

function InviteStep({ onDone }: { onDone: () => void }): ReactNode {
  const me = useMe();
  const level = me.platform['members.invite'] ?? 'Hidden';
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof WHO)[number]['role']>('Operator');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [link, setLink] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    setLink(null);
    setWaiting(false);
    try {
      const r = await call(admin.invite, { email: email.trim(), role, mfaRequired: false, endsInDays: null });
      if (r.approval) setWaiting(true);
      else if (r.link) setLink(`${window.location.origin}${r.link}`);
      setEmail('');
      setState('success');
      window.setTimeout(() => setState('idle'), 1400);
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  if (level === 'Hidden')
    return (
      <div className={styles.form}>
        <p className={styles.note}>Your role cannot invite people. An Admin can do this step.</p>
        <Button onClick={onDone}>Next step</Button>
      </div>
    );
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <Field label="E-mail address">
        {(id) => <input id={id} type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <fieldset className={styles.who}>
        <legend>Role</legend>
        {WHO.map((w) => (
          <label key={w.role} className={cx(styles.opt, role === w.role && styles.on)}>
            <input type="radio" name="enterprise-role" value={w.role} checked={role === w.role} onChange={() => setRole(w.role)} />
            <b>{w.label}</b>
            <span>{w.hint}</span>
          </label>
        ))}
      </fieldset>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {link ? (
        <p className={styles.link}>
          Send this link to them yourself. ACTIGEN does not send e-mail from here:
          <input readOnly aria-label="Invitation link" value={link} onFocus={(e) => e.currentTarget.select()} />
        </p>
      ) : null}
      {waiting ? <p className={styles.note}>This invite is waiting for an Admin to approve it.</p> : null}
      <div className={styles.row}>
        <Button type="submit" state={state} disabled={!email.trim()}>
          Make invite link
        </Button>
        <Button variant="ghost" onClick={onDone}>
          I am done inviting
        </Button>
      </div>
    </form>
  );
}

function SsoStep({ onDone }: { onDone: () => void }): ReactNode {
  return (
    <div className={styles.form}>
      <NotConnected
        what="Single sign-on"
        why="Connecting your organisation's sign-in needs a link to your identity provider, and that is not available yet. People sign in with their e-mail and password, and an Admin can ask for a second step."
      />
      <div className={styles.row}>
        <Button onClick={onDone}>Carry on without it</Button>
      </div>
    </div>
  );
}
