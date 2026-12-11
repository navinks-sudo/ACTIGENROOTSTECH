import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { SUCCESS_HOLD } from '../lib/motion.ts';
import { Icon, type IconMotion, type IconName } from './Icon.tsx';
import { VisuallyHidden } from './VisuallyHidden.tsx';
import { cx } from './cx.ts';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
/** idle: ready. loading: working (clicks are ignored, a screen reader hears "Working"). success: done (a check mark draws, a screen reader hears "Done").
 * error: it did not work (the button shakes gently, a screen reader hears "That did not work"; it can be pressed again). Say why in words next to it. */
export type ButtonState = 'idle' | 'loading' | 'success' | 'error';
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
  if (state === 'error')
    return (
      <VisuallyHidden>
        <span role="status">That did not work</span>
      </VisuallyHidden>
    );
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
const pressable = (state: ButtonState): boolean => state === 'idle' || state === 'error';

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
      onClick={pressable(state) ? onClick : undefined}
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
      onClick={pressable(state) ? onClick : undefined}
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

/** Runs async work behind a button: working while it runs, a check mark for a moment when it is done, a gentle shake when it failed. */
export function useAsyncState(): [ButtonState, (work: () => Promise<unknown>) => Promise<boolean>] {
  const [state, setState] = useState<ButtonState>('idle');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    window.clearTimeout(timer.current);
    setState('loading');
    let ok = true;
    try {
      await work();
    } catch {
      ok = false;
    }
    setState(ok ? 'success' : 'error');
    timer.current = window.setTimeout(() => setState('idle'), ok ? SUCCESS_HOLD : SUCCESS_HOLD / 2);
    return ok;
  }, []);
  return [state, run];
}

export interface AnimatedButtonProps extends Omit<ButtonProps, 'state' | 'onClick'> {
  /** The work. If it throws, the button shakes: show the reason in words next to it (set it inside onAction before throwing). */
  onAction: () => Promise<unknown>;
}
/** A Button that shows its own working, done and failed states for async work. */
export function AnimatedButton({ onAction, ...rest }: AnimatedButtonProps): ReactNode {
  const [state, run] = useAsyncState();
  return <Button {...rest} state={state} onClick={() => void run(onAction)} />;
}
