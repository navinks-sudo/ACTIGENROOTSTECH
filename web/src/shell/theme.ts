import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'actigen.theme';
const query = (): MediaQueryList | null =>
  typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
// Some browsers refuse site storage (it throws), so a blocked store means "follow the device", never a crash.
const saved = (): Theme | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
};

/** Light or dark. It follows the device until the person picks one; the pick is kept on this device only (not in the account). */
export function useTheme(): { theme: Theme; follows: boolean; set: (t: Theme | null) => void; toggle: () => void } {
  const [pick, setPick] = useState<Theme | null>(saved);
  const [device, setDevice] = useState<Theme>(() => (query()?.matches ? 'dark' : 'light'));
  useEffect(() => {
    const q = query();
    if (!q) return;
    const on = (): void => setDevice(q.matches ? 'dark' : 'light');
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  const theme = pick ?? device;
  const set = useCallback((t: Theme | null) => {
    try {
      if (t) localStorage.setItem(KEY, t);
      else localStorage.removeItem(KEY);
    } catch {
      // not kept on this device; the choice still applies until the page is closed
    }
    setPick(t);
  }, []);
  const toggle = useCallback(() => set(theme === 'dark' ? 'light' : 'dark'), [set, theme]);
  return { theme, follows: pick === null, set, toggle };
}
