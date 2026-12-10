import { useEffect, useState } from 'react';

/** True on a phone-sized window (700 px or less). */
export function useNarrow(): boolean {
  const q = '(max-width: 700px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = (): void => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}
