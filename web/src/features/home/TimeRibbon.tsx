import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { HomeEvent } from '../../../../shared/contract/home.ts';
import { Link } from '../../router.tsx';
import { longDay } from '../../time.ts';
import { useNow } from '../../useNow.ts';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { When } from '../../ui/When.tsx';
import { groupByDay, ribbonDays } from './logic.ts';
import enter from '../../motion/enter.module.css';
import styles from './TimeRibbon.module.css';

type Kind = HomeEvent['kind'];
const KINDS: { kind: Kind; word: string; icon: IconName }[] = [
  { kind: 'added', word: 'Added', icon: 'upload' },
  { kind: 'checked', word: 'Checked', icon: 'check' },
  { kind: 'person', word: 'People', icon: 'user' },
  { kind: 'finished', word: 'Finished', icon: 'sparkle' },
];
const iconOf = (k: Kind): IconName => KINDS.find((x) => x.kind === k)?.icon ?? 'clock';
const DAYS = 14;
const FIRST_ROWS = 8;

export interface OnThisDay {
  date: string;
  items: readonly { kind: 'born' | 'died' | 'file'; year: number | null; title: string; to: string }[];
}

function Row({ e }: { e: HomeEvent }): ReactNode {
  return (
    <li>
      <Link to={e.to} className={styles.row} data-kind={e.kind}>
        <span className={styles.rowIcon}>
          <Icon name={iconOf(e.kind)} size={15} />
        </span>
        <span className={styles.rowText}>{e.text}</span>
        <When at={e.at} className={styles.rowWhen} align="end" />
      </Link>
    </li>
  );
}

/**
 * The person's last two weeks as a ribbon of days: each day is a small stack, one colour for each kind of thing that happened.
 * Choosing a day (click, or the arrow keys to move along) lists what happened on it; with no day chosen the newest things show,
 * under Today, This week and Earlier. Every time is live and shows the exact moment on hover or focus.
 */
export function TimeRibbon({ events, onThisDay }: { events: readonly HomeEvent[]; onThisDay: OnThisDay | null }): ReactNode {
  const now = useNow();
  const days = ribbonDays(events, now, DAYS);
  const [day, setDay] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const top = Math.max(1, ...days.map((d) => d.events.length));
  const chosen = day === null ? null : (days.find((d) => d.start === day) ?? null);
  const inRibbon = days.reduce((n, d) => n + d.events.length, 0);
  // a key to the colours helps only when more than one colour is on the ribbon
  const kindsShown = KINDS.filter((k) => days.some((d) => d.events.some((e) => e.kind === k.kind)));

  const keys = (e: KeyboardEvent<HTMLButtonElement>, i: number): void => {
    const to = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? DAYS - 1 : null;
    if (to === null || to < 0 || to >= DAYS) return;
    e.preventDefault();
    buttons.current[to]?.focus();
    setDay(days[to]?.start ?? null);
  };

  return (
    <section className={cx(enter.in, styles.wrap)} style={cssVars({ '--i': 7 })} aria-labelledby="ribbon-title">
      <div className={styles.main}>
        <header className={styles.head}>
          <h2 id="ribbon-title" className={styles.h2}>
            Your last two weeks
          </h2>
          {kindsShown.length > 1 ? (
            <ul className={styles.legend} aria-label="What the colours mean">
              {kindsShown.map((k) => (
                <li key={k.kind} data-kind={k.kind}>
                  <i aria-hidden="true" />
                  {k.word}
                </li>
              ))}
            </ul>
          ) : null}
        </header>
        <div
          className={styles.days}
          role="group"
          aria-label={`The last ${DAYS} days. ${inRibbon} things happened. Choose a day to see them.`}
        >
          {days.map((d, i) => {
            const isToday = i === DAYS - 1;
            const count = d.events.length;
            const label = `${isToday ? 'Today' : new Date(d.start).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2)}${new Date(d.start).getDate()}, ${longDay(d.start)}: ${count === 0 ? 'nothing' : `${count} ${count === 1 ? 'thing' : 'things'}`}`; // starts with the bar's own text (its two spans read as one word), for voice control
            return (
              <button
                key={d.start}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                className={cx(styles.day, isToday && styles.today)}
                aria-pressed={day === d.start}
                aria-label={label}
                title={label}
                tabIndex={day === null ? (isToday ? 0 : -1) : day === d.start ? 0 : -1}
                onClick={() => setDay(day === d.start ? null : d.start)}
                onKeyDown={(e) => keys(e, i)}
                style={cssVars({ '--k': i })}
              >
                <span className={styles.stack} aria-hidden="true">
                  {KINDS.map((k) => {
                    const n = d.events.filter((x) => x.kind === k.kind).length;
                    return n ? <i key={k.kind} data-kind={k.kind} style={cssVars({ '--h': n / top })} /> : null;
                  })}
                </span>
                <span className={styles.dayName} aria-hidden="true">
                  {isToday ? 'Today' : new Date(d.start).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2)}
                </span>
                <span className={styles.dayNum} aria-hidden="true">
                  {new Date(d.start).getDate()}
                </span>
              </button>
            );
          })}
        </div>

        <div className={styles.list} aria-live="polite">
          {chosen ? (
            <>
              <div className={styles.listHead}>
                <h3 className={styles.h3}>{longDay(chosen.start)}</h3>
                <button type="button" className={styles.clear} onClick={() => setDay(null)}>
                  Show the newest
                </button>
              </div>
              {chosen.events.length ? (
                <ul className={styles.rows}>
                  {chosen.events.map((e) => (
                    <Row key={e.id} e={e} />
                  ))}
                </ul>
              ) : (
                <p className={styles.none}>Nothing happened on this day.</p>
              )}
            </>
          ) : events.length === 0 ? (
            <p className={styles.none}>
              Nothing has happened here yet. What you add, check or finish shows up here, with the time it happened.
            </p>
          ) : (
            groupByDay(events.slice(0, FIRST_ROWS), now).map((g) => (
              <div key={g.group} className={styles.group}>
                <h3 className={styles.h3}>{g.group}</h3>
                <ul className={styles.rows}>
                  {g.events.map((e) => (
                    <Row key={e.id} e={e} />
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>

      {onThisDay ? (
        <aside className={styles.otd} aria-labelledby="otd-title">
          <h2 id="otd-title" className={styles.h2}>
            On this day
          </h2>
          <p className={styles.otdDate}>{onThisDay.date}, in earlier years</p>
          {onThisDay.items.length ? (
            <ol className={styles.otdList}>
              {onThisDay.items.slice(0, 5).map((x) => (
                <li key={`${x.to}-${x.kind}`}>
                  <span className={styles.otdYear}>{x.year ?? ''}</span>
                  <Link to={x.to}>{x.title}</Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.none}>Nothing in your records happened on this date in an earlier year.</p>
          )}
          <p className={styles.otdNote}>From dated records only. People who may be alive are left out.</p>
        </aside>
      ) : null}
    </section>
  );
}
