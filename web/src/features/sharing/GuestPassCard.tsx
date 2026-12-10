import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { studio2 } from '../../../../shared/contract/studio2.ts';
import { call } from '../../api.ts';
import { dayText } from '../../format.ts';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import styles from './GuestPass.module.css';
import sharing from './Sharing.module.css';

const STATE = { open: 'Open', full: 'Full', ended: 'Ended', stopped: 'Stopped' } as const;
const TONE = { open: 'ok', full: 'amber', ended: 'neutral', stopped: 'neutral' } as const;

/** A pass for a visitor at an event or a library desk. The code is made here and shown once. The visitor gets a small space with a few credits and files that stops working after a day. */
export function GuestPassCard(): ReactNode {
  const q = useData(() => call(studio2.guestPasses), 'guest-passes');
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [guests, setGuests] = useState(5);
  const [days, setDays] = useState(1);
  const [busy, setBusy] = useState<'idle' | 'loading'>('idle');
  const [failed, setFailed] = useState('');
  const [made, setMade] = useState<{ code: string; link: string } | null>(null);
  const [copied, setCopied] = useState('');
  // A role that may not make passes is not shown a card it cannot use.
  if (q.status === 'error' && q.error?.status === 403) return null;
  const guest = q.data?.guest;
  const make = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setBusy('loading');
    setFailed('');
    try {
      const r = await call(studio2.addGuestPass, { label: label.trim(), guests, days });
      setMade({ code: r.code, link: `${window.location.origin}${r.path}` });
      setOpen(false);
      setLabel('');
      q.reload();
    } catch (err) {
      setFailed(msg(err));
    }
    setBusy('idle');
  };
  const stop = async (id: string): Promise<void> => {
    setFailed('');
    try {
      await call(studio2.stopGuestPass, undefined, { id });
      q.reload();
    } catch (err) {
      setFailed(msg(err));
    }
  };
  const copy = (what: string, text: string): void => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(what);
      window.setTimeout(() => setCopied(''), 1800);
    });
  };
  return (
    <section className={sharing.panel} aria-labelledby="guest-title">
      <h2 id="guest-title">Guest pass</h2>
      <p>
        For a visitor at an event or a library desk. They enter a code, add a few things, and their space stops working after{' '}
        {guest ? `${guest.hours} ${guest.hours === 1 ? 'hour' : 'hours'}` : 'a day'}.
      </p>
      {guest ? (
        <ul className={styles.facts}>
          <li>{guest.credits} credits for each guest</li>
          <li>Up to {guest.files} files for each guest</li>
        </ul>
      ) : null}
      {made ? (
        <div role="status" className={styles.form}>
          <b>Pass made. The code is shown only now.</b>
          <code className={styles.code}>{made.code}</code>
          <code className={styles.link}>{made.link}</code>
          <div className={sharing.row}>
            <Button size="sm" variant="ghost" icon="link" onClick={() => copy('code', made.code)}>
              {copied === 'code' ? 'Copied' : 'Copy the code'}
            </Button>
            <Button size="sm" variant="ghost" icon="link" onClick={() => copy('link', made.link)}>
              {copied === 'link' ? 'Copied' : 'Copy the link'}
            </Button>
            <Button size="sm" variant="quiet" onClick={() => setMade(null)}>
              Done
            </Button>
          </div>
          <p className={styles.mut}>Show the code or send the link. A picture to scan is not made yet.</p>
        </div>
      ) : null}
      {open ? (
        <form className={styles.form} onSubmit={(e) => void make(e)}>
          <label>
            What is it for
            <input value={label} maxLength={60} required onChange={(e) => setLabel(e.target.value)} placeholder="For example: Open day" />
          </label>
          <label>
            How many guests can come in
            <input
              type="number"
              min={1}
              max={50}
              value={guests}
              onChange={(e) => setGuests(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
            />
          </label>
          <label>
            How long the pass works
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 3, 7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'day' : 'days'}
                </option>
              ))}
            </select>
          </label>
          <div className={sharing.row}>
            <Button type="submit" state={busy} disabled={!label.trim()}>
              Make the pass
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className={sharing.row}>
          <Button size="sm" icon="plus" onClick={() => setOpen(true)}>
            Make a new pass
          </Button>
        </div>
      )}
      {failed ? (
        <p className={sharing.error} role="alert">
          {failed}
        </p>
      ) : null}
      {q.data && q.data.passes.length > 0 ? (
        <ul className={styles.list} aria-label="Guest passes">
          {q.data.passes.map((p) => (
            <li key={p.id}>
              <span className={styles.top}>
                <b>{p.label}</b>
                <Chip tone={TONE[p.state]}>{STATE[p.state]}</Chip>
              </span>
              <span className={styles.mut}>
                {p.joined} of {p.guests} {p.guests === 1 ? 'guest' : 'guests'} came in. {p.state === 'ended' ? 'Ended' : 'Ends'}{' '}
                {dayText(p.expires)}.
              </span>
              {p.state === 'open' || p.state === 'full' ? (
                <span>
                  <Button size="sm" variant="ghost" icon="x" onClick={() => void stop(p.id)}>
                    Stop this pass<VisuallyHidden> {p.label}</VisuallyHidden>
                  </Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : q.data ? (
        <p>No pass has been made yet.</p>
      ) : null}
    </section>
  );
}
