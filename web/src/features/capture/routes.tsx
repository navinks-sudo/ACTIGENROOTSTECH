import { lazy, type ReactNode } from 'react';
import { match } from '../../router.tsx';

const lazyPage = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const ScanPage = lazyPage(() => import('./ScanPage.tsx'), 'ScanPage');
const RecordStoryPage = lazyPage(() => import('./RecordStoryPage.tsx'), 'RecordStoryPage');
const HeadstonePage = lazyPage(() => import('./HeadstonePage.tsx'), 'HeadstonePage');
const HeadstoneResultPage = lazy(() => import('./HeadstoneResultPage.tsx').then((m) => ({ default: m.HeadstoneResultPage })));

/** The phone capture screens, for an Individual account: Scan a page, Record a story, Read a headstone and the page of one stone. Null for any other address. */
export function captureRoute(path: string): ReactNode {
  if (path === '/app/scan') return <ScanPage />;
  if (path === '/app/record-story') return <RecordStoryPage />;
  if (path === '/app/headstone') return <HeadstonePage />;
  const one = match('/app/headstone/:id', path);
  if (one?.id) return <HeadstoneResultPage id={one.id} />;
  return null;
}
