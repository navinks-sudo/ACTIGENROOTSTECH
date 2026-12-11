import { useEffect, useState, type ReactNode } from 'react';
import { boards, type Board } from '../../../shared/contract/boards.ts';
import { RequestAccessCard } from '../access.tsx';
import { call } from '../api.ts';
import { library } from '../../../shared/contract/library.ts';
import { Tree, useFrame, type Patch } from '../canvasView.tsx';
import { t } from '../messages.ts';
import { PageHead, StateView, useData } from '../ui.tsx';

/** A board drawn inside the person's own menu: the page itself is the board, the menus around it are the app's. */
function Inside({ b, patch }: { b: Board; patch?: Patch }): ReactNode {
  // A page the canvas draws with a clipped main fills the window and clips, as the canvas does.
  const clip = /overflow:\s*hidden/.test(b.mainStyle) ? ' clip' : '';
  useFrame({ navOn: b.navOn, mainClass: `${b.mainClass.replace(/^main\b\s*/, '')}${clip}`.trim(), mainStyle: b.mainStyle });
  return (
    <>
      <Tree nodes={b.main} patch={patch} />
      <Tree nodes={b.after} patch={patch} />
    </>
  );
}

/** One feature's page as the canvas draws it (S11 for the person's own view, S12 Studio, S13 role views). With no sample content loaded, the page of the working version is shown instead. */
export function FeatureBoard({
  n,
  series = 'S11',
  fallback,
}: {
  n: number;
  series?: 'S11' | 'S12' | 'S13';
  fallback?: ReactNode;
}): ReactNode {
  const q = useData(() => call(boards.forFeature, { series }, { n }), `board-${series}-${n}`);
  if (q.status === 'error' && q.error?.status === 404 && fallback) return <>{fallback}</>;
  return (
    <StateView
      q={q}
      rows={6}
      denied={(e) => (
        <>
          <PageHead title={t('feature.denied')} />
          <RequestAccessCard error={e} feature={n} />
        </>
      )}
    >
      {(b) => <Inside b={b} />}
    </StateView>
  );
}

/** True on a phone-sized window; a few screens have a separate phone board. */
function useNarrow(): boolean {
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
/** The boards that have a phone version of their own. */
const PHONE: Record<string, string> = { 'S4-17': 'S4-20', 'S4-18': 'S4-21', 'S4-22': 'S4-25' };

/** Any other board by its number, for a signed-in person. */
export function BoardPage({ id, patch }: { id: string; patch?: Patch }): ReactNode {
  const narrow = useNarrow();
  const shown = narrow ? (PHONE[id] ?? id) : id;
  const q = useData(() => call(boards.get, {}, { id: shown }), `board-${shown}`);
  return (
    // data-drawn-board: the e2e run e2e/noboards.ts finds every page still drawn from a board by this mark.
    <div data-drawn-board={shown} style={{ display: 'contents' }}>
      <StateView q={q} rows={6}>
        {(b) => <Inside b={b} patch={patch} />}
      </StateView>
    </div>
  );
}

/** The page of one file: the board for its kind (a page of paper, a photo, a film, a tape). */
const FILE_BOARD = { paper: 'S4-03', text: 'S4-03', photo: 'S4-04', film: 'S4-05', tape: 'S4-06' } as const;
export function FileBoardPage({ id }: { id: string }): ReactNode {
  const q = useData(() => call(library.file, {}, { id }), `file-${id}`);
  return <StateView q={q}>{(f) => <BoardPage id={FILE_BOARD[f.file.kind]} />}</StateView>;
}
