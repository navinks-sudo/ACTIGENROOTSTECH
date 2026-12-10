import { useId, type ReactNode } from 'react';
import styles from './Toggle.module.css';

export interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** One plain sentence about what it does. */
  hint?: string;
  disabled?: boolean;
}

/** An on/off switch: the knob slides, and a screen reader hears a switch with its state. Pressing the label works too. */
export function Toggle({ checked, onChange, label, hint, disabled = false }: ToggleProps): ReactNode {
  const id = useId();
  return (
    <div className={styles.row}>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {hint ? (
          <span id={`${id}-h`} className={styles.hint}>
            {hint}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        {...(hint ? { 'aria-describedby': `${id}-h` } : {})}
        disabled={disabled}
        className={styles.sw}
        onClick={() => onChange(!checked)}
      >
        <span className={styles.knob} />
      </button>
    </div>
  );
}
