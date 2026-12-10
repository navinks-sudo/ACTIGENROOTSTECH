import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconMotion, type IconName } from './Icon.tsx';
import { VisuallyHidden } from './VisuallyHidden.tsx';
import { cx } from './cx.ts';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
/** idle: ready. loading: working (clicks are ignored, a screen reader hears "Working"). success: done (a check mark draws, a screen reader hears "Done"). */
export type ButtonState = 'idle' | 'loading' | 'success';
/** Shows a state without the pointer, for the kit page and for pictures. */
export type ForcedState = 'hover' | 'pressed' | 'focus';

interface Look {
  variant?: ButtonVariant;
  size?: ButtonSize;
  state?: ButtonState;
  force?: ForcedState;
}
type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className' | 'style'>;

export interface ButtonProps extends Look, Native {
  children: ReactNode;
  icon?: IconName;
  iconMotion?: IconMotion;
}

function Feedback({ state }: { state: ButtonState }): ReactNode {
  if (state === 'idle') return null;
  return (
    <>
      <span className={styles.overlay} aria-hidden="true">
        {state === 'loading' ? <span className={styles.spinner} /> : <Icon name="check" size={18} strokeWidth={2.25} motion="draw" />}
      </span>
      <VisuallyHidden>
        <span role="status">{state === 'loading' ? 'Working' : 'Done'}</span>
      </VisuallyHidden>
    </>
  );
}

function classes(look: Look, extra?: string): string {
  const { variant = 'primary', size = 'md', state = 'idle' } = look;
  return cx(styles.btn, styles[variant], styles[size], state !== 'idle' && styles[state], extra);
}

export function Button({
  variant,
  size,
  state = 'idle',
  force,
  icon,
  iconMotion = 'nudge',
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps): ReactNode {
  return (
    <button
      {...rest}
      type={type}
      className={classes({ variant, size, state })}
      data-icon-scope=""
      data-force={force}
      aria-busy={state === 'loading' || undefined}
      onClick={state === 'idle' ? onClick : undefined}
    >
      <span className={styles.label}>
        {icon ? <Icon name={icon} motion={iconMotion} /> : null}
        {children}
      </span>
      <Feedback state={state} />
    </button>
  );
}

export interface IconButtonProps extends Look, Native {
  icon: IconName;
  /** Required: an icon alone has no words, so this is its name for screen readers and its tooltip. */
  label: string;
  iconMotion?: IconMotion;
}
export function IconButton({
  variant = 'quiet',
  size,
  state = 'idle',
  force,
  icon,
  label,
  iconMotion = 'pop',
  onClick,
  type = 'button',
  ...rest
}: IconButtonProps): ReactNode {
  return (
    <button
      {...rest}
      type={type}
      className={classes({ variant, size, state }, styles.square)}
      data-icon-scope=""
      data-force={force}
      aria-label={label}
      title={label}
      aria-busy={state === 'loading' || undefined}
      onClick={state === 'idle' ? onClick : undefined}
    >
      <span className={styles.label}>
        <Icon name={icon} size={size === 'sm' ? 16 : 20} motion={iconMotion} />
      </span>
      <Feedback state={state} />
    </button>
  );
}

export interface ToggleButtonProps extends Omit<Look, 'state'>, Omit<Native, 'onClick'> {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
  icon?: IconName;
}
/** A button that stays on or off (aria-pressed). */
export function ToggleButton({
  pressed,
  onPressedChange,
  variant = 'ghost',
  size,
  force,
  icon,
  children,
  type = 'button',
  ...rest
}: ToggleButtonProps): ReactNode {
  return (
    <button
      {...rest}
      type={type}
      className={cx(classes({ variant, size }), pressed && styles.on)}
      data-icon-scope=""
      data-force={force}
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
    >
      <span className={styles.label}>
        {icon ? <Icon name={icon} motion="pop" /> : null}
        {children}
      </span>
    </button>
  );
}
