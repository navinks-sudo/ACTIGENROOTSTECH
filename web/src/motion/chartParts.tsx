import type { ReactNode } from 'react';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { cssVars } from '../ui/cssVars.ts';
import styles from './chartParts.module.css';

export type Tone = 'teal' | 'ok' | 'amber' | 'red' | 'blue';

export interface Row {
  label: string;
  value: number;
}

/** The numbers behind a chart as a real table, for screen readers (and for anyone who prefers numbers). */
export function ChartTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: readonly [string, string];
  rows: readonly (readonly [string, string])[];
}): ReactNode {
  return (
    <VisuallyHidden as="div">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{head[0]}</th>
            <th scope="col">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i}>
              <th scope="row">{a}</th>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </VisuallyHidden>
  );
}

/** The small label that follows the pointer or the keyboard. x and y are percentages of the chart's box. */
export function ChartTip({ x, y, show, children }: { x: number; y: number; show: boolean; children: ReactNode }): ReactNode {
  return (
    <div className={styles.tip} data-show={show} aria-hidden="true" style={cssVars({ '--x': `${x}%`, '--y': `${y}%` })}>
      {children}
    </div>
  );
}
