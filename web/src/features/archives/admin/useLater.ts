import { useEffect, useRef, useState } from 'react';
import { toastMs } from '../../../lib/motion.ts';
import { msg, useToast } from '../data.ts';
import { makeLater } from './later.ts';

/** A change that can be undone for a few seconds: `hidden` holds the rows to leave out while they wait. */
export function useLater(): {
  hidden: ReadonlySet<string>;
  later: (id: string, text: string, work: () => Promise<unknown>, done: () => void) => void;
} {
  const toast = useToast();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const queue = useRef(makeLater({ set: (fn, ms) => window.setTimeout(fn, ms), clear: (id) => window.clearTimeout(id) }));
  useEffect(() => () => queue.current.flush(), []);
  const show = (id: string): void =>
    setHidden((h) => {
      const n = new Set(h);
      n.delete(id);
      return n;
    });
  const later = (id: string, text: string, work: () => Promise<unknown>, done: () => void): void => {
    setHidden((h) => new Set(h).add(id));
    // The toast waits while the pointer rests on it, so the work runs when the toast goes; the long timer is only a safety net.
    queue.current.add(id, toastMs(text, true) * 20, () => {
      void work().then(done, (e: unknown) => {
        show(id);
        toast(msg(e), { tone: 'bad' });
      });
    });
    toast(text, { action: { label: 'Undo', onAction: () => queue.current.undo(id) && show(id) }, onDone: () => queue.current.now(id) });
  };
  return { hidden, later };
}
