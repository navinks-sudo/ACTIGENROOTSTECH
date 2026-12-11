import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton } from '../ui/Button.tsx';
import styles from './Modal.module.css';

export interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Wider box, for the palette. */
  wide?: boolean;
}

/** A dialog on the browser's own <dialog>: it traps the keyboard, Esc closes it, and focus goes back to what opened it. Mount it only while it is open. */
export function Modal({ title, onClose, children, wide }: ModalProps): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    const opener = document.activeElement;
    if (d && !d.open) d.showModal();
    d?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      d?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? `${styles.box} ${styles.wide}` : styles.box}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
        <IconButton icon="x" label="Close" variant="quiet" onClick={onClose} />
      </div>
      {children}
    </dialog>
  );
}
