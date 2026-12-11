import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../../ui/cssVars.ts';
import styles from './Compare.module.css';

/** A box on the picture, in percent of its width and height. */
export interface Mark {
  id: string;
  top: number;
  left: number;
  width: number;
  height: number;
  tone: 'unsure' | 'ink' | 'pin' | 'line';
  label?: string;
}

export interface CompareProps {
  before: string;
  /** The cleaned copy. Left out, the picture is shown on its own (no handle). */
  after: string | null;
  alt: string;
  beforeLabel?: string;
  afterLabel?: string;
  marks?: readonly Mark[];
}

const clamp = (n: number): number => Math.max(0, Math.min(100, n));

/** The original and a cleaned copy on top of each other with a handle to drag (arrow keys, Home and End work too). Marks sit on the picture, so they stay in place while the handle moves. */
export function Compare({ before, after, alt, beforeLabel = 'Original', afterLabel = 'Cleaned', marks = [] }: CompareProps): ReactNode {
  const [pos, setPos] = useState(50);
  const [ratio, setRatio] = useState(1.4);
  // A new cleaned copy sweeps in once from the right edge to the middle, so the eye sees what changed. Instant with reduced motion (--m).
  const [sweep, setSweep] = useState(false);
  useEffect(() => {
    if (after === null) return;
    setSweep(false);
    setPos(100);
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setSweep(true);
        setPos(50);
      }),
    );
    return () => cancelAnimationFrame(id);
  }, [after]);
  const at = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return clamp(((e.clientX - r.left) / r.width) * 100);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5 : 0;
    if (e.key === 'Home') return setPos(0);
    if (e.key === 'End') return setPos(100);
    if (!d) return;
    e.preventDefault();
    setPos((p) => clamp(p + d));
  };
  const fit = (e: { currentTarget: HTMLImageElement }): void => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (w > 0 && h > 0) setRatio(w / h);
  };
  const boxes = marks.map((m) => (
    <span
      key={m.id}
      className={styles.mark}
      data-tone={m.tone}
      style={cssVars({ '--t': `${m.top}%`, '--l': `${m.left}%`, '--w': `${m.width}%`, '--h': `${m.height}%` })}
    >
      {m.label ? <span className={styles.markLabel}>{m.label}</span> : null}
    </span>
  ));
  if (after === null)
    return (
      <div className={styles.frame} style={cssVars({ '--ratio': ratio })}>
        <img className={styles.img} src={before} alt={alt} onLoad={fit} />
        {boxes}
      </div>
    );
  // the labels sit in a row under the picture, so they never cover the photo's own marks or numbers
  return (
    <figure className={styles.fig}>
      <div
        className={styles.frame}
        data-compare=""
        data-sweep={sweep ? '' : undefined}
        onTransitionEnd={() => setSweep(false)}
        role="slider"
        tabIndex={0}
        aria-label={`${alt}. Move the handle to compare the ${beforeLabel.toLowerCase()} and the ${afterLabel.toLowerCase()}.`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={`${Math.round(100 - pos)} percent ${afterLabel.toLowerCase()}`}
        style={cssVars({ '--ratio': ratio, '--pos': `${pos}%` })}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setSweep(false);
          setPos(at(e));
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setPos(at(e));
        }}
        onKeyDown={key}
      >
        <img className={styles.img} src={before} alt="" draggable={false} onLoad={fit} />
        <img className={`${styles.img} ${styles.after}`} src={after} alt="" draggable={false} />
        {boxes}
        <span className={styles.line} aria-hidden="true">
          <span className={styles.grip} />
        </span>
      </div>
      <figcaption className={styles.caption} aria-hidden="true">
        <span>{beforeLabel}</span>
        <span>{afterLabel}</span>
      </figcaption>
    </figure>
  );
}
