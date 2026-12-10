import { useId, useState, type ReactNode, type SyntheticEvent } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { archive, FIELD_LABELS } from '../../../../shared/contract/archive.ts';
import { library } from '../../../../shared/contract/library.ts';
import { navigate } from '../../router.tsx';
import { Reveal } from '../../motion/Reveal.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Toggle } from './components/Toggle.tsx';
import { call, msg, useData } from './data.ts';
import styles from './FirstRunArchives.module.css';

const WHO = [
  { role: 'Operator', label: 'Staff', hint: 'Add items, run work, correct records' },
  { role: 'Checker', label: 'Volunteer', hint: 'Check records and accept them' },
  { role: 'Viewer', label: 'Public viewer', hint: 'Look at shared items only' },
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

/** The Archives column of the first-run guide: four short steps that really set the archive up. Each can be skipped. */
export function FirstRunArchives(): ReactNode {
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
      <h1 className={styles.h1}>Set up your archive</h1>
      <p className={styles.sub}>Four short steps. You can skip any of them and come back later from Help.</p>
      <Reveal as="div">
        <ol className={styles.steps}>
          {step(1, 'Name the collection', 'Reference code, depositor, date range.', <NameStep onDone={() => finish(1)} />)}
          {step(2, 'Tags and access rules', 'Closure period, who may see what.', <RulesStep onDone={() => finish(2)} />)}
          {step(3, 'Catalogue fields', 'The fields every record starts with.', <FieldsStep onDone={() => finish(3)} />)}
          {step(4, 'Invite staff and volunteers', 'Operators, checkers, public viewers.', <InviteStep onDone={() => finish(4)} />)}
        </ol>
      </Reveal>
      <div className={styles.foot}>
        <Button variant={done.size === 4 ? 'primary' : 'ghost'} onClick={() => navigate('/app/home')}>
          {done.size === 4 ? 'Open my archive' : 'Skip for now'}
        </Button>
        <span className={styles.note}>{done.size} of 4 steps done</span>
      </div>
    </main>
  );
}

function NameStep({ onDone }: { onDone: () => void }): ReactNode {
  const [v, setV] = useState({ name: '', reference: '', depositor: '', from: '', to: '' });
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (e: SyntheticEvent<HTMLInputElement>) => setV({ ...v, [k]: e.currentTarget.value });
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem(null);
    try {
      const { collection } = await call(library.addCollection, { name: v.name.trim() });
      await call(
        archive.saveCollection,
        { reference: v.reference.trim(), depositor: v.depositor.trim(), from: v.from.trim(), to: v.to.trim() },
        { id: collection.id },
      );
      setState('success');
      window.setTimeout(onDone, 700);
    } catch (err) {
      setProblem(msg(err));
      setState('idle');
    }
  };
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <Field label="Collection name">{(id) => <input id={id} required maxLength={120} value={v.name} onChange={set('name')} />}</Field>
      <Field label="Reference code">
        {(id) => <input id={id} maxLength={60} value={v.reference} onChange={set('reference')} placeholder="For example WA/PH" />}
      </Field>
      <Field label="Depositor">{(id) => <input id={id} maxLength={200} value={v.depositor} onChange={set('depositor')} />}</Field>
      <div className={styles.two}>
        <Field label="From (year)">{(id) => <input id={id} maxLength={20} value={v.from} onChange={set('from')} />}</Field>
        <Field label="To (year)">{(id) => <input id={id} maxLength={20} value={v.to} onChange={set('to')} />}</Field>
      </div>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button type="submit" state={state} disabled={!v.name.trim()}>
        Create collection
      </Button>
    </form>
  );
}

function RulesStep({ onDone }: { onDone: () => void }): ReactNode {
  const q = useData(() => call(archive.rules, {}), 'first-rules');
  const [years, setYears] = useState<string | null>(null);
  const [pub, setPub] = useState<boolean | null>(null);
  const [room, setRoom] = useState<boolean | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const r = q.data;
  if (!r) return <p className={styles.note}>{q.error ? msg(q.error) : 'Loading the current rules.'}</p>;
  const y = years ?? String(r.closureYears);
  const n = Number(y);
  const ok = y.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 150;
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem(null);
    try {
      await call(archive.setRules, { closureYears: n, publicCatalogue: pub ?? r.publicCatalogue, readingRoom: room ?? r.readingRoom });
      setState('success');
      window.setTimeout(onDone, 700);
    } catch (e) {
      setProblem(msg(e));
      setState('idle');
    }
  };
  return (
    <div className={styles.form}>
      <Field label="Hide records under this many years old">
        {(id) => (
          <input
            id={id}
            type="number"
            min={0}
            max={150}
            inputMode="numeric"
            value={y}
            aria-invalid={!ok}
            onChange={(e) => setYears(e.target.value)}
          />
        )}
      </Field>
      <Toggle label="Public catalogue" hint="Off until you approve it." checked={pub ?? r.publicCatalogue} onChange={setPub} />
      <Toggle label="Reading-room view" hint="A read-only screen for visitors." checked={room ?? r.readingRoom} onChange={setRoom} />
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button state={state} disabled={!ok} onClick={() => void save()}>
        Save rules
      </Button>
    </div>
  );
}

function FieldsStep({ onDone }: { onDone: () => void }): ReactNode {
  return (
    <div className={styles.form}>
      <p className={styles.note}>Every record starts with these fields. You can fill them in by hand on the collection screen.</p>
      <div className={styles.chips}>
        {FIELD_LABELS.map(([key, label]) => (
          <Chip key={key} tone="neutral">
            {label}
          </Chip>
        ))}
      </div>
      <p className={styles.note}>Importing a list of records is not available yet.</p>
      <p className={styles.note}>
        Every batch is read by the Standard engine. An Admin can switch on Compare engines for a collection later, on the collection screen.
      </p>
      <Button onClick={onDone}>Use these fields</Button>
    </div>
  );
}

function InviteStep({ onDone }: { onDone: () => void }): ReactNode {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof WHO)[number]['role']>('Operator');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [link, setLink] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem(null);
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
      setProblem(msg(err));
      setState('idle');
    }
  };
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <Field label="E-mail address">
        {(id) => <input id={id} type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <fieldset className={styles.who}>
        <legend>Role</legend>
        {WHO.map((w) => (
          <label key={w.role} className={cx(styles.opt, role === w.role && styles.on)}>
            <input type="radio" name="role" value={w.role} checked={role === w.role} onChange={() => setRole(w.role)} />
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
