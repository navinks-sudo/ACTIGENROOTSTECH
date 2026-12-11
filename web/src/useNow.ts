import { useEffect, useRef, useSyncExternalStore } from 'react';

// One clock for the whole app. Every "2 minutes ago" and the clock on Home read it, so the page has one timer, not one per item.
// It wakes once a second but tells the screen only when the minute changes, and it sleeps while the tab is hidden.
const listeners = new Set<() => void>();
let minute = Math.floor(Date.now() / 60_000) * 60_000;
let timer: number | undefined;

const check = (): void => {
  const m = Math.floor(Date.now() / 60_000) * 60_000;
  if (m === minute) return;
  minute = m;
  for (const l of listeners) l();
};
const run = (): void => {
  if (timer !== undefined || document.hidden) return;
  check();
  timer = window.setInterval(check, 1000);
};
const stop = (): void => {
  window.clearInterval(timer);
  timer = undefined;
};
const onVisibility = (): void => (document.hidden ? stop() : run());

function subscribe(l: () => void): () => void {
  listeners.add(l);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', onVisibility);
    run();
  }
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    }
  };
}

/** Runs `fn` every `ms` while the tab is shown. Coming back to a hidden tab runs it at once if a turn was missed. */
export function useEvery(fn: () => void, ms: number): void {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    let last = Date.now();
    const go = (): void => {
      if (document.hidden) return;
      last = Date.now();
      ref.current();
    };
    const id = window.setInterval(go, ms);
    const back = (): void => {
      if (!document.hidden && Date.now() - last >= ms) go();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', back);
    };
  }, [ms]);
}

/** The time now, to the minute (milliseconds). The component shows again when the minute turns. */
export const useNow = (): number =>
  useSyncExternalStore(
    subscribe,
    () => minute,
    () => minute,
  );
