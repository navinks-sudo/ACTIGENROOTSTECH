import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { staggerDelay } from './tokens.ts';
import { niceMax } from './chart.ts';
import type { Row, Tone } from './chartParts.tsx';
import { useInView } from './hooks.ts';
import styles from './BarChart.module.css';

export interface BarChartProps {
  data: readonly Row[];
  title: string;
  /** Written after each number, for example " files". */
  unit?: string;
  format?: (n: number) => string;
  tone?: Tone;
  /** Height of the bars area in px. */
  height?: number;
}
const plain = (n: number): string => n.toLocaleString('en');

/** Bars that grow up from the base one after another. Each bar names itself to a screen reader, shows its number on hover or focus, and can be reached with Tab. */
export function BarChart({ data, title, unit = '', format = plain, tone = 'teal', height = 140 }: BarChartProps): ReactNode {
  const [ref, seen] = useInView<HTMLElement>();
  const top = niceMax(Math.max(0, ...data.map((d) => d.value)));
  return (
    <figure ref={ref} className={cx(styles.fig, seen && styles.in)} data-tone={tone}>
      <figcaption className={styles.title}>{title}</figcaption>
      {data.length === 0 ? (
        <p className={styles.empty}>No data yet</p>
      ) : (
        <div className={styles.plot} style={cssVars({ '--h': `${height}px` })}>
          {data.map((d, i) => (
            <div
              key={`${d.label}-${i}`}
              className={styles.col}
              tabIndex={0}
              role="img"
              aria-label={`${d.label}: ${format(d.value)}${unit}`}
              style={cssVars({ '--v': Math.max(0, d.value) / top, '--delay': `${staggerDelay(i)}ms` })}
            >
              <span className={styles.track}>
                <span className={styles.bar} />
                <span className={styles.tip} aria-hidden="true">
                  {format(d.value)}
                  {unit}
                </span>
              </span>
              <span className={styles.lab} aria-hidden="true">
                {d.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}
