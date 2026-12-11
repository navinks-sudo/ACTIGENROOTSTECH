import { useState, type ReactNode } from 'react';
import { person as personApi } from '../../../../shared/contract/person.ts';
import { call } from '../../api.ts';
import { Link, navigate } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { msg } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import type { PersonData } from './types.ts';
import s from './Person.module.css';

type Asked = null | 'sent' | 'already';

/** A person the Owner's rule hides from this kind of access (S4-24). Nothing about them is shown, and the page says why and how to ask. The server already took the name and dates out of what it sent. */
export function PrivatePerson({ data }: { data: PersonData }): ReactNode {
  const me = useMe();
  const { person, parents, partners, children } = data.detail;
  const [asked, setAsked] = useState<Asked>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const owner = me.baseRole === 'Admin';
  const seen = [
    ...parents.map((p) => ({ p, rel: 'Parent' })),
    ...partners.map((p) => ({ p, rel: 'Partner' })),
    ...children.map((p) => ({ p, rel: 'Child' })),
  ].filter((x) => !x.p.masked);
  const ask = async (): Promise<void> => {
    setBusy(true);
    setFailed(null);
    try {
      const r = await call(personApi.askShow, {}, { id: person.id });
      setAsked(r.already ? 'already' : 'sent');
    } catch (e) {
      setFailed(msg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={s.page}>
      <nav className={s.crumb} aria-label="Where you are">
        <Link to="/app/tree">Family tree</Link>
        <span aria-hidden="true">/</span>
        <span>Private</span>
      </nav>
      <section className={s.hero} aria-labelledby="page-title">
        <span className={s.lockBox} aria-hidden="true">
          <Icon name="lock" size={36} />
        </span>
        <div className={s.who}>
          <p className={s.kicker}>This person may be alive</p>
          <h1 id="page-title" tabIndex={-1} className={s.name}>
            Private
          </h1>
          <div className={s.facts}>
            <span className={s.muted}>Their name, dates, photos and places are hidden from you.</span>
          </div>
        </div>
        <div className={s.actions}>
          <Button variant="ghost" icon="tree" onClick={() => navigate('/app/tree')}>
            Back to the tree
          </Button>
        </div>
      </section>
      <div className={s.privateCols}>
        <section className={s.card} aria-labelledby="why-title">
          <h2 id="why-title">Why you cannot see this</h2>
          <p>
            People who may still be alive are kept private. The Owner of this family space decides who may see them. Your kind of access is
            not one of them.
          </p>
          {owner ? (
            <p>
              You are the Owner. You can change who sees living people on <Link to="/app/space/who-can-look">Who can look</Link>.
            </p>
          ) : asked ? (
            <p role="status">
              <b>{asked === 'sent' ? 'Asked.' : 'You asked already today.'}</b> The Owner has your note. Nothing is shown until they say so.
            </p>
          ) : (
            <div className={s.formGrid}>
              <p className={s.muted}>You can ask the Owner. They get a note saying who asked. Nothing is shown unless they choose to.</p>
              <div>
                <Button icon="send" state={busy ? 'loading' : 'idle'} onClick={() => void ask()}>
                  Ask the Owner to show this person
                </Button>
              </div>
              {failed ? (
                <p className={s.error} role="alert">
                  {failed}
                </p>
              ) : null}
            </div>
          )}
        </section>
        <section className={s.card} aria-labelledby="see-title">
          <h2 id="see-title">What you can see</h2>
          <ul className={s.lockList}>
            {seen.map(({ p, rel }) => (
              <li key={`${rel}-${p.id}`}>
                <Icon name="user" size={16} />
                <span>
                  {rel}: <Link to={`/app/people/${p.id}`}>{p.name}</Link>
                </span>
              </li>
            ))}
            <li>
              <Icon name="pin" size={16} />
              <span>Places are hidden.</span>
            </li>
            <li>
              <Icon name="image" size={16} />
              <span>Photos, papers and recordings are hidden.</span>
            </li>
          </ul>
          {seen.length === 0 ? <p className={s.muted}>The people linked to them are hidden too, or no one is linked yet.</p> : null}
        </section>
      </div>
    </div>
  );
}
