import type { ReactNode } from 'react';
import { cssVars } from '../../../ui/cssVars.ts';
import type { MapBlock } from '../types.ts';
import { SureChip } from './parts.tsx';
import styles from '../Sample.module.css';

/** A sketch, not a real map: two rough shores, the places as numbered pins, and the journey as a dashed line. Every place is also in the list below. */
export function MapView({ b }: { b: MapBlock }): ReactNode {
  const at = new Map(b.points.map((p) => [p.label, p]));
  const route = (b.route ?? []).flatMap((l) => {
    const p = at.get(l);
    return p ? [`${p.x},${p.y * 0.6}`] : [];
  });
  return (
    <div className={styles.stack}>
      <div className={styles.map} role="group" aria-label="Sketch map. Not to scale. The places are listed below.">
        <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.land} d="M0 0 H34 C32 10 36 18 30 28 C26 38 28 48 22 60 H0 Z" />
          <path className={styles.land} d="M62 0 H100 V60 H70 C74 44 66 38 70 26 C72 16 60 10 62 0 Z" />
          {route.length > 1 ? <polyline className={styles.route} points={route.join(' ')} /> : null}
        </svg>
        {b.points.map((p, i) => (
          <span
            key={p.label}
            className={styles.pin}
            data-side={p.x > 60 ? 'left' : 'right'}
            style={cssVars({ '--x': `${p.x}%`, '--y': `${p.y}%` })}
          >
            <i>{i + 1}</i>
            <b>{p.label}</b>
          </span>
        ))}
      </div>
      <ol className={styles.events}>
        {b.points.map((p) => (
          <li key={p.label}>
            <b className={styles.year}>{p.year}</b>
            <span className={styles.stack}>
              <span className={styles.title}>{p.label}</span>
              <span className={styles.small}>{p.detail}</span>
              {p.sure ? <SureChip sure={p.sure} /> : null}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.small}>Sketch map, not to scale. The pins show where the records place the family, not exact spots.</p>
    </div>
  );
}
