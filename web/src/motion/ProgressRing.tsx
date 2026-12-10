import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import type { Tone } from './chartParts.tsx';
import styles from './ProgressRing.module.css';

export interface ProgressRingProps {
  /** 0 to 100. */
  value: number;
  label: string;
  tone?: Tone;
  size?: number;
  thickness?: number;
  /** Shown in the middle. Default: the percentage. */
  children?: ReactNode;
}

/** A ring that fills. The ring's stroke is the one thing here that is not transform or opacity; it is a small SVG shape. */
export function ProgressRing({ value, label, tone = 'teal', size = 56, thickness = 6, children }: ProgressRingProps): ReactNode {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - thickness) / 2;
  return (
    <div
      className={styles.ring}
      data-tone={tone}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      style={cssVars({ '--size': `${size}px`, '--off': 100 - v })}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle className={styles.back} cx={size / 2} cy={size / 2} r={r} strokeWidth={thickness} />
        <circle className={styles.front} cx={size / 2} cy={size / 2} r={r} strokeWidth={thickness} pathLength={100} />
      </svg>
      <span className={styles.mid}>{children ?? `${v}%`}</span>
    </div>
  );
}
