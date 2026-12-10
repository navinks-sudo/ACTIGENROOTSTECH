import { useId, type ReactNode } from 'react';
import { cssVars } from './cssVars.ts';
import styles from './Slider.module.css';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** How the value is written next to the label. */
  format?: (value: number) => string;
  disabled?: boolean;
  /** A small tick on the track, for the value that was chosen automatically. */
  mark?: number;
  /** A word beside the value, for example Auto or Manual. */
  badge?: ReactNode;
}

/** A labelled slider on the real range input, so the arrow keys, Home, End and touch work as the browser gives them. */
export function Slider({ label, value, min, max, step = 1, onChange, format, disabled, mark, badge }: SliderProps): ReactNode {
  const id = useId();
  const at = (v: number): number => (max === min ? 0 : ((v - min) / (max - min)) * 100);
  return (
    <div className={styles.slider}>
      <div className={styles.top}>
        <label htmlFor={id}>{label}</label>
        {badge}
        <output htmlFor={id}>{format ? format(value) : String(value)}</output>
      </div>
      <div className={styles.track} style={cssVars({ '--at': `${at(value)}%`, '--mark': `${mark === undefined ? -10 : at(mark)}%` })}>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.currentTarget.value))}
        />
        {mark === undefined ? null : <span className={styles.mark} aria-hidden="true" />}
      </div>
    </div>
  );
}
