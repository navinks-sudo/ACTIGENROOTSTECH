import { features } from '../../../../shared/contract/features.ts';
import { call, type ApiError } from '../../api.ts';
import { useData } from '../../ui.tsx';
import { ROOTS_PAGES, type RootsPage } from './pages.ts';

export interface Access {
  /** True until the first answer arrives. */
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
  /** True when the role may open this tool (the server has not hidden it). */
  may: (n: number) => boolean;
  /** The pages of the set the role may open: a page needs at least one of its tools. */
  pages: readonly RootsPage[];
}

/** What the signed-in role may open, from the same tool list every other screen uses. The server decides; this only reads its answer. */
export function useAccess(): Access {
  const q = useData(() => call(features.list, {}), 'roots-access');
  const open = new Set((q.data?.features ?? []).filter((f) => f.level !== 'Hidden').map((f) => f.no));
  const may = (n: number): boolean => open.has(n);
  return {
    loading: q.status === 'loading' && !q.data,
    error: q.error,
    reload: q.reload,
    may,
    pages: ROOTS_PAGES.filter((p) => p.tools.some(may)),
  };
}
