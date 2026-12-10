import { useCallback, useEffect, useRef, useState } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { ApiError, upload } from '../../api.ts';
import { previewKind } from '../home/logic.ts';

export interface QueueRow {
  key: string;
  file: File;
  kind: ReturnType<typeof previewKind>;
  state: 'waiting' | 'sending' | 'done' | 'failed';
  /** 0 to 100, of the bytes sent. */
  pct: number;
  error?: string;
  saved?: FileOut;
  /** The person's own picture, shown before and while the server has it (images only). */
  preview: string | null;
}

/** The files being added on the Add anything page: each goes up one after the other as soon as it is chosen, with its own progress and its own plain reason if it is refused. */
export function useUploadQueue(onSaved: () => void): {
  rows: readonly QueueRow[];
  add: (files: readonly File[]) => void;
  clear: () => void;
} {
  const [rows, setRows] = useState<readonly QueueRow[]>([]);
  const files = useRef(new Map<string, File>());
  const urls = useRef(new Set<string>());
  const waiting = useRef<string[]>([]);
  const running = useRef(false);
  const alive = useRef(true);
  const saved = useRef(onSaved);
  useEffect(() => {
    saved.current = onSaved;
  });
  useEffect(() => {
    alive.current = true;
    const held = urls.current;
    return () => {
      alive.current = false;
      for (const u of held) URL.revokeObjectURL(u);
    };
  }, []);

  const patch = useCallback((key: string, p: Partial<QueueRow>): void => {
    if (alive.current) setRows((all) => all.map((r) => (r.key === key ? { ...r, ...p } : r)));
  }, []);

  const drain = useCallback(async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    for (let key = waiting.current.shift(); key !== undefined; key = waiting.current.shift()) {
      const file = files.current.get(key);
      if (!file) continue;
      patch(key, { state: 'sending', pct: 0 });
      try {
        const out = await upload(1, file, { living: 'unsure' }, (pct) => patch(key, { pct }));
        patch(key, { state: 'done', pct: 100, saved: out });
        saved.current();
      } catch (e) {
        patch(key, { state: 'failed', error: e instanceof ApiError ? e.message : 'Something went wrong. Please try again.' });
      }
    }
    running.current = false;
  }, [patch]);

  const add = useCallback(
    (chosen: readonly File[]): void => {
      if (chosen.length === 0) return;
      const stamp = Date.now();
      const made = chosen.map((file, i): QueueRow => {
        const key = `${stamp}-${i}-${file.name}`;
        const kind = previewKind(file.type);
        const preview = kind === 'image' ? URL.createObjectURL(file) : null;
        if (preview) urls.current.add(preview);
        files.current.set(key, file);
        waiting.current.push(key);
        return { key, file, kind, state: 'waiting', pct: 0, preview };
      });
      setRows((all) => [...all, ...made]);
      void drain();
    },
    [drain],
  );

  const clear = useCallback((): void => {
    setRows((all) => all.filter((r) => r.state === 'waiting' || r.state === 'sending'));
  }, []);

  return { rows, add, clear };
}
