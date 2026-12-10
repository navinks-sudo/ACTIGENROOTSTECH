import type { CSSProperties } from 'react';

/** A style that only sets CSS custom properties: the one use of the style attribute this project allows (a value that changes while the page runs). */
export const cssVars = (vars: Record<`--${string}`, string | number>): CSSProperties => vars;
