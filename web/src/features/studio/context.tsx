import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { features } from '../../../../shared/contract/features.ts';
import type { Level } from '../../../../shared/schema.ts';
import { call } from '../../api.ts';
import { useMe } from '../../session.tsx';
import { useResource } from './hooks.ts';

interface StudioValue {
  /** What this person may do with feature n. "Hidden" until the list has loaded, so nothing is shown that the server would refuse. */
  level: (n: number) => Level;
  /** True once the list of features has arrived. */
  ready: boolean;
  crumb: string;
  setCrumb: (c: string) => void;
  /** The editing screens (restoring, audio, film) are drawn dark; the shell follows. */
  dark: boolean;
  setDark: (d: boolean) => void;
}
const Ctx = createContext<StudioValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }): ReactNode {
  const me = useMe();
  const list = useResource(() => call(features.list, {}), `studio-levels-${me.id}-${me.spaceId ?? ''}`);
  const [crumb, setCrumb] = useState('');
  const [dark, setDark] = useState(false);
  const value = useMemo<StudioValue>(() => {
    const byNo = new Map(list.data?.features.map((f) => [f.no, f.level]) ?? []);
    return { level: (n) => byNo.get(n) ?? 'Hidden', ready: list.status === 'ready', crumb, setCrumb, dark, setDark };
  }, [list.data, list.status, crumb, dark]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStudio(): StudioValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStudio needs the Studio around it');
  return v;
}
/** A page names where it is, for the line at the top of the Studio ("Example workspace / Projects"). */
export function useCrumb(text: string): void {
  const { setCrumb } = useStudio();
  useEffect(() => {
    setCrumb(text);
    return () => setCrumb('');
  }, [text, setCrumb]);
}
/** An editing screen asks for the dark frame (top bar and rail too) while it is open. */
export function useDarkShell(): void {
  const { setDark } = useStudio();
  useEffect(() => {
    setDark(true);
    return () => setDark(false);
  }, [setDark]);
}
