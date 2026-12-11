import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import { stagger } from '../motion/tokens.ts';
import { Link, navigate } from '../router.tsx';
import { Icon } from './Icon.tsx';
import { ViewSwitch } from './ViewSwitch.tsx';
import { VisuallyHidden } from './VisuallyHidden.tsx';
import { nextSort, sortItems, toggleAll, toggleKey, type Sort, type View } from './collection.ts';
import { cssVars } from './cssVars.ts';
import { cx } from './cx.ts';
import { useViewChoice } from './useViewChoice.ts';
import styles from './Collection.module.css';

type Cell = string | number | null | undefined;
export interface Column<T> {
  id: string;
  header: string;
  cell: (item: T) => ReactNode;
  /** What the column sorts by. Without it the column does not sort. */
  sortValue?: (item: T) => Cell;
  /** The two ways of the sort, in plain words (default "first to last", "last to first"), for the Sort list in Grid and Thumbnails. */
  sortWords?: readonly [string, string];
  align?: 'end';
  /** Left out of the table on a phone, where Grid and Thumbnails show the facts. */
  phoneHidden?: boolean;
}
export interface Selection {
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}
export interface CollectionProps<T> {
  /** Names the screen. The view a person chooses is remembered under this name, so it must be the same every time and different on every screen. */
  id: string;
  /** Names the list for screen readers, for example "Documents". */
  label: string;
  items: readonly T[];
  getKey: (item: T) => string;
  /** The item's name, for "Open ..." and "Select ...". */
  getLabel: (item: T) => string;
  columns: readonly Column<T>[];
  /** Grid: one card per item. Use CollectionCard. */
  renderCard: (item: T) => ReactNode;
  /** Thumbnails: one picture-first tile per item. Use CollectionThumb. */
  renderThumb: (item: T) => ReactNode;
  /** Opening an item: a click on a card, tile or row, or Enter on its button. */
  onOpen?: (item: T) => void;
  /** The item's own address. Given instead of onOpen, opening is a real link, so middle-click and "open in a new tab" work. */
  hrefOf?: (item: T) => string;
  /** A quick look at an item without leaving the screen: an eye button on each card, tile and row. */
  onPreview?: (item: T) => void;
  selection?: Selection;
  /** Search, filter and the like, placed to the left of the view buttons. */
  toolbar?: ReactNode;
  /** Shown when there are no items. */
  empty?: ReactNode;
  loading?: boolean;
  defaultView?: View;
  /** False for a second list on the same screen, so only one of them uses ?view= in the address. */
  mirrorUrl?: boolean;
}

const LIST_CLASS: Record<View, string | undefined> = { grid: styles.vGrid, thumbs: styles.vThumbs, table: styles.vTable };
const WORDS: Record<View, string> = { grid: 'a grid', thumbs: 'thumbnails', table: 'a table' };

/** A list of things that can be shown three ways (Grid, Thumbnails, Table) with the same items, order and selection in each. Sort in the table headers or in the Sort list. The choice is remembered per screen. */
export function Collection<T>(p: CollectionProps<T>): ReactNode {
  const [view, setView] = useViewChoice(p.id, p.defaultView ?? 'grid', p.mirrorUrl ?? true);
  const [sort, setSort] = useState<Sort | null>(null);
  const column = p.columns.find((c) => c.id === sort?.column);
  const shown = useMemo(() => sortItems(p.items, column?.sortValue, sort?.dir ?? 'asc'), [p.items, column, sort?.dir]);
  const sortable = p.columns.filter((c) => c.sortValue);
  const keys = shown.map(p.getKey);
  const sel = p.selection;
  const href = p.hrefOf;
  const open = p.onOpen ?? (href ? (item: T): void => navigate(href(item)) : undefined);
  /** The control that opens an item: a link when the item has an address, otherwise a button. */
  const opener = (item: T, cls: string | undefined, children?: ReactNode): ReactNode =>
    href ? (
      <Link to={href(item)} className={cls} data-icon-scope="" aria-label={`Open ${p.getLabel(item)}`}>
        {children}
      </Link>
    ) : (
      <button type="button" className={cls} data-icon-scope="" aria-label={`Open ${p.getLabel(item)}`} onClick={() => open?.(item)}>
        {children}
      </button>
    );
  // Sorting or showing one item three ways gives the person nothing to choose, so those controls wait for a list.
  const several = p.loading || p.items.length > 1;

  const pick = (e: ChangeEvent<HTMLSelectElement>): void => {
    const [id, dir] = e.target.value.split(':');
    setSort(id ? { column: id, dir: dir === 'desc' ? 'desc' : 'asc' } : null);
  };
  const tick = (item: T, cls: string): ReactNode =>
    sel ? (
      <input
        type="checkbox"
        className={cls}
        aria-label={`Select ${p.getLabel(item)}`}
        checked={sel.selected.has(p.getKey(item))}
        onChange={() => sel.onChange(toggleKey(sel.selected, p.getKey(item)))}
      />
    ) : null;
  const peek = (item: T, cls: string): ReactNode =>
    p.onPreview ? (
      <button
        type="button"
        className={cls}
        data-icon-scope=""
        aria-label={`Preview ${p.getLabel(item)}`}
        onClick={() => p.onPreview?.(item)}
      >
        <Icon name="eye" size={16} motion="pop" />
      </button>
    ) : null;

  return (
    <div className={styles.root}>
      <div className={styles.bar}>
        <div className={styles.tools}>{p.toolbar}</div>
        {several && view !== 'table' && sortable.length > 0 ? (
          <label className={styles.sort}>
            <span>Sort</span>
            <select value={sort ? `${sort.column}:${sort.dir}` : ''} onChange={pick}>
              <option value="">Original order</option>
              {sortable.flatMap((c) => {
                const [up, down] = c.sortWords ?? ['first to last', 'last to first'];
                return [
                  <option key={`${c.id}:asc`} value={`${c.id}:asc`}>{`${c.header}, ${up}`}</option>,
                  <option key={`${c.id}:desc`} value={`${c.id}:desc`}>{`${c.header}, ${down}`}</option>,
                ];
              })}
            </select>
          </label>
        ) : null}
        {sel && sel.selected.size > 0 ? <span className={styles.count}>{sel.selected.size} selected</span> : null}
        {several ? <ViewSwitch value={view} onChange={setView} /> : null}
      </div>
      <VisuallyHidden>
        <span role="status">
          {p.loading ? 'Loading' : `${shown.length} ${shown.length === 1 ? 'item' : 'items'}, shown as ${WORDS[view]}`}
        </span>
      </VisuallyHidden>
      {p.loading ? (
        <ul className={cx(styles.list, LIST_CLASS[view])} aria-busy="true" aria-label={`Loading ${p.label}`}>
          {Array.from({ length: view === 'thumbs' ? 12 : 6 }, (_v, i) => (
            <li key={i} className={styles.skeleton} aria-hidden="true" />
          ))}
        </ul>
      ) : shown.length === 0 ? (
        <div className={styles.empty}>{p.empty ?? <p>Nothing here yet.</p>}</div>
      ) : view === 'table' ? (
        <div key="table" className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={styles.tableCaption}>{p.label}</caption>
            <thead>
              <tr>
                {sel ? (
                  <th scope="col" className={styles.tick}>
                    <input
                      type="checkbox"
                      aria-label={`Select all ${p.label}`}
                      checked={keys.length > 0 && keys.every((k) => sel.selected.has(k))}
                      onChange={() => sel.onChange(toggleAll(sel.selected, keys))}
                    />
                  </th>
                ) : null}
                {p.columns.map((c) => (
                  <th
                    key={c.id}
                    scope="col"
                    className={cx(c.align === 'end' && styles.end, c.phoneHidden && styles.phoneHidden)}
                    aria-sort={sort?.column === c.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : c.sortValue ? 'none' : undefined}
                  >
                    {c.sortValue ? (
                      <button type="button" className={styles.sortBtn} data-icon-scope="" onClick={() => setSort(nextSort(sort, c.id))}>
                        {c.header}
                        <span
                          className={cx(styles.arrow, sort?.column === c.id && styles.arrowOn, sort?.dir === 'desc' && styles.arrowDown)}
                        >
                          <Icon name="chev" size={14} />
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                ))}
                {open ? (
                  <th scope="col" className={cx(styles.go, p.onPreview && styles.goWide)}>
                    <VisuallyHidden>{p.onPreview ? 'Preview and open' : 'Open'}</VisuallyHidden>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {shown.map((item, i) => {
                return (
                  <tr
                    key={p.getKey(item)}
                    className={cx(
                      styles.row,
                      styles.arrive,
                      sel?.selected.has(p.getKey(item)) && styles.selected,
                      open && styles.clickable,
                    )}
                    style={cssVars({ '--i': Math.min(i, stagger.max) })}
                    onClick={(e) => {
                      if (open && !(e.target instanceof Element && e.target.closest('a, button, input, select, label'))) open(item);
                    }}
                  >
                    {sel ? <td className={styles.tick}>{tick(item, styles.box ?? '')}</td> : null}
                    {p.columns.map((c) => (
                      <td key={c.id} className={cx(c.align === 'end' && styles.end, c.phoneHidden && styles.phoneHidden)}>
                        {c.cell(item)}
                      </td>
                    ))}
                    {open ? (
                      <td className={cx(styles.go, p.onPreview && styles.goWide)}>
                        {peek(item, styles.goBtn ?? '')}
                        {opener(item, styles.goBtn, <Icon name="chev" size={16} motion="nudge" />)}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ul key={view} aria-label={p.label} className={cx(styles.list, LIST_CLASS[view])}>
          {shown.map((item, i) => (
            <li
              key={p.getKey(item)}
              className={cx(styles.item, styles.arrive, sel?.selected.has(p.getKey(item)) && styles.selected)}
              style={cssVars({ '--i': Math.min(i, stagger.max) })}
            >
              {view === 'grid' ? p.renderCard(item) : p.renderThumb(item)}
              {open ? opener(item, styles.stretch) : null}
              {tick(item, cx(styles.box, styles.boxFloat))}
              {peek(item, styles.peek ?? '')}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
