import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api.ts';

export type Resource<T> =
  | { status: 'loading'; data: null; error: null; reload: () => void }
  | { status: 'ready'; data: T; error: null; reload: () => void; /** When the data on screen arrived (milliseconds). */ at: number }
  | { status: 'error'; data: null; error: ApiError; reload: () => void };

const asApiError = (e: unknown): ApiError =>
  e instanceof ApiError ? e : new ApiError(0, 'Something went wrong. Try again.', 'unknown', null);

/**
 * Loads one thing from the server and says where it stands. `key` restarts the load when it changes.
 * `every` (milliseconds) asks again in the background without going back to "loading", so a live screen does not flicker.
 */
export function useResource<T>(load: () => Promise<T>, key: string, every?: number): Resource<T> {
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    data: T | null;
    error: ApiError | null;
    at: number;
    key: string;
  }>({
    status: 'loading',
    data: null,
    error: null,
    at: 0,
    key,
  });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    const run = (): void => {
      loadRef.current().then(
        (data) => live && setState({ status: 'ready', data, error: null, at: Date.now(), key }),
        // a failed background refresh keeps what is on screen, but never another key's data (a refused page must not show the last page)
        (e: unknown) =>
          live &&
          setState((s) => (s.data !== null && s.key === key ? s : { status: 'error', data: null, error: asApiError(e), at: 0, key })),
      );
    };
    run();
    const timer = every ? window.setInterval(run, every) : undefined;
    return () => {
      live = false;
      if (timer) window.clearInterval(timer);
    };
  }, [key, tick, every]);
  if (state.status === 'ready' && state.data !== null) return { status: 'ready', data: state.data, error: null, reload, at: state.at };
  if (state.status === 'error' && state.error) return { status: 'error', data: null, error: state.error, reload };
  return { status: 'loading', data: null, error: null, reload };
}
