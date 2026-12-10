import { useId, type ReactNode } from 'react';
import { cx } from '../../../ui/cx.ts';
import styles from './switch.module.css';

/** A labelled on/off switch (a real button with role "switch"). A locked switch cannot be moved by anyone and says why in its hint. */
export function Switch({
  label,
  hint,
  on,
  onChange,
  disabled,
  locked,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange?: (on: boolean) => void;
  disabled?: boolean;
  locked?: boolean;
}): ReactNode {
  const id = useId();
  return (
    <div className={cx(styles.row, (disabled || locked) && styles.off)}>
      <span className={styles.text}>
        <span>{label}</span>
        {hint ? <small id={`${id}-h`}>{hint}</small> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        aria-describedby={hint ? `${id}-h` : undefined}
        disabled={disabled || locked}
        className={cx(styles.sw, on && styles.on)}
        onClick={() => onChange?.(!on)}
      >
        <span className={styles.knob} aria-hidden="true" />
      </button>
    </div>
  );
}
