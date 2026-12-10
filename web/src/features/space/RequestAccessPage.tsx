import { useState, type ReactNode } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { features } from '../../../../shared/contract/features.ts';
import { ApiError, call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { label } from '../../messages.ts';
import { Link } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { StateView, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import styles from './Space.module.css';

const DAYS = [1, 3, 7, 14, 30];
/** "Just now" and "Yesterday" read better inside a sentence in lower case; a date keeps its capital. */
const soft = (when: string): string => (/^(Just|Yesterday)/.test(when) ? when.toLowerCase() : when);
const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** When something is not open to you (S10-15): who decides, what you would get, a box for why, and the answer once it comes. Never a dead end. `item` is the tool number. */
export function RequestAccessPage({ item }: { item: string }): ReactNode {
  const me = useMe();
  const no = Number(item);
  const q = useData(async () => {
    const [list, mine] = await Promise.all([call(features.list, {}), call(admin.requests, { scope: 'mine' })]);
    const feature = list.features.find((f) => f.no === no) ?? null;
    let approver = '';
    let canAsk = false;
    if (feature && feature.level === 'Hidden') {
      try {
        await call(features.detail, undefined, { n: no });
      } catch (e) {
        if (e instanceof ApiError && e.refusal) {
          approver = e.refusal.approver ?? '';
          canAsk = e.refusal.can_request === true;
        }
      }
    }
    const asked =
      mine.requests.filter((r) => r.feature === no && r.kind === 'access').sort((a, b) => b.created.localeCompare(a.created))[0] ?? null;
    return { feature, approver, canAsk, asked };
  }, `request-${item}`);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState(7);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');

  const act = async (work: () => Promise<unknown>): Promise<void> => {
    setFailed(null);
    setBusy('loading');
    try {
      await work();
      setBusy('idle');
      q.reload();
    } catch (e) {
      setFailed(msg(e));
      setBusy('idle');
    }
  };
  const around = me.nav.filter((n) => n.group === 'main' || n.group === 'yours').slice(0, 5);

  return (
    <div className={styles.main}>
      <PageHeader
        title="When something is not open to you"
        sub="Asking for access in plain words. Nothing is shared until the person who decides says yes."
      />
      <StateView q={q}>
        {(d) => {
          const f = d.feature;
          if (!Number.isInteger(no) || !f)
            return (
              <section className={styles.step}>
                <h2>We could not find that</h2>
                <p>That address does not lead to anything in ACTIGEN.</p>
                <Link to="/app/home" className="btn btn--primary">
                  Back to what I can open
                </Link>
              </section>
            );
          if (f.level !== 'Hidden')
            return (
              <section className={styles.step}>
                <h2>{f.name} is open to you</h2>
                <p>{f.levelDetail}</p>
                <Link to={f.route} className="btn btn--primary">
                  Open {f.name}
                </Link>
              </section>
            );
          // An Individual account calls its Admin the Owner.
          const by = me.accountType === 'individual' && d.approver === 'Admin' ? 'the Owner' : d.approver || 'the person who decides';
          const pending = d.asked?.status === 'pending';
          return (
            <div className={styles.steps}>
              <section className={styles.step} aria-labelledby="ra-title">
                <span className={styles.eyebrow}>{pending ? 'Step 2. Request sent' : 'Step 1. This is not open to you'}</span>
                {pending && d.asked ? (
                  <>
                    <h2 id="ra-title">
                      <Icon name="clock" size={20} /> Waiting for {by}
                    </h2>
                    <p>
                      You asked for {f.name} ({soft(agoText(d.asked.created))}). Open this page again to see the answer. Until then you can
                      keep using what you already have.
                    </p>
                    <div className={styles.row}>
                      <Button
                        variant="ghost"
                        icon="x"
                        state={busy}
                        onClick={() => void act(() => call(admin.cancelRequest, undefined, { id: d.asked?.id ?? '' }))}
                      >
                        Cancel my request
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 id="ra-title">
                      <Icon name="lock" size={20} /> You do not have access to {f.name}
                    </h2>
                    <p>
                      {sentence(by)} decides who can open this.{' '}
                      {d.canAsk ? 'You can ask. Nothing is shared until they say yes.' : 'This kind of record cannot be asked for.'}
                    </p>
                    {d.asked && d.asked.status !== 'cancelled' ? (
                      <p role="status">
                        Your last request was {d.asked.status}
                        {d.asked.decidedBy ? ` by ${d.asked.decidedBy}` : ''}. You can ask again.
                      </p>
                    ) : null}
                    {d.canAsk ? (
                      <form
                        className={styles.form}
                        style={{ gridTemplateColumns: '1fr' }}
                        aria-label="Ask for access"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void act(() => call(admin.ask, { feature: no, wants: 'View only', days, reason: reason.trim() }));
                        }}
                      >
                        <dl className={styles.facts}>
                          <dt>What you would get</dt>
                          <dd>View only: you can look, not change</dd>
                        </dl>
                        <label className={styles.field}>
                          For how long
                          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                            {DAYS.map((n) => (
                              <option key={n} value={n}>
                                {n} {n === 1 ? 'day' : 'days'}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className={styles.field}>
                          Why do you need it?
                          <textarea
                            rows={3}
                            value={reason}
                            maxLength={500}
                            placeholder="For example: I am helping to check the tapes."
                            onChange={(e) => setReason(e.target.value)}
                          />
                        </label>
                        <div className={styles.row}>
                          <Button type="submit" icon="send" state={busy} disabled={reason.trim().length < 3}>
                            Ask {by} for access
                          </Button>
                        </div>
                      </form>
                    ) : null}
                  </>
                )}
                {failed ? (
                  <p className={styles.error} role="alert">
                    {failed}
                  </p>
                ) : null}
                <Link to="/app/home">Back to what I can open</Link>
              </section>
              <section className={styles.step} aria-labelledby="meanwhile-title">
                <h2 id="meanwhile-title">Meanwhile you can open</h2>
                <ul className={styles.list}>
                  {around.map((n) => (
                    <li key={n.key}>
                      <Icon name="check" size={16} />
                      <Link to={n.to}>{label(n.key)}</Link>
                    </li>
                  ))}
                </ul>
              </section>
              <section className={styles.step} aria-labelledby="never-title">
                <h2 id="never-title">Rules that never show a dead end</h2>
                <p>A menu item that would be refused is not shown. A link that leads somewhere refused always offers a way to ask.</p>
                <p>
                  Your request shows on the Who can look page of the person who decides. If they say yes you can open it for the days they
                  allow. If they say no you can ask again later. There are no messages for answers yet, so open this page again to check.
                </p>
              </section>
            </div>
          );
        }}
      </StateView>
    </div>
  );
}
