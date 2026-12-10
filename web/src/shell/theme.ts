import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'actigen.theme';
const query = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)');
const saved = (): Theme | null => {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : null;
};

/** Light or dark. It follows the device until the person picks one; the pick is kept on this device only (not in the account). */
export function useTheme(): { theme: Theme; follows: boolean; set: (t: Theme | null) => void; toggle: () => void } {
  const [pick, setPick] = useState<Theme | null>(saved);
  const [device, setDevice] = useState<Theme>(() => (query().matches ? 'dark' : 'light'));
  useEffect(() => {
    const q = query();
    const on = (): void => setDevice(q.matches ? 'dark' : 'light');
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  const theme = pick ?? device;
  const set = useCallback((t: Theme | null) => {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
    setPick(t);
  }, []);
  const toggle = useCallback(() => set(theme === 'dark' ? 'light' : 'dark'), [set, theme]);
  return { theme, follows: pick === null, set, toggle };
}
