import { useEffect, useId, useRef, type ReactNode } from 'react';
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

/** A pop-up window over the page. It is the browser's own modal dialog, so focus stays inside it, Escape closes it and the page behind cannot be reached. Pressing the dark area closes it too. */
export function Dialog({ open, onClose, title, children, note, buttons }: DialogProps): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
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
      {open ? (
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
