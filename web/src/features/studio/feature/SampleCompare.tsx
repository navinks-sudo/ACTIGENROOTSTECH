import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../../../ui/cssVars.ts';
import type { Pic } from './sample.ts';
import styles from './blocks.module.css';

export const assetUrl = (name: string): string => `/api/sample-assets/${name}`;

/** One sample picture shown two ways (for example damaged and repaired) with a divider you drag or move with the arrow keys. The "before" look is made on screen from the same picture. */
export function SampleCompare({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before: Pic;
  after: Pic;
  beforeLabel: string;
  afterLabel: string;
}): ReactNode {
  const [pos, setPos] = useState(52);
  const clamp = (v: number): number => Math.max(0, Math.min(100, v));
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return clamp(((e.clientX - r.left) / r.width) * 100);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
    if (!d) return;
    e.preventDefault();
    setPos((p) => clamp(p + d));
  };
  return (
    <div
      className={styles.cmp}
      role="slider"
      tabIndex={0}
      aria-label={`Sample picture. Move the divider to compare ${beforeLabel.toLowerCase()} and ${afterLabel.toLowerCase()}.`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${Math.round(100 - pos)} percent ${afterLabel.toLowerCase()}`}
      style={cssVars({
        '--pos': `${pos}%`,
        '--filter': before.filter || 'none',
        '--overlay': before.overlay || 'none',
        '--at': before.pos || '50% 50%',
      })}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setPos(at(e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setPos(at(e));
      }}
      onKeyDown={key}
    >
      <div className={styles.cmpBefore}>
        <img src={assetUrl(before.src)} alt="" draggable={false} />
      </div>
      <div className={styles.cmpOverlay} />
      <div className={styles.cmpAfter}>
        <img src={assetUrl(after.src)} alt="" draggable={false} />
      </div>
      <span className={`${styles.cmpTag} ${styles.cmpLeft}`}>{beforeLabel}</span>
      <span className={`${styles.cmpTag} ${styles.cmpRight}`}>{afterLabel}</span>
      <span className={styles.cmpLine} aria-hidden="true" />
    </div>
  );
}
