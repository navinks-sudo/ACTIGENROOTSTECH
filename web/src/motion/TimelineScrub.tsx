import { useState, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { staggerDelay } from './tokens.ts';
import { useInView } from './hooks.ts';
import styles from './TimelineScrub.module.css';

export interface TimelineEvent {
  id: string;
  label: string;
  year: number;
}
export interface TimelineScrubProps {
  events: readonly TimelineEvent[];
  label: string;
  onSelect?: (id: string) => void;
}

/** A timeline you scrub with the pointer: the nearest event lights up under it. Every event is also a button you can reach with Tab. */
export function TimelineScrub({ events, label, onSelect }: TimelineScrubProps): ReactNode {
  const [ref, seen] = useInView<HTMLOListElement>();
  const [near, setNear] = useState<string | null>(null);
  const years = events.map((e) => e.year);
  const lo = Math.min(...years);
  const span = Math.max(...years) - lo || 1;
  const pct = (y: number): number => 4 + ((y - lo) / span) * 92;
  const move = (e: PointerEvent<HTMLOListElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const best = events.reduce<TimelineEvent | null>(
      (b, ev) => (b === null || Math.abs(pct(ev.year) - x) < Math.abs(pct(b.year) - x) ? ev : b),
      null,
    );
    setNear(best?.id ?? null);
  };
  if (events.length === 0) return <p className={styles.empty}>Nothing on the timeline yet.</p>;
  return (
    <ol
      ref={ref}
      className={cx(styles.line, seen && styles.in)}
      aria-label={label}
      onPointerMove={move}
      onPointerLeave={() => setNear(null)}
    >
      {events.map((ev, i) => (
        <li
          key={ev.id}
          className={styles.item}
          data-near={near === ev.id}
          data-up={i % 2 === 0}
          style={cssVars({ '--x': `${pct(ev.year)}%`, '--delay': `${staggerDelay(i)}ms` })}
        >
          <button type="button" className={styles.dot} aria-label={`${ev.year}: ${ev.label}`} onClick={() => onSelect?.(ev.id)} />
          <span className={styles.cap} aria-hidden="true">
            <b>{ev.year}</b> {ev.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
