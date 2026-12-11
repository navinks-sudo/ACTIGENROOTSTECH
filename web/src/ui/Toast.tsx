import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { duration, exitMs } from '../lib/motion.ts';
import { Countdown, addToast, leaveToast, makeToast, removeToast, type ToastItem, type ToastOptions } from '../lib/toasts.ts';
import { Icon } from './Icon.tsx';
import { cx } from './cx.ts';
import styles from './Toast.module.css';

export type { ToastAction, ToastOptions, ToastTone } from '../lib/toasts.ts';
export type ToastFn = (text: string, opts?: ToastOptions) => void;

const ToastCtx = createContext<ToastFn>(() => undefined);
/** toast('Saved.') or toast('Moved to the bin.', { action: { label: 'Undo', onAction: undo } }). */
export const useToast = (): ToastFn => useContext(ToastCtx);

function Toast({
  item,
  paused,
  onLeave,
  onGone,
}: {
  item: ToastItem;
  paused: boolean;
  onLeave: (id: number) => void;
  onGone: (id: number) => void;
}): ReactNode {
  const timer = useRef<Countdown | null>(null);
  const acted = useRef(false);
  const { onDone } = item;
  useEffect(() => {
    const c = new Countdown(item.life, () => onLeave(item.id));
    timer.current = c;
    return () => c.stop();
  }, [item.id, item.life, onLeave]);
  useEffect(() => {
    if (paused) timer.current?.pause();
    else timer.current?.resume();
  }, [paused]);
  useEffect(() => {
    if (!item.leaving) return;
    if (!acted.current) onDone?.();
    const t = window.setTimeout(() => onGone(item.id), exitMs(duration.base));
    return () => window.clearTimeout(t);
  }, [item.leaving, item.id, onGone, onDone]);
  return (
    <li className={cx(styles.toast, item.leaving && styles.leaving)} data-tone={item.tone}>
      {item.tone === 'ok' ? <Icon name="check" size={16} /> : item.tone === 'bad' ? <Icon name="alert" size={16} /> : null}
      <span className={styles.text}>{item.text}</span>
      {item.action ? (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            acted.current = true;
            item.action?.onAction();
            onLeave(item.id);
          }}
        >
          {item.action.label}
        </button>
      ) : null}
      <button type="button" className={styles.close} aria-label="Close this note" onClick={() => onLeave(item.id)}>
        <Icon name="x" size={14} />
      </button>
    </li>
  );
}

/** The short notes that confirm what just happened. Top right on a computer, at the bottom on a phone. They stay 4 to 6 seconds,
 * wait while the pointer or the keyboard is on them, stack three at most, and can carry one button such as Undo. */
export function ToastHost({ children }: { children: ReactNode }): ReactNode {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const push = useCallback<ToastFn>((text, opts) => setItems((p) => addToast(p, makeToast(text, opts))), []);
  const leave = useCallback((id: number) => setItems((p) => leaveToast(p, id)), []);
  const gone = useCallback((id: number) => setItems((p) => removeToast(p, id)), []);
  return (
    <ToastCtx value={push}>
      {children}
      {/* a list may not take the status role, so the live region wraps it */}
      <div
        role="status"
        aria-live="polite"
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setFocus(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
        }}
      >
        <ol className={styles.wrap}>
          {items.map((i) => (
            <Toast key={i.id} item={i} paused={hover || focus} onLeave={leave} onGone={gone} />
          ))}
        </ol>
      </div>
    </ToastCtx>
  );
}
