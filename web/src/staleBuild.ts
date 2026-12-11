// After a new version goes live, an open tab may ask for page code that no longer exists. Load the new version once instead of showing an error.
const KEY = 'actigen:reloaded-for-update';

/** True when an error means "this page's code is from an older version". */
export function isStaleBuild(e: unknown): boolean {
  const text = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError|Unable to preload/i.test(
    text,
  );
}

/** Reloads once per tab for a stale build; returns false when it already tried, so the normal error shows. */
export function reloadForUpdate(
  store: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage,
  reload = (): void => location.reload(),
): boolean {
  const last = Number(store.getItem(KEY) ?? 0);
  if (Date.now() - last < 30_000) return false;
  store.setItem(KEY, String(Date.now()));
  reload();
  return true;
}
