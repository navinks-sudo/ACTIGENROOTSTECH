import type { ReactNode } from 'react';
import { Link } from '../router.tsx';
import { cx } from './cx.ts';
import styles from './Card.module.css';

export interface CardProps {
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'li';
  className?: string;
}
/** A plain card: surface, border, round corners. Nothing happens on hover, because nothing on it is pressable. */
export function Card({ children, as: Tag = 'div', className }: CardProps): ReactNode {
  return <Tag className={cx(styles.card, className)}>{children}</Tag>;
}

/** A card that is one link: lifts on hover, sinks on press, shows a focus ring. */
export function CardLink({
  to,
  children,
  className,
  force,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  force?: 'hover' | 'pressed' | 'focus';
}): ReactNode {
  return (
    <Link to={to} className={cx(styles.card, styles.link, className)} data-icon-scope="" data-force={force}>
      {children}
    </Link>
  );
}
