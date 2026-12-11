import type { ReactNode } from 'react';
import { clockText, dayFraction, dayPart, longDay, zoneWords } from '../../time.ts';
import { useNow } from '../../useNow.ts';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { When } from '../../ui/When.tsx';
import { greeting } from './logic.ts';
import enter from '../../motion/enter.module.css';
import styles from './Home.module.css';

/** The person's own day as a band from midnight to midnight: the part already lived is in colour, a marker sits at now. */
function DayBand({ now }: { now: number }): ReactNode {
  const pct = dayFraction(now) * 100;
  return (
    <div className={styles.band} style={cssVars({ '--at': `${pct}%` })} aria-hidden="true">
      <span className={styles.bandTrack} />
      <span className={styles.bandMark} />
      <span className={styles.bandTicks}>
        <span>midnight</span>
        <span>6 am</span>
        <span>noon</span>
        <span>6 pm</span>
        <span>midnight</span>
      </span>
    </div>
  );
}

/**
 * The heading of Home, with the person's "now" beside it: their local time and date, where the day has got to, and their time zone
 * in words. The greeting follows the same clock. `updated` is when the numbers below were last fetched.
 */
export function Greeting({ name, line, sample, updated }: { name: string; line: string; sample: boolean; updated: number }): ReactNode {
  const now = useNow();
  return (
    <header className={cx(enter.in, styles.hello)} style={cssVars({ '--i': 0 })}>
      <div className={styles.helloText}>
        <h1 id="page-title" tabIndex={-1} className={styles.h1}>
          <span className={styles.hi}>{greeting(new Date(now).getHours())}</span>
          <span className={styles.comma}>, </span>
          <span className={styles.name}>{name}</span>
        </h1>
        <p className={styles.line}>
          <span>{line}</span>
          {sample ? <span className={styles.tag}>Sample</span> : null}
        </p>
      </div>
      <section className={styles.now} data-part={dayPart(now)} aria-label="Your time now">
        <p className={styles.clock}>
          <span className={styles.clockTime}>{clockText(now)}</span>
          <span className={styles.clockDay}>{longDay(now)}</span>
        </p>
        <DayBand now={now} />
        <p className={styles.zone}>
          <span>{zoneWords(now)}</span>
          <span className={styles.fresh}>
            <When at={updated} prefix="Updated" focusable align="end" />
          </span>
        </p>
      </section>
    </header>
  );
}
