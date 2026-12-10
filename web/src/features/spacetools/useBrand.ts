import { useEffect } from 'react';
import { spaceTools } from '../../../../shared/contract/spaceTools.ts';
import { call } from '../../api.ts';
import { useData } from '../../ui.tsx';

/** Sent by the brand page after a change, so the menu shows it at once. */
export const BRAND_EVENT = 'actigen:brand';

/** The space's own name, colour and logo for the shell, or nulls for the ACTIGEN look. A failure keeps the ACTIGEN look. */
export function useBrand(key: string): { name: string; accent: string | null; logo: string | null } {
  const q = useData(() => call(spaceTools.brand).catch(() => null), `brand-${key}`);
  const { reload } = q;
  useEffect(() => {
    window.addEventListener(BRAND_EVENT, reload);
    return () => window.removeEventListener(BRAND_EVENT, reload);
  }, [reload]);
  return { name: q.data?.name ?? '', accent: q.data?.accent ?? null, logo: q.data?.logo ?? null };
}
