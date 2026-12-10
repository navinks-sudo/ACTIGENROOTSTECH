import type { ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { useInView } from './hooks.ts';
import styles from './MarkLine.module.css';

export interface Mark {
  id: string;
  /** Where the dot sits along the line, 0 to 100. */
  pct: number;
  /** The words on the tag over the marker, for example the year. */
  tag: string;
  /** A date that is only "about": drawn in amber. */
  uncertain?: boolean;
}
export interface MarkLineProps {
  marks: readonly Mark[];
  /** Which mark the marker is on (the pointer is near it). Left out, the marker rests on the first uncertain mark, else the last. */
  active?: number | null;
  /** The same facts in words, for screen readers. */
  label: string;
}

/** A small timeline of dots. While the card around it (marked data-icon-scope) is hovered or focused, a marker with a tag snaps to the dot nearest the pointer. */
export function MarkLine({ marks, active = null, label }: MarkLineProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  if (marks.length === 0) return null;
  const rest = Math.max(
    0,
    marks.findIndex((m) => m.uncertain),
  );
  const on = marks[active ?? rest] ?? marks[0];
  return (
    <div ref={ref} className={cx(styles.line, seen && styles.in)} role="img" aria-label={label}>
      {marks.map((m, i) => (
        <i
          key={m.id}
          className={cx(styles.dot, m.uncertain && styles.warn, active === i && styles.near)}
          style={cssVars({ '--x': m.pct, '--i': i })}
        />
      ))}
      {on ? (
        <>
          <b className={styles.marker} style={cssVars({ '--x': on.pct })} />
          <span className={styles.tag} style={cssVars({ '--x': on.pct })}>
            {on.tag}
          </span>
        </>
      ) : null}
    </div>
  );
}
