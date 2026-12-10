import { createElement, type ReactNode } from 'react';
import { ICONS, type IconName } from '../canvasIcons.ts';
import styles from './Icon.module.css';

export type { IconName };
/** What the icon does. "draw" plays once when it appears (the check mark on success). The rest play when the button, card or row around it (marked data-icon-scope) is hovered, focused or pressed. */
export type IconMotion = 'none' | 'draw' | 'nudge' | 'tilt' | 'spin' | 'pop';

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  motion?: IconMotion;
  /** Gives the icon a spoken name. Without it the icon is decoration and is hidden from screen readers. */
  label?: string;
}

const camel = (k: string): string => k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

/** The ACTIGEN icon set: 24 grid, round caps, 1.75 stroke. The name is a union type, so a wrong name does not compile. */
export function Icon({ name, size = 18, strokeWidth = 1.75, motion = 'none', label }: IconProps): ReactNode {
  const shapes = ICONS[name] ?? [];
  return (
    <svg
      className={styles.icon}
      data-motion={motion}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {shapes.map(([tag, attrs], i) =>
        createElement(tag, { key: i, pathLength: 1, ...Object.fromEntries(Object.entries(attrs).map(([k, v]) => [camel(k), v])) }),
      )}
    </svg>
  );
}
