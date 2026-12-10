// The plain logic behind ViewSwitch and Collection: no React, so it can be tested on its own.

export const VIEWS = ['grid', 'thumbs', 'table'] as const;
export type View = (typeof VIEWS)[number];

/** A word from the address or from storage, as a view. Anything else is null. */
export const parseView = (s: string | null | undefined): View | null => VIEWS.find((v) => v === s) ?? null;

export const viewKey = (screen: string): string => `actigen.view.${screen}`;

/** The view an arrow key moves to from `from`, wrapping round, or null for any other key. */
export function arrowTarget(from: View, key: string): View | null {
  const at = VIEWS.indexOf(from);
  const to =
    key === 'ArrowRight' || key === 'ArrowDown'
      ? at + 1
      : key === 'ArrowLeft' || key === 'ArrowUp'
        ? at - 1
        : key === 'Home'
          ? 0
          : key === 'End'
            ? VIEWS.length - 1
            : null;
  return to === null ? null : (VIEWS[(to + VIEWS.length) % VIEWS.length] ?? null);
}

export interface Sort {
  column: string;
  dir: 'asc' | 'desc';
}

/** Clicking a column: a new column starts ascending, the same column turns over, a third click on it clears the order. */
export function nextSort(now: Sort | null, column: string): Sort | null {
  if (now?.column !== column) return { column, dir: 'asc' };
  return now.dir === 'asc' ? { column, dir: 'desc' } : null;
}

type Cell = string | number | null | undefined;
const compare = (a: Cell, b: Cell): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true, sensitivity: 'base' });

/** The items in the order asked for. Empty values go last in either direction; equal values keep their order. */
export function sortItems<T>(items: readonly T[], value: ((item: T) => Cell) | undefined, dir: 'asc' | 'desc'): readonly T[] {
  if (!value) return items;
  const empty = (c: Cell): boolean => c === null || c === undefined || c === '';
  return items
    .map((item, i) => ({ item, i, v: value(item) }))
    .sort((a, b) => {
      if (empty(a.v) !== empty(b.v)) return empty(a.v) ? 1 : -1;
      const c = compare(a.v, b.v);
      return (dir === 'asc' ? c : -c) || a.i - b.i;
    })
    .map((x) => x.item);
}

/** Ticks or unticks one key, or (all) every key shown. Returns a new set. */
export function toggleKey(selected: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(selected);
  if (!next.delete(key)) next.add(key);
  return next;
}
export function toggleAll(selected: ReadonlySet<string>, shown: readonly string[]): Set<string> {
  return shown.every((k) => selected.has(k)) ? new Set([...selected].filter((k) => !shown.includes(k))) : new Set([...selected, ...shown]);
}
