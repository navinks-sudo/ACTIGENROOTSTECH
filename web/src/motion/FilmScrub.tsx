import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import styles from './FilmScrub.module.css';

export interface FilmScrubProps {
  /** Pictures taken along the film, in order. */
  frames: readonly string[];
  label: string;
  durationSec?: number;
}
const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Move across a film's picture to look through it. Arrow keys do the same. Shows the time under the pointer. */
export function FilmScrub({ frames, label, durationSec }: FilmScrubProps): ReactNode {
  const [i, setI] = useState(0);
  const [warm, setWarm] = useState(false);
  const last = frames.length - 1;
  // load all the pictures the first time the pointer or keyboard arrives, so scrubbing does not flicker
  useEffect(() => {
    if (warm) for (const src of frames) new Image().src = src;
  }, [warm, frames]);
  const text = (n: number): string =>
    durationSec === undefined || last < 1 ? `Frame ${n + 1} of ${frames.length}` : clock((n / last) * durationSec);
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    setI(Math.max(0, Math.min(last, Math.floor(((e.clientX - r.left) / r.width) * frames.length))));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setI((n) => Math.max(0, Math.min(last, n + d)));
  };
  if (frames.length === 0) return <p className={styles.empty}>No pictures from this film yet.</p>;
  return (
    <div
      className={styles.film}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={i}
      aria-valuetext={text(i)}
      style={cssVars({ '--at': last < 1 ? 0 : i / last })}
      onPointerEnter={() => setWarm(true)}
      onFocus={() => setWarm(true)}
      onPointerMove={move}
      onKeyDown={key}
    >
      <img className={styles.img} src={frames[i]} alt="" draggable={false} />
      <span className={styles.time} aria-hidden="true">
        {text(i)}
      </span>
      <span className={styles.bar} aria-hidden="true">
        <span className={styles.fill} />
      </span>
    </div>
  );
}
