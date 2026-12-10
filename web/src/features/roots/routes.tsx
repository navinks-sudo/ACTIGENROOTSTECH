import { lazy, type ReactNode } from 'react';

const lazyPage = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const ProfilesPage = lazyPage(() => import('../profiles/ProfilesPage.tsx'), 'ProfilesPage');
const TimeLensPage = lazyPage(() => import('../timelens/TimeLensPage.tsx'), 'TimeLensPage');

/** The pages of the Roots set. app.tsx asks this first, so the older addresses (/app/stories, /app/memory-fun, /app/research) answer with the new pages. */
export function rootsRoute(path: string): ReactNode {
  switch (path) {
    case '/app/profiles':
      return <ProfilesPage />;
    case '/app/time-lens':
      return <TimeLensPage />;
    default:
      return null;
  }
}
