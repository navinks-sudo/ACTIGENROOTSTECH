import type { ReactNode } from 'react';
import { person as personApi } from '../../../../shared/contract/person.ts';
import { call } from '../../api.ts';
import { StateView, useData } from '../../ui.tsx';
import s from './Person.module.css';

const when = (iso: string): string => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** The changes made to this person, newest first, in plain words. The Owner sees everyone's; anyone else sees only their own. */
export function HistoryList({ id, limit }: { id: string; limit?: number }): ReactNode {
  const q = useData(() => call(personApi.history, {}, { id }), id);
  return (
    <StateView
      q={q}
      rows={2}
      empty={(d) => d.rows.length === 0}
      emptyText="Nothing has been changed on this person yet."
      denied={() => (
        <p className={s.muted}>
          The change history is for the Owner and for people who may make changes. Ask the Owner if you need to see it.
        </p>
      )}
    >
      {(d) => (
        <>
          <ul className={s.history} aria-label="Changes, newest first">
            {d.rows.slice(0, limit ?? d.rows.length).map((r) => (
              <li key={`${r.at}-${r.what}`}>
                <span>
                  <b>{r.mine ? 'You' : r.who}</b> {r.what}
                </span>
                <span className={s.when}>{when(r.at)}</span>
              </li>
            ))}
          </ul>
          {d.limitedToYou ? <p className={s.muted}>You see your own changes. The Owner sees everyone&apos;s.</p> : null}
        </>
      )}
    </StateView>
  );
}

export function HistoryTab({ id }: { id: string }): ReactNode {
  return (
    <section className={s.card} aria-labelledby="history-title">
      <h2 id="history-title">Change history</h2>
      <HistoryList id={id} />
    </section>
  );
}
