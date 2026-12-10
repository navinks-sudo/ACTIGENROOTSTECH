import { lazy, type ReactNode } from 'react';
import { match } from '../../router.tsx';

const PersonPage = lazy(() => import('./PersonPage.tsx').then((m) => ({ default: m.PersonPage })));
const TABS = ['facts', 'media', 'relatives', 'places', 'history'] as const;

/** One person: /app/people/:id and one address per tab. app.tsx asks this for an Individual account; any other address (or kind of account) gets null. */
export function personRoute(path: string): ReactNode {
  const one = match('/app/people/:id', path);
  if (one) return <PersonPage id={one.id ?? ''} tab="overview" />;
  const two = match('/app/people/:id/:tab', path);
  const tab = TABS.find((t) => t === two?.tab);
  return two && tab ? <PersonPage id={two.id ?? ''} tab={tab} /> : null;
}
