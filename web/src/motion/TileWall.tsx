import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { stagger } from './tokens.ts';
import { useInView } from './hooks.ts';
import styles from './TileWall.module.css';

export interface Tile {
  id: string;
  label: string;
  /** A picture; without one the tile shows the first letters of its label. */
  src?: string;
}
export interface TileWallProps {
  tiles: readonly Tile[];
  label: string;
  columns?: number;
  onOpen?: (id: string) => void;
}
const initials = (s: string): string =>
  s
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/** A wall of pictures that appears as a wave from the top left. Each tile is a button when onOpen is given. */
export function TileWall({ tiles, label, columns = 4, onOpen }: TileWallProps): ReactNode {
  const [ref, seen] = useInView<HTMLUListElement>();
  if (tiles.length === 0) return <p className={styles.empty}>Nothing here yet.</p>;
  return (
    <ul ref={ref} className={cx(styles.wall, seen && styles.in)} aria-label={label} style={cssVars({ '--cols': columns })}>
      {tiles.map((t, i) => {
        const wave = (Math.floor(i / columns) + (i % columns)) * stagger.step;
        const face = t.src ? <img src={t.src} alt={t.label} loading="lazy" /> : <span className={styles.ph}>{initials(t.label)}</span>;
        return (
          <li key={t.id} className={styles.tile} style={cssVars({ '--delay': `${wave}ms` })}>
            {onOpen ? (
              <button type="button" className={styles.face} data-icon-scope="" aria-label={t.label} onClick={() => onOpen(t.id)}>
                {face}
              </button>
            ) : (
              <div className={styles.face}>{face}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
