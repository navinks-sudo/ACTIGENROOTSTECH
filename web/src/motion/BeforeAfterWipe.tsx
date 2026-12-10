import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { duration } from './tokens.ts';
import { useCountUp, useInView } from './hooks.ts';
import styles from './BeforeAfterWipe.module.css';

export interface BeforeAfterWipeProps {
  before: string;
  after: string;
  /** Describes the picture itself (both versions show the same thing). */
  alt: string;
  beforeLabel?: string;
  afterLabel?: string;
  /** Where the divider rests, 0 to 100 (percent of the width from the left). */
  initial?: number;
}

/** Two versions of a picture with a divider you drag, or move with the arrow keys. The "after" wipes in once when it comes into view. */
export function BeforeAfterWipe({
  before,
  after,
  alt,
  beforeLabel = 'Before',
  afterLabel = 'After',
  initial = 50,
}: BeforeAfterWipeProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [mine, setMine] = useState<number | null>(null);
  const intro = useCountUp(seen ? initial : 100, { from: 100, ms: duration.hero * 1.6 });
  const pos = Math.max(0, Math.min(100, mine ?? intro));
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
    if (e.key === 'Home') return setMine(0);
    if (e.key === 'End') return setMine(100);
    if (!d) return;
    e.preventDefault();
    setMine(Math.max(0, Math.min(100, pos + d)));
  };
  return (
    <div
      ref={ref}
      className={styles.wipe}
      role="slider"
      tabIndex={0}
      aria-label={`${alt}. Move the divider to compare ${beforeLabel.toLowerCase()} and ${afterLabel.toLowerCase()}.`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${Math.round(100 - pos)} percent ${afterLabel.toLowerCase()}`}
      style={cssVars({ '--pos': `${pos}%` })}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setMine(at(e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setMine(at(e));
      }}
      onKeyDown={key}
    >
      <img className={styles.img} src={before} alt="" draggable={false} />
      <img className={`${styles.img} ${styles.after}`} src={after} alt="" draggable={false} />
      <span className={`${styles.tag} ${styles.left}`}>{beforeLabel}</span>
      <span className={`${styles.tag} ${styles.right}`}>{afterLabel}</span>
      <span className={styles.line} aria-hidden="true">
        <span className={styles.grip} />
      </span>
    </div>
  );
}
