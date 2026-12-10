import { useCallback, useState } from 'react';
import { navigate, useRoute } from '../router.tsx';
import { parseView, viewKey, type View } from './collection.ts';

const read = (screen: string): View | null => {
  try {
    return parseView(window.localStorage.getItem(viewKey(screen)));
  } catch {
    return null; // storage is shut (private window): the choice is just not remembered
  }
};
const write = (screen: string, view: View): void => {
  try {
    window.localStorage.setItem(viewKey(screen), view);
  } catch {
    // not remembered
  }
};

/** How a screen shows its list. The address (?view=grid|thumbs|table) wins, so a link can carry the choice; otherwise what the person chose last time on this screen; otherwise `fallback`. Choosing changes the address without adding a history step. */
export function useViewChoice(screen: string, fallback: View, mirror = true): [View, (view: View) => void] {
  const { path, query } = useRoute();
  const [stored, setStored] = useState<View>(() => read(screen) ?? fallback);
  const view = (mirror ? parseView(query.get('view')) : null) ?? stored;
  const choose = useCallback(
    (next: View): void => {
      write(screen, next);
      setStored(next);
      if (mirror) {
        const q = new URLSearchParams(query);
        q.set('view', next);
        navigate(`${path}?${q.toString()}`, true);
      }
    },
    [screen, mirror, path, query],
  );
  return [view, choose];
}
