import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { describeSeries, linePoints, nearestIndex, niceMax, pathOf } from './chart.ts';
import { ChartTable, ChartTip, type Row, type Tone } from './chartParts.tsx';
import { useInView } from './hooks.ts';
import styles from './TrendChart.module.css';

export interface TrendChartProps {
  data: readonly Row[];
  title: string;
  format?: (n: number) => string;
  tone?: Tone;
  /** Height of the plot in px. */
  height?: number;
}
const W = 600;
const plain = (n: number): string => n.toLocaleString('en');

/** A line chart with a hover crosshair. Pointer or arrow keys read one point at a time; the same numbers are in a table for screen readers. */
export function TrendChart({ data, title, format = plain, tone = 'teal', height = 180 }: TrendChartProps): ReactNode {
  const [ref, seen] = useInView<HTMLElement>();
  const [at, setAt] = useState<number | null>(null);
  const values = data.map((d) => d.value);
  const top = niceMax(Math.max(0, ...values));
  const pts = linePoints(values, { width: W, height, pad: 6 }, 0, top);
  const hit = at === null ? undefined : pts[at];
  const row = at === null ? undefined : data[at];
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(nearestIndex(e.clientX - r.left, r.width, data.length));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Escape') return setAt(null);
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      return setAt(e.key === 'Home' ? 0 : data.length - 1);
    }
    if (!step) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(data.length - 1, (at ?? (step > 0 ? -1 : data.length)) + step)));
  };
  return (
    <figure ref={ref} className={cx(styles.fig, seen && styles.in)} data-tone={tone}>
      <figcaption className={styles.title}>{title}</figcaption>
      {data.length === 0 ? (
        <p className={styles.empty}>No data yet</p>
      ) : (
        <>
          <div className={styles.frame} style={cssVars({ '--h': `${height}px` })}>
            <div className={styles.yaxis} aria-hidden="true">
              <span>{format(top)}</span>
              <span>{format(top / 2)}</span>
              <span>{format(0)}</span>
            </div>
            <div
              className={styles.plot}
              role="group"
              aria-label={`${title}. Use the left and right arrow keys to read each point.`}
              tabIndex={0}
              onPointerMove={move}
              onPointerLeave={() => setAt(null)}
              onKeyDown={key}
              onBlur={() => setAt(null)}
            >
              <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" aria-hidden="true">
                {[0, 0.5, 1].map((g) => (
                  <line key={g} x1={0} x2={W} y1={6 + (height - 12) * g} y2={6 + (height - 12) * g} className={styles.grid} />
                ))}
                <path d={pathOf(pts)} pathLength={1} className={styles.line} />
              </svg>
              {hit ? <span className={styles.cursor} style={cssVars({ '--x': `${(hit.x / W) * 100}%` })} /> : null}
              {hit ? (
                <span className={styles.dot} style={cssVars({ '--x': `${(hit.x / W) * 100}%`, '--y': `${(hit.y / height) * 100}%` })} />
              ) : null}
              <ChartTip x={((hit?.x ?? 0) / W) * 100} y={((hit?.y ?? 0) / height) * 100} show={hit !== undefined}>
                {row ? `${row.label}: ${format(row.value)}` : ''}
              </ChartTip>
            </div>
          </div>
          <div className={styles.xaxis} aria-hidden="true">
            <span>{data[0]?.label}</span>
            <span>{data[data.length - 1]?.label}</span>
          </div>
          <VisuallyHidden>
            <span aria-live="polite">{row ? `${row.label}: ${format(row.value)}` : ''}</span>
          </VisuallyHidden>
          <VisuallyHidden>{describeSeries(title, values, format)}</VisuallyHidden>
          <ChartTable caption={title} head={['Point', 'Value']} rows={data.map((d) => [d.label, format(d.value)])} />
        </>
      )}
    </figure>
  );
}
