import { Children, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { useInView } from './hooks.ts';
import { staggerDelay } from './tokens.ts';
import styles from './Reveal.module.css';

export interface RevealProps {
  children: ReactNode;
  /** Wait this many ms after it comes into view. */
  delay?: number;
  as?: 'div' | 'li' | 'section' | 'span';
  className?: string;
}

/** Fades and lifts its content in when it scrolls into view. With reduced motion it is simply there. */
export function Reveal({ children, delay = 0, as: Tag = 'div', className }: RevealProps): ReactNode {
  const [ref, seen] = useInView<HTMLElement>();
  return (
    <Tag ref={ref} className={cx(styles.reveal, seen && styles.in, className)} style={cssVars({ '--delay': `${delay}ms` })}>
      {children}
    </Tag>
  );
}

/** Reveals each child a beat after the one before it. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }): ReactNode {
  return (
    <>
      {Children.toArray(children).map((child, i) => (
        <Reveal key={i} delay={staggerDelay(i)} className={className}>
          {child}
        </Reveal>
      ))}
    </>
  );
}
