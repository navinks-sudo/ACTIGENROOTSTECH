import type { ReactNode } from 'react';
import { useMe } from '../session.tsx';
import { Button } from '../ui/Button.tsx';
import { NotConnected } from '../ui/NotConnected.tsx';
import { Modal } from './Modal.tsx';
import styles from './Dialogs.module.css';

const KEYS: readonly (readonly [string, string])[] = [
  ['Ctrl K (Cmd K on a Mac)', 'Open search and commands'],
  ['?', 'Show this list'],
  ['Esc', 'Close a dialog or a menu'],
  ['Arrow keys, Enter', 'Move in a menu or in search and commands, and choose'],
];
const STEPS: readonly (readonly [string, string])[] = [
  ['Clean', 'The page is tidied first: straightened, lightened and made easier to read. The original is always kept.'],
  ['Read', 'The words are read from the page. Where the writing is hard, the reading is checked a second time.'],
  ['Link', 'Names, dates and places are linked to people in your tree, with the page they came from.'],
  ['You decide', 'Nothing is final until you accept it. Every fact points back to the page it came from.'],
];

const Done = ({ onClose }: { onClose: () => void }): ReactNode => (
  <div className={styles.actions}>
    <Button onClick={onClose}>Close</Button>
  </div>
);

export function ShortcutsDialog({ onClose }: { onClose: () => void }): ReactNode {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      <dl className={styles.keys}>
        {KEYS.map(([k, what]) => (
          <div key={k} className={styles.keyRow}>
            <dt>
              <kbd>{k}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <Done onClose={onClose} />
    </Modal>
  );
}

export function HowReadingDialog({ onClose }: { onClose: () => void }): ReactNode {
  const me = useMe();
  return (
    <Modal title="How reading works" onClose={onClose}>
      <ol className={styles.steps}>
        {STEPS.map(([name, what]) => (
          <li key={name}>
            <b>{name}.</b> {what}
          </li>
        ))}
      </ol>
      <p className={styles.note}>
        {me.engine.connected
          ? 'Reading is switched on for this space.'
          : 'Reading is not connected here, so what you see marked Sample is a prepared example. It is not a reading of your file.'}
      </p>
      <Done onClose={onClose} />
    </Modal>
  );
}

export function NotConnectedDialog({ title, why, onClose }: { title: string; why: string; onClose: () => void }): ReactNode {
  return (
    <Modal title={title} onClose={onClose}>
      <NotConnected>{why}</NotConnected>
      <Done onClose={onClose} />
    </Modal>
  );
}
