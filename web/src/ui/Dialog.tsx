import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { DIALOG_MS, exitMs } from '../lib/motion.ts';
import { IconButton } from './Button.tsx';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** The row at the bottom: a plain sentence on the left, the buttons on the right. */
  note?: ReactNode;
  buttons?: ReactNode;
}

/** A pop-up window over the page. It is the browser's own modal dialog, so focus moves into it and stays inside it, Escape closes it
 * and the page behind cannot be reached. Pressing the dark area closes it too, and focus goes back to what opened it.
 * It grows in from 95 percent and fades out a little faster (Dialog.module.css); its words stay while it fades. */
export function Dialog({ open, onClose, title, children, note, buttons }: DialogProps): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const id = useId();
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      // The browser puts focus on the first control, which is Close; the first field to fill in is a better start. A dialog with no field keeps Close.
      const field = [...d.querySelectorAll<HTMLElement>('[autofocus], input:not([type=hidden]), select, textarea')].find(
        (el) => !el.matches(':disabled') && el.offsetParent !== null,
      );
      field?.focus();
    }
    if (!open && d.open) d.close();
    if (!open && opener.current instanceof HTMLElement && opener.current.isConnected) {
      opener.current.focus();
      opener.current = null;
    }
  }, [open]);
  useEffect(() => {
    if (open || !shown) return;
    const t = window.setTimeout(() => setShown(false), exitMs(DIALOG_MS));
    return () => window.clearTimeout(t);
  }, [open, shown]);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {shown ? (
        <div className={styles.body}>
          <div className={styles.head}>
            <h2 id={id}>{title}</h2>
            <IconButton icon="x" label="Close" variant="quiet" size="sm" onClick={onClose} />
          </div>
          {children}
          {note || buttons ? (
            <div className={styles.foot}>
              {note ? <p className={styles.footNote}>{note}</p> : null}
              {buttons ? <div className={styles.footBtns}>{buttons}</div> : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
