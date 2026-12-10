import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api.ts';

export type Load<T> =
  | { status: 'loading'; data: null; error: null; reload: () => void }
  | { status: 'ready'; data: T; error: null; reload: () => void }
  | { status: 'error'; data: null; error: ApiError; reload: () => void };

/** Loads one thing and says where it stands. `key` starts the load again when it changes. */
export function useLoad<T>(load: () => Promise<T>, key: string): Load<T> {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    loadRef.current().then(
      (data) => live && setState({ data, error: null }),
      (e: unknown) =>
        live &&
        setState((s) =>
          s.data !== null
            ? s
            : { data: null, error: e instanceof ApiError ? e : new ApiError(0, 'Something went wrong. Try again.', 'unknown', null) },
        ),
    );
    return () => {
      live = false;
    };
  }, [key, tick]);
  if (state.data !== null) return { status: 'ready', data: state.data, error: null, reload };
  if (state.error) return { status: 'error', data: null, error: state.error, reload };
  return { status: 'loading', data: null, error: null, reload };
}
export const sayError = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
