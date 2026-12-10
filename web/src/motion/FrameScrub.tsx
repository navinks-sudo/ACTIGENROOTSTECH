import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { frameIndex } from './frameIndex.ts';
import styles from './FrameScrub.module.css';

export interface FrameScrubProps {
  /** Pictures in order. Each is a real picture from the person's own files. */
  frames: readonly string[];
  /** Where the pointer is across the card around it, 0 to 1 (null: not over it). The picture and the playhead follow it. */
  at: number | null;
  width?: number;
  height?: number;
}

/** A small window that flips through pictures as the pointer moves across the card around it, with a playhead line. The first picture shows when the pointer is away. */
export function FrameScrub({ frames, at, width = 104, height = 44 }: FrameScrubProps): ReactNode {
  const on = at === null ? 0 : frameIndex(at, frames.length);
  if (frames.length === 0) return null;
  return (
    <div className={styles.win} style={cssVars({ '--w': `${width}px`, '--h': `${height}px`, '--u': at ?? 0 })} aria-hidden="true">
      {frames.map((src, i) => (
        <img key={src} className={cx(styles.img, i === on && styles.on)} src={src} alt="" loading="lazy" draggable={false} />
      ))}
      <i className={styles.head} />
    </div>
  );
}
