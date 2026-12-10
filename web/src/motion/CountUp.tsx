import type { ReactNode } from 'react';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { useCountUp } from './hooks.ts';
import styles from './CountUp.module.css';

export interface CountUpProps {
  value: number;
  /** How the number is written. Default: a whole number with thousands separators. */
  format?: (n: number) => string;
  ms?: number;
}
const whole = (n: number): string => Math.round(n).toLocaleString('en');

/** A number that runs up to its value. Screen readers get the final number at once, never the count. */
export function CountUp({ value, format = whole, ms }: CountUpProps): ReactNode {
  const shown = useCountUp(value, ms === undefined ? {} : { ms });
  return (
    <>
      <span className={styles.num} aria-hidden="true">
        {format(shown)}
      </span>
      <VisuallyHidden>{format(value)}</VisuallyHidden>
    </>
  );
}
