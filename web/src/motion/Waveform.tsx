import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { ChartTip } from './chartParts.tsx';
import { useInView } from './hooks.ts';
import styles from './Waveform.module.css';

export interface WaveformProps {
  /** Loudness per slice, 0 to 1. */
  peaks: readonly number[];
  label: string;
  /** How far playback has got, 0 to 1. */
  progress?: number;
  durationSec?: number;
  /** Makes it a slider: click, drag or use arrow keys to move. */
  onSeek?: (fraction: number) => void;
}
const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** A sound wave that rises into place. Hover shows the time under the pointer; with onSeek it is also a slider. */
export function Waveform({ peaks, label, progress = 0, durationSec, onSeek }: WaveformProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const timeAt = (f: number): string => (durationSec === undefined ? `${Math.round(f * 100)}%` : clock(f * durationSec));
  const frac = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (!onSeek) return;
    const d = e.key === 'ArrowRight' ? 0.05 : e.key === 'ArrowLeft' ? -0.05 : 0;
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      return onSeek(e.key === 'Home' ? 0 : 1);
    }
    if (!d) return;
    e.preventDefault();
    onSeek(Math.max(0, Math.min(1, progress + d)));
  };
  const seekable = onSeek !== undefined;
  return (
    <div
      ref={ref}
      className={cx(styles.wave, seen && styles.in, seekable && styles.seek)}
      role={seekable ? 'slider' : 'img'}
      aria-label={label}
      {...(seekable
        ? {
            tabIndex: 0,
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round(progress * 100),
            'aria-valuetext': timeAt(progress),
          }
        : { 'aria-description': `${peaks.length} slices of sound` })}
      onPointerMove={(e) => setHover(frac(e))}
      onPointerLeave={() => setHover(null)}
      onPointerDown={(e) => onSeek?.(frac(e))}
      onKeyDown={key}
    >
      {peaks.length === 0 ? (
        <span className={styles.empty}>No sound yet</span>
      ) : (
        peaks.map((p, i) => (
          <span
            key={i}
            className={cx(styles.bar, i / peaks.length < progress && styles.done)}
            style={cssVars({ '--v': Math.max(0.04, Math.min(1, p)), '--delay': `${Math.min(i, 48) * 10}ms` })}
          />
        ))
      )}
      <ChartTip x={(hover ?? 0) * 100} y={0} show={hover !== null}>
        {hover === null ? '' : timeAt(hover)}
      </ChartTip>
    </div>
  );
}
