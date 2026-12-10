import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import type { Tone } from './chartParts.tsx';
import styles from './ProgressBar.module.css';

export interface ProgressBarProps {
  /** 0 to 100. Leave it out when the amount is not known: a bar slides to say "working". */
  value?: number;
  label: string;
  tone?: Tone;
  /** Shows the percentage beside the label. */
  showValue?: boolean;
}

export function ProgressBar({ value, label, tone = 'teal', showValue = false }: ProgressBarProps): ReactNode {
  const v = value === undefined ? undefined : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={styles.wrap} data-tone={tone}>
      <div className={styles.head}>
        <span>{label}</span>
        {showValue && v !== undefined ? <span className={styles.num}>{v}%</span> : null}
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        {...(v === undefined ? {} : { 'aria-valuenow': v })}
      >
        <div className={v === undefined ? styles.slide : styles.fill} style={cssVars({ '--p': (v ?? 40) / 100 })} />
      </div>
    </div>
  );
}
