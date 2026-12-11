import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { duration, exitMs } from '../lib/motion.ts';
import { usePresence } from '../motion/hooks.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { cx } from '../ui/cx.ts';
import styles from './Popover.module.css';

export interface PopoverProps {
  /** Names the menu, and the button when it has no text (a button with text is named by its text, so voice control can say what it sees). */
  label: string;
  icon: IconName;
  /** Text next to the icon. Left out, the button shows only the icon. */
  text?: ReactNode;
  /** Hidden below 1024 px, where the side rail, the bottom bar and the account menu take over. */
  wide?: boolean;
  /** The menu's content; call `close` when something is chosen. */
  children: (close: () => void) => ReactNode;
}

/** A button with a menu under it. Esc closes it and puts focus back on the button, a click outside closes it, and the arrow keys move between its items. */
export function Popover({ label, icon, text, wide, children }: PopoverProps): ReactNode {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { mounted, leaving } = usePresence(open, exitMs(duration.base));
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target instanceof Node ? e.target : null)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };
  const move = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    const to = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!to) return;
    e.preventDefault();
    const items = [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const at = items.indexOf(document.activeElement instanceof HTMLElement ? document.activeElement : (items[0] ?? document.body));
    items[(at + to + items.length) % items.length]?.focus();
  };
  return (
    <span ref={root} className={cx(styles.root, wide && 'hide-t')}>
      <button
        ref={button}
        type="button"
        className={styles.btn}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={text ? undefined : label}
        data-icon-scope=""
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name={icon} size={16} motion="pop" />
        {text ? <span>{text}</span> : null}
      </button>
      {mounted ? (
        <div role="menu" aria-label={label} className={cx(styles.menu, leaving && styles.leaving)} onKeyDown={move}>
          {children(close)}
        </div>
      ) : null}
    </span>
  );
}

/** One line of a Popover menu. */
export function MenuItem({ children, onSelect, icon }: { children: ReactNode; onSelect: () => void; icon?: IconName }): ReactNode {
  return (
    <button type="button" role="menuitem" className={styles.item} data-icon-scope="" onClick={onSelect}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
}
