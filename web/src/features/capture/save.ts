import { useCallback, useState } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { ApiError, call, upload } from '../../api.ts';

export interface Saved {
  file: FileOut;
  /** False when the server will not show the file back to this person yet (it may show someone alive, so only the Owner sees it first). */
  canOpen: boolean;
  /** Set when the note (a place, a cemetery) could not be saved with the file. */
  noteProblem: string | null;
}
export type SaveState = 'idle' | 'sending' | 'done' | 'failed';

/** Sends one picture or recording to the existing upload route. The file is private until the Owner says nobody in it may be alive, as for every upload. */
export function useSaver(feature: number): {
  state: SaveState;
  pct: number;
  error: string;
  saved: Saved | null;
  save: (file: File, o?: { kind?: 'paper'; note?: string }) => Promise<Saved | null>;
  reset: () => void;
} {
  const [state, setState] = useState<SaveState>('idle');
  const [pct, setPct] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Saved | null>(null);

  const save = useCallback(
    async (file: File, o: { kind?: 'paper'; note?: string } = {}): Promise<Saved | null> => {
      setState('sending');
      setPct(0);
      setError('');
      try {
        const sent = await upload(feature, file, { living: 'unsure', ...(o.kind ? { kind: o.kind } : {}) }, setPct);
        let noteProblem: string | null = null;
        if (o.note) {
          try {
            await call(library.edit, { note: o.note.slice(0, 500) }, { id: sent.id });
          } catch (e) {
            noteProblem = e instanceof ApiError ? e.message : 'The note could not be saved.';
          }
        }
        // The server answers 404 when this person may not see the file yet; that is not a failure.
        const canOpen = await call(library.file, {}, { id: sent.id }).then(
          () => true,
          () => false,
        );
        const out = { file: sent, canOpen, noteProblem };
        setSaved(out);
        setState('done');
        return out;
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
        setState('failed');
        return null;
      }
    },
    [feature],
  );
  const reset = useCallback((): void => {
    setState('idle');
    setPct(0);
    setError('');
    setSaved(null);
  }, []);
  return { state, pct, error, saved, save, reset };
}
