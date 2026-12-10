import { lazy, type ReactNode } from 'react';
import { captureRoute } from '../capture/routes.tsx';

const lazyPage = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const ProfilesPage = lazyPage(() => import('../profiles/ProfilesPage.tsx'), 'ProfilesPage');
const ConnectPage = lazyPage(() => import('../connect/ConnectPage.tsx'), 'ConnectPage');
const PhoneCapturePage = lazyPage(() => import('../phonecapture/PhoneCapturePage.tsx'), 'PhoneCapturePage');
const ResearchPage = lazyPage(() => import('../research/ResearchPage.tsx'), 'ResearchPage');
const MemoryFunPage = lazyPage(() => import('../memoryfun/MemoryFunPage.tsx'), 'MemoryFunPage');
const StoryStudioPage = lazyPage(() => import('../stories/StoryStudioPage.tsx'), 'StoryStudioPage');
const TimeLensPage = lazyPage(() => import('../timelens/TimeLensPage.tsx'), 'TimeLensPage');

/** The pages of the Roots set. app.tsx asks this first, so the older addresses (/app/stories, /app/memory-fun, /app/research) answer with the new pages. */
export function rootsRoute(path: string): ReactNode {
  switch (path) {
    case '/app/profiles':
      return <ProfilesPage />;
    case '/app/time-lens':
      return <TimeLensPage />;
    case '/app/stories':
      return <StoryStudioPage />;
    case '/app/memory-fun':
      return <MemoryFunPage />;
    case '/app/research':
      return <ResearchPage />;
    case '/app/phone-capture':
      return <PhoneCapturePage />;
    case '/app/connect':
      return <ConnectPage />;
    default:
      return captureRoute(path);
  }
}
