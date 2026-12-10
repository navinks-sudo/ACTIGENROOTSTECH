import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { useInView } from './hooks.ts';
import type { Tone } from './chartParts.tsx';
import styles from './Meter.module.css';

export interface MeterProps {
  /** 0 to 100. */
  value: number;
  /** What is measured. Read out by screen readers, together with the number. */
  label: string;
  tone?: Tone;
  /** Wait this many ms before the bar grows, so the bars of a table fill one after another. */
  delay?: number;
}

/** A small bar with its percentage beside it, for a table cell. The bar grows in from the left when it comes into view. */
export function Meter({ value, label, tone = 'teal', delay = 0 }: MeterProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div ref={ref} className={cx(styles.meter, seen && styles.in)} data-tone={tone}>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-valuetext={`${v}%`}
      >
        <i className={styles.fill} style={cssVars({ '--p': v / 100, '--delay': `${delay}ms` })} />
      </div>
      <span className={styles.num} aria-hidden="true">
        {v}%
      </span>
    </div>
  );
}
