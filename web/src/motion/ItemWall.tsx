import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { stagger } from './tokens.ts';
import { useInView } from './hooks.ts';
import styles from './ItemWall.module.css';

export interface WallTile {
  id: string;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  src?: string;
  /** Shown over the picture on hover and focus, for example a reference code. */
  caption?: string;
  /** A small marker in the corner: draft needs a second look, none has nothing yet. */
  mark?: 'draft' | 'none';
}
export interface ItemWallProps {
  tiles: readonly WallTile[];
  /** Names the whole wall. */
  label: string;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  /** Columns on a wide screen. A narrow screen always shows four. */
  columns?: number;
}
const MARKS = { draft: 'Needs checking', none: 'No record yet' } as const;
const initials = (s: string): string =>
  s
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/**
 * A wall of pictures. It arrives as a wave from the top left, a tile grows and shows its caption on hover or focus,
 * and the chosen tile is ringed. Arrow keys move between tiles; only one tile is a Tab stop.
 */
export function ItemWall({ tiles, label, selectedId = null, onSelect, columns = 8 }: ItemWallProps): ReactNode {
  const [seenRef, seen] = useInView<HTMLUListElement>();
  const list = useRef<HTMLUListElement | null>(null);
  const stop = tiles.some((t) => t.id === selectedId) ? selectedId : (tiles[0]?.id ?? null);
  const move = (e: KeyboardEvent<HTMLUListElement>): void => {
    const buttons = [...(list.current?.querySelectorAll('button') ?? [])];
    const at = buttons.findIndex((b) => b === document.activeElement);
    if (at < 0) return;
    const by: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : at + (by[e.key] ?? 0);
    if (next === at || next < 0 || next >= buttons.length || (by[e.key] === undefined && e.key !== 'Home' && e.key !== 'End')) return;
    e.preventDefault();
    buttons[next]?.focus();
  };
  if (tiles.length === 0) return <p className={styles.empty}>Nothing here yet.</p>;
  return (
    <ul
      ref={(el) => {
        list.current = el;
        seenRef(el);
      }}
      className={cx(styles.wall, seen && styles.in)}
      aria-label={label}
      style={cssVars({ '--cols': columns })}
      onKeyDown={move}
    >
      {tiles.map((t, i) => {
        const wave = Math.min(Math.floor(i / columns) + (i % columns), stagger.max) * stagger.step;
        const picked = t.id === selectedId;
        const name = [t.label, t.caption, t.mark ? MARKS[t.mark] : ''].filter(Boolean).join(', ');
        return (
          <li key={t.id} className={styles.tile} style={cssVars({ '--delay': `${wave}ms` })}>
            <button
              type="button"
              className={cx(styles.face, picked && styles.picked)}
              data-mark={t.mark}
              aria-label={name}
              aria-pressed={picked}
              tabIndex={t.id === stop ? 0 : -1}
              onClick={() => onSelect(t.id)}
            >
              {t.src ? <img src={t.src} alt="" loading="lazy" /> : <span className={styles.ph}>{initials(t.label)}</span>}
              {t.caption ? <span className={styles.caption}>{t.caption}</span> : null}
              {t.mark ? <span className={styles.mark} aria-hidden="true" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
