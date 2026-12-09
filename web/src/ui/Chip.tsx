import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';
import styles from './Chip.module.css';

export type ChipTone = 'neutral' | 'teal' | 'amber' | 'red' | 'ok';
export interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  icon?: IconName;
  /** Makes the chip a button (a filter, a tag to remove). Without it the chip is only a label. */
  onClick?: () => void;
  selected?: boolean;
}

export function Chip({ children, tone = 'neutral', icon, onClick, selected }: ChipProps): ReactNode {
  const inner = (
    <>
      {icon ? <Icon name={icon} size={14} motion="pop" /> : null}
      {children}
    </>
  );
  const cls = cx(styles.chip, styles[tone], selected && styles.selected);
  return onClick ? (
    <button type="button" className={cx(cls, styles.press)} data-icon-scope="" aria-pressed={selected} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <span className={cls}>{inner}</span>
  );
}
