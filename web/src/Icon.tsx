import { createElement, type ReactNode } from 'react';
import { ICONS } from './canvasIcons.ts';

export type IconName = keyof typeof ICONS;
const camel = (k: string): string => k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

/** The canvas icon set, drawn the way the canvas draws it (24 grid, round caps, 1.75 stroke). */
export function Icon({
  name,
  size = 18,
  sw = 1.75,
  className = '',
}: {
  name: string;
  size?: number;
  sw?: number;
  className?: string;
}): ReactNode {
  const els = ICONS[name];
  return (
    <svg
      className={`ic ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(els ?? []).map(([tag, at], i) =>
        createElement(tag, { key: i, ...Object.fromEntries(Object.entries(at).map(([k, v]) => [camel(k), v])) }),
      )}
    </svg>
  );
}
