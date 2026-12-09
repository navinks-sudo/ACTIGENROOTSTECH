import type { ReactNode } from 'react';
import { cx } from '../ui/cx.ts';
import { ProgressBar } from './ProgressBar.tsx';
import type { Tone } from './chartParts.tsx';
import { usePrefersReducedMotion } from './preference.tsx';
import styles from './Belt.module.css';

export interface BeltItem {
  id: string;
  label: string;
  detail?: string;
  /** 0 to 100, or left out when not known. */
  progress?: number;
  tone?: Tone;
}
export interface BeltProps {
  items: readonly BeltItem[];
  label: string;
  /** Shown when nothing is running. */
  empty?: string;
}

/** The conveyor of running batches: cards drift along and pause under the pointer. With reduced motion (or nothing to run) it is a still, wrapping list. */
export function Belt({ items, label, empty = 'Nothing is running right now.' }: BeltProps): ReactNode {
  const reduced = usePrefersReducedMotion();
  if (items.length === 0) return <p className={styles.empty}>{empty}</p>;
  const cards = (hidden: boolean): ReactNode =>
    items.map((it) => (
      <li key={it.id} className={styles.card} aria-hidden={hidden || undefined}>
        <ProgressBar label={it.label} {...(it.progress === undefined ? {} : { value: it.progress })} tone={it.tone ?? 'teal'} showValue />
        {it.detail ? <span className={styles.detail}>{it.detail}</span> : null}
      </li>
    ));
  return (
    <section className={cx(styles.belt, reduced && styles.still)} aria-label={label}>
      <ul className={styles.lane}>
        {cards(false)}
        {reduced ? null : cards(true)}
      </ul>
    </section>
  );
}
