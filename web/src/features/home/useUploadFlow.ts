import { useCallback, useEffect, useRef, useState } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { ApiError, upload } from '../../api.ts';
import { previewKind } from './logic.ts';

export interface Failure {
  name: string;
  message: string;
}
export interface Flow {
  phase: 'idle' | 'running' | 'done';
  /** The file being added now (1 based) and how many there are. */
  index: number;
  total: number;
  name: string;
  size: number;
  kind: ReturnType<typeof previewKind>;
  /** 0 to 100, of the file being added. */
  pct: number;
  /** The file being added is saved (the server has it and has looked at it). */
  savedNow: boolean;
  /** A picture of the file being added, for an image. It is the person's own file, shown before the server has it. */
  preview: string | null;
  saved: FileOut[];
  failures: Failure[];
}
const IDLE: Flow = {
  phase: 'idle',
  index: 0,
  total: 0,
  name: '',
  size: 0,
  kind: 'paper',
  pct: 0,
  savedNow: false,
  preview: null,
  saved: [],
  failures: [],
};
const pause = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));
const HOLD_MS = 2600;

/** Adds files one after another through the same upload the Add anything page uses, and reports each step. Saving is real; nothing here pretends the AI engine has read the file. */
export function useUploadFlow(onFinished: (saved: readonly FileOut[], failures: readonly Failure[]) => void): {
  flow: Flow;
  start: (files: readonly File[]) => void;
  dismiss: () => void;
} {
  const [flow, setFlow] = useState<Flow>(IDLE);
  const busy = useRef(false);
  const alive = useRef(true);
  const url = useRef<string | null>(null);
  const done = useRef(onFinished);
  useEffect(() => {
    done.current = onFinished;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);
  const forget = (): void => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
  };
  const patch = (p: Partial<Flow>): void => {
    if (alive.current) setFlow((f) => ({ ...f, ...p }));
  };
  const dismiss = useCallback((): void => {
    forget();
    setFlow(IDLE);
  }, []);

  const start = useCallback((files: readonly File[]): void => {
    if (busy.current || files.length === 0) return;
    busy.current = true;
    void (async () => {
      const saved: FileOut[] = [];
      const failures: Failure[] = [];
      for (const [i, file] of files.entries()) {
        forget();
        const kind = previewKind(file.type);
        url.current = kind === 'image' ? URL.createObjectURL(file) : null;
        patch({
          phase: 'running',
          index: i + 1,
          total: files.length,
          name: file.name,
          size: file.size,
          kind,
          pct: 0,
          savedNow: false,
          preview: url.current,
          saved: [...saved],
          failures: [...failures],
        });
        try {
          const out = await upload(1, file, { living: 'unsure' }, (pct) => patch({ pct }));
          saved.push(out);
          patch({ pct: 100, savedNow: true, saved: [...saved] });
          await pause(files.length > 1 ? 450 : 700);
        } catch (e) {
          failures.push({ name: file.name, message: e instanceof ApiError ? e.message : 'Something went wrong. Please try again.' });
          patch({ failures: [...failures] });
        }
      }
      patch({ phase: 'done' });
      if (alive.current) done.current(saved, failures);
      busy.current = false;
      if (failures.length === 0) {
        await pause(HOLD_MS);
        if (alive.current) {
          forget();
          setFlow(IDLE);
        }
      }
    })();
  }, []);

  return { flow, start, dismiss };
}
