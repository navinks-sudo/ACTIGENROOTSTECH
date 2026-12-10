import type { ReactNode } from 'react';
import { family } from '../../../../shared/contract/family.ts';
import { call } from '../../api.ts';
import { ErrorState, Skeleton, useData } from '../../ui.tsx';
import s from '../person/Person.module.css';
import f from './Family.module.css';

/** Family at a glance (109): how many people, how many generations, the years and the places, counted from the tree. People hidden as living are left out. */
export function Glance(): ReactNode {
  const q = useData(() => call(family.glance, {}), 'family-glance');
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const g = q.data;
  if (!g) return <Skeleton rows={3} />;
  const stat = (n: number | string, word: string): ReactNode => (
    <div className={f.stat}>
      <b>{n}</b>
      <span>{word}</span>
    </div>
  );
  return (
    <div className={f.stack}>
      <div className={f.stats}>
        {stat(g.people, g.people === 1 ? 'person' : 'people')}
        {stat(g.generations, g.generations === 1 ? 'generation' : 'generations')}
        {stat(g.places.length, g.places.length === 1 ? 'place' : 'places')}
        {stat(g.years ? `${g.years.from} to ${g.years.to}` : 'No dates', 'years covered')}
      </div>
      {g.hidden ? (
        <p className={s.muted}>
          {g.hidden} {g.hidden === 1 ? 'person who may be alive is' : 'people who may be alive are'} left out of these counts.
        </p>
      ) : null}
      <section className={s.card} aria-labelledby="glance-places">
        <h2 id="glance-places">Places, with their years</h2>
        {g.places.length === 0 ? (
          <p className={s.muted}>No places yet. Give an event a place and it is counted here.</p>
        ) : (
          <ul className={f.list}>
            {g.places.map((p) => (
              <li key={p.name} className={f.item}>
                <b>{p.name}</b>
                <span className={f.seen}>
                  {p.from === p.to ? p.from : `${p.from} to ${p.to}`}, {p.events} {p.events === 1 ? 'event' : 'events'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
