import type { ReactNode } from 'react';
import styles from './AreaTiles.module.css';

/** A small drawing of a family branching. It is decoration only (it shows no real person): its lines draw while the card around it is hovered or focused. */
export function TreeSketch(): ReactNode {
  return (
    <svg className={styles.sketch} viewBox="0 0 92 56" aria-hidden="true">
      <path pathLength={1} d="M46 8V22M46 22H14M46 22H78M14 22V40M78 22V40M78 40H62M78 40H92" />
      <circle cx="46" cy="8" r="5" />
      <circle cx="14" cy="42" r="5" />
      <circle cx="62" cy="42" r="4" />
      <circle cx="84" cy="42" r="4" />
    </svg>
  );
}
