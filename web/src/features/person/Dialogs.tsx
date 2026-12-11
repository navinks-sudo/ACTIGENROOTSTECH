import { useState, type ReactNode } from 'react';
import { people, SEXES, type PersonOut, type Sex } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { msg } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import s from './Person.module.css';

const SEX_WORD: Record<Sex, string> = { female: 'Female', male: 'Male', unknown: 'Not recorded' };

/** Changing the name, dates, sex and notes. All the fields are sent together so none is lost. */
export function EditDialog({ person, onClose, onSaved }: { person: PersonOut; onClose: () => void; onSaved: () => void }): ReactNode {
  const [name, setName] = useState(person.name);
  const [born, setBorn] = useState(person.born);
  const [died, setDied] = useState(person.died);
  const [deceased, setDeceased] = useState(person.deceased);
  const [minor, setMinor] = useState(person.minor);
  const [notes, setNotes] = useState(person.notes);
  const [sex, setSex] = useState<Sex>(person.sex);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const save = async (): Promise<void> => {
    setFailed(null);
    setState('loading');
    try {
      await call(people.edit, { name: name.trim(), born: born.trim(), died: died.trim(), deceased, minor, notes, sex }, { id: person.id });
      onSaved();
      onClose();
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${person.name}`}
      note="Someone who may be alive stays private to the people the Owner has chosen."
      buttons={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button state={state} disabled={!name.trim()} onClick={() => void save()}>
            Save
          </Button>
        </>
      }
    >
      <form
        className={s.formGrid}
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void save();
        }}
      >
        <label className={s.field}>
          Name
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} required />
        </label>
        <div className={s.two}>
          <label className={s.field}>
            Born
            <input value={born} maxLength={40} onChange={(e) => setBorn(e.target.value)} placeholder="For example 1868 or about 1868" />
          </label>
          <label className={s.field}>
            Died
            <input value={died} maxLength={40} onChange={(e) => setDied(e.target.value)} />
          </label>
        </div>
        <label className={s.field}>
          Sex
          <select value={sex} onChange={(e) => setSex(SEXES.find((x) => x === e.target.value) ?? 'unknown')}>
            {SEXES.map((x) => (
              <option key={x} value={x}>
                {SEX_WORD[x]}
              </option>
            ))}
          </select>
        </label>
        <label className={s.tick}>
          <input type="checkbox" checked={deceased} onChange={(e) => setDeceased(e.target.checked)} />
          This person has died
        </label>
        <label className={s.tick}>
          <input type="checkbox" checked={minor} onChange={(e) => setMinor(e.target.checked)} />
          This person is under 18
        </label>
        <label className={s.field}>
          Notes
          <textarea value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {failed ? (
          <p className={s.error} role="alert">
            {failed}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

/** Making a link to this person: a family link or a public page. The link is shown once. The server never puts anyone who may be alive on a link. */
export function ShareDialog({ person, onClose }: { person: PersonOut; onClose: () => void }): ReactNode {
  const [kind, setKind] = useState<'family_link' | 'public_page'>('family_link');
  const [days, setDays] = useState(14);
  const [made, setMade] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const make = async (): Promise<void> => {
    setFailed(null);
    setState('loading');
    try {
      const r = await call(people.addShare, { kind, targetType: 'person', targetId: person.id, days });
      // The server gives the whole address; keep the part from /s/ on, under the address this browser is using.
      setMade(window.location.origin + r.link.slice(r.link.lastIndexOf('/s/')));
      setState('success');
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  const copy = (): void => {
    if (made)
      void navigator.clipboard.writeText(made).then(
        () => setCopied(true),
        () => setFailed('This browser would not copy. Select the link and copy it by hand.'),
      );
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Share ${person.name}`}
      note="Stop a link at any time on the Sharing page."
      buttons={
        <>
          <Button variant="ghost" onClick={onClose}>
            {made ? 'Done' : 'Cancel'}
          </Button>
          {made ? null : (
            <Button state={state} icon="link" onClick={() => void make()}>
              Make the link
            </Button>
          )}
        </>
      }
    >
      <div className={s.formGrid}>
        <label className={s.field}>
          Kind of link
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value === 'public_page' ? 'public_page' : 'family_link')}
            disabled={made !== null}
          >
            <option value="family_link">Family link: only people who have the link</option>
            <option value="public_page">Public page: anyone can read it</option>
          </select>
        </label>
        <label className={s.field}>
          For how long
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={made !== null}>
            {[1, 7, 14, 30, 90].map((d) => (
              <option key={d} value={d}>
                {d === 1 ? '1 day' : `${d} days`}
              </option>
            ))}
          </select>
        </label>
        {made ? (
          <div className={s.linkBox} role="status">
            <span>{made}</span>
            <Button size="sm" variant="ghost" icon={copied ? 'check' : 'link'} onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        ) : null}
        {made ? <p className={s.muted}>This is the only time the link is shown. Copy it now.</p> : null}
        {failed ? (
          <p className={s.error} role="alert">
            {failed}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Asking before something is taken away for good. */
export function ConfirmDialog({
  title,
  words,
  yes,
  onClose,
  onYes,
}: {
  title: string;
  words: string;
  yes: string;
  onClose: () => void;
  onYes: () => Promise<void>;
}): ReactNode {
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const go = async (): Promise<void> => {
    setState('loading');
    try {
      await onYes();
      onClose();
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      buttons={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button variant="danger" state={state} onClick={() => void go()}>
            {yes}
          </Button>
        </>
      }
    >
      <p>{words}</p>
      {failed ? (
        <p className={s.error} role="alert">
          {failed}
        </p>
      ) : null}
    </Dialog>
  );
}
