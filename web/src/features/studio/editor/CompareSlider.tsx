import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../../../ui/cssVars.ts';
import styles from './editor.module.css';

/** The original picture and its enhanced look in one frame, with a divider you drag or move with the arrow keys. Only used where a second picture exists (a labelled sample). */
export function CompareSlider({ src, alt, width }: { src: string; alt: string; width: string }): ReactNode {
  const [pos, setPos] = useState(50);
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' ? 4 : e.key === 'ArrowLeft' ? -4 : 0;
    if (e.key === 'Home') return setPos(0);
    if (e.key === 'End') return setPos(100);
    if (!d) return;
    e.preventDefault();
    setPos((p) => Math.max(0, Math.min(100, p + d)));
  };
  return (
    <div
      className={styles.wipe}
      role="slider"
      tabIndex={0}
      aria-label={`${alt}. Move the divider to compare the original and the enhanced look.`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`Original on the left of ${Math.round(pos)} percent`}
      style={cssVars({ '--pos': `${pos}%`, '--w': width })}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setPos(at(e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setPos(at(e));
      }}
      onKeyDown={key}
    >
      <img className={styles.wipeBase} src={src} alt="" draggable={false} />
      <img className={`${styles.wipeBase} ${styles.after} ${styles.tuned}`} src={src} alt="" draggable={false} />
      <span className={styles.handle} aria-hidden="true" />
      <span className={`${styles.tag} ${styles.tagL}`}>Original</span>
      <span className={`${styles.tag} ${styles.tagR}`}>Enhanced (sample preview)</span>
    </div>
  );
}
