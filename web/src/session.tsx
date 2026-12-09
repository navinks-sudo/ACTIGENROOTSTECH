import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth, type Me } from '../../shared/contract/auth.ts';
import { ApiError, SESSION_ENDED, call, setCsrf, setSpace } from './api.ts';
import { Skeleton } from './ui.tsx';

type State = { status: 'loading' } | { status: 'out' } | { status: 'in'; me: Me } | { status: 'broken'; error: ApiError };
interface Session {
  state: State;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Platform support only: work inside one space whose pass is open. */
  enterSpace: (id: string | null) => Promise<void>;
}
const Ctx = createContext<Session | null>(null);
const SPACE_KEY = 'actigen.space';

export function SessionProvider({ children }: { children: ReactNode }): ReactNode {
  const [state, setState] = useState<State>({ status: 'loading' });
  const refresh = useCallback(async () => {
    try {
      const me = await call(auth.session);
      setCsrf(me.csrf);
      setState({ status: 'in', me });
    } catch (e) {
      setCsrf('');
      if (e instanceof ApiError && e.status === 401) {
        setSpace(null);
        sessionStorage.removeItem(SPACE_KEY);
        setState({ status: 'out' });
      } else setState({ status: 'broken', error: e instanceof ApiError ? e : new ApiError(0, 'Something went wrong.', 'unknown', null) });
    }
  }, []);
  useEffect(() => {
    const saved = sessionStorage.getItem(SPACE_KEY);
    if (saved) setSpace(saved);
    void refresh();
    const ended = (): void => {
      setCsrf('');
      setState({ status: 'out' });
    };
    window.addEventListener(SESSION_ENDED, ended);
    return () => window.removeEventListener(SESSION_ENDED, ended);
  }, [refresh]);
  // A quiet check once a minute. It does not count as activity, so an unattended page still signs out on time.
  const signedIn = state.status === 'in';
  useEffect(() => {
    if (!signedIn) return;
    const id = window.setInterval(() => void call(auth.ping).catch(() => undefined), 60_000);
    return () => window.clearInterval(id);
  }, [signedIn]);
  const signOut = useCallback(async () => {
    await call(auth.logout).catch(() => undefined);
    setCsrf('');
    setSpace(null);
    sessionStorage.removeItem(SPACE_KEY);
    setState({ status: 'out' });
  }, []);
  const enterSpace = useCallback(
    async (id: string | null) => {
      setSpace(id);
      if (id) sessionStorage.setItem(SPACE_KEY, id);
      else sessionStorage.removeItem(SPACE_KEY);
      await refresh();
    },
    [refresh],
  );
  const v = useMemo(() => ({ state, refresh, signOut, enterSpace }), [state, refresh, signOut, enterSpace]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('No session provider');
  return s;
}
/** For screens that only render when signed in. */
export function useMe(): Me {
  const { state } = useSession();
  if (state.status !== 'in') throw new Error('Not signed in');
  return state.me;
}
export const SessionLoading = (): ReactNode => (
  <div className="auth">
    <Skeleton rows={3} />
  </div>
);
