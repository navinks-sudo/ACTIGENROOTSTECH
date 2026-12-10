import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { useInView } from './hooks.ts';
import styles from './EqWave.module.css';

export interface EqWaveProps {
  /** Loudness per slice, 0 to 1. Real peaks only: with none, nothing is drawn. */
  peaks: readonly number[];
  label: string;
  /** How much of the tape is drawn in the strong colour (the part already heard), 0 to 1. */
  heard?: number;
  /** Tallest bar, in pixels. */
  height?: number;
}

/** A small sound wave. The bars rise into place; while the card or button around it (marked data-icon-scope) is hovered or focused they bounce like an equaliser. */
export function EqWave({ peaks, label, heard = 0.64, height = 30 }: EqWaveProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  if (peaks.length === 0) return null;
  return (
    <div ref={ref} className={cx(styles.wave, seen && styles.in)} role="img" aria-label={label} style={cssVars({ '--box': `${height}px` })}>
      {peaks.map((p, i) => (
        <i
          key={i}
          className={cx(styles.bar, i / peaks.length >= heard && styles.rest)}
          style={cssVars({ '--v': Math.max(0.12, Math.min(1, p)), '--k': i })}
        />
      ))}
    </div>
  );
}
