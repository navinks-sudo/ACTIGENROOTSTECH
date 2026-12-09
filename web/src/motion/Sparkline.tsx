import { useState, type PointerEvent, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { ChartTip, type Tone } from './chartParts.tsx';
import { describeSeries, linePoints, nearestIndex, pathOf } from './chart.ts';
import { useInView } from './hooks.ts';
import styles from './Sparkline.module.css';

export interface SparklineProps {
  values: readonly number[];
  /** What the numbers are (read out by screen readers, with the range and the latest value). */
  label: string;
  format?: (n: number) => string;
  tone?: Tone;
  width?: number;
  height?: number;
}
const plain = (n: number): string => n.toLocaleString('en');

/** A tiny trend line that draws itself in. Hover shows the value at that point. */
export function Sparkline({ values, label, format = plain, tone = 'teal', width = 120, height = 36 }: SparklineProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const pts = linePoints(values, { width, height, pad: 3 });
  const line = pathOf(pts);
  const last = pts[pts.length - 1];
  const hit = at === null ? undefined : pts[at];
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(nearestIndex(e.clientX - r.left, r.width, values.length));
  };
  return (
    <div
      ref={ref}
      className={cx(styles.box, seen && styles.in)}
      data-tone={tone}
      role="img"
      aria-label={describeSeries(label, values, format)}
      style={cssVars({ '--w': `${width}px`, '--h': `${height}px` })}
      onPointerMove={move}
      onPointerLeave={() => setAt(null)}
    >
      {values.length === 0 ? (
        <span className={styles.empty}>No data yet</span>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
          <path d={`${line} L${last?.x ?? 0} ${height} L${pts[0]?.x ?? 0} ${height}Z`} className={styles.area} />
          <path d={line} pathLength={1} className={styles.line} />
          {(hit ?? last) ? <circle cx={(hit ?? last)?.x} cy={(hit ?? last)?.y} r={hit ? 3.5 : 2.5} className={styles.dot} /> : null}
        </svg>
      )}
      <ChartTip x={((hit?.x ?? 0) / width) * 100} y={((hit?.y ?? 0) / height) * 100} show={hit !== undefined}>
        {at === null ? '' : format(values[at] ?? 0)}
      </ChartTip>
    </div>
  );
}
