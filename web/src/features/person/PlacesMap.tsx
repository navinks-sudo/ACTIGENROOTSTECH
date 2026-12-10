import { useState, type ReactNode } from 'react';
import { cssVars } from '../../ui/cssVars.ts';
import { Button } from '../../ui/Button.tsx';
import type { PlaceStop } from './model.ts';
import s from './Person.module.css';

const MAX = 5;
const span = (p: PlaceStop): string => (p.from === p.to ? String(p.from) : `${p.from} to ${p.to}`);

/**
 * The places of a life, drawn in the order of their dates: a pin for each place and a line between one place and the next.
 * It is not a map. The places are typed words with no position on the earth, and no outside map service is used, so the page says so.
 */
export function PlacesMap({ stops }: { stops: readonly PlaceStop[] }): ReactNode {
  const [run, setRun] = useState(0);
  if (stops.length === 0) return <p className={s.muted}>No places yet. Give an event a place and it appears here.</p>;
  const shown = stops.slice(0, MAX);
  const at = (i: number): number => (shown.length === 1 ? 50 : 16 + (i * 68) / (shown.length - 1));
  return (
    <div>
      <div key={run} className={s.route}>
        <svg className={s.routeSvg} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {shown.slice(1).map((_p, i) => {
            const a = at(i);
            const b = at(i + 1);
            return (
              <path
                key={i}
                className={s.arc}
                pathLength={1}
                d={`M${a} 52 Q${(a + b) / 2} -18 ${b} 52`}
                style={cssVars({ '--delay': `${i * 260}ms` })}
              />
            );
          })}
        </svg>
        <ol className={s.pins} aria-label="Places in the order of their dates">
          {shown.map((p, i) => (
            <li
              key={p.place}
              className={s.pin}
              style={cssVars({ '--x': `${at(i)}%`, '--delay': `${i * 260}ms`, '--dy': i % 2 ? '46px' : '14px' })}
            >
              <span className={s.pinText}>
                <b title={p.place}>{p.place}</b>
                <span>{span(p)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className={s.row}>
        {shown.length > 1 ? (
          <Button size="sm" variant="quiet" icon="refresh" onClick={() => setRun((n) => n + 1)}>
            Replay
          </Button>
        ) : null}
        <p className={s.muted}>
          Drawn in the order of the dates. This is not a map: the places have no position.
          {stops.length > MAX ? ` ${stops.length - MAX} more are in the list.` : ''}
        </p>
      </div>
    </div>
  );
}

/** The same places as a table, with every place (the drawing shows the first eight). */
export function PlacesTable({ stops }: { stops: readonly PlaceStop[] }): ReactNode {
  if (stops.length === 0) return null;
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <caption>Places and the years they were mentioned</caption>
        <thead>
          <tr>
            <th scope="col">Place</th>
            <th scope="col">Years</th>
            <th scope="col">Events</th>
          </tr>
        </thead>
        <tbody>
          {stops.map((p) => (
            <tr key={p.place}>
              <th scope="row">{p.place}</th>
              <td>{span(p)}</td>
              <td>{p.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
