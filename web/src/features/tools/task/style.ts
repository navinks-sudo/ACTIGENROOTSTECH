// Turns the style text of a canvas board into typed style variables. Only the properties in STYLE_PROPS are kept: each one reaches the page
// as a CSS custom property (--v-<name>) plus a word in data-v, and Task.module.css applies it. Nothing else is ever written to a style attribute.
import type { CSSProperties } from 'react';
import { cssVars } from '../../../ui/cssVars.ts';

export const STYLE_PROPS = [
  'align-items',
  'align-self',
  'aspect-ratio',
  'background',
  'backdrop-filter',
  'border',
  'border-bottom',
  'border-color',
  'border-left',
  'border-radius',
  'border-top',
  'bottom',
  'box-shadow',
  'box-sizing',
  'clip-path',
  'color',
  'display',
  'fill',
  'filter',
  'flex',
  'flex-direction',
  'flex-wrap',
  'font',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'gap',
  'grid-template-columns',
  'grid-template-rows',
  'height',
  'inset',
  'justify-content',
  'left',
  'letter-spacing',
  'line-height',
  'margin',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'margin-top',
  'max-width',
  'min-height',
  'min-width',
  'object-fit',
  'object-position',
  'opacity',
  'overflow',
  'padding',
  'padding-bottom',
  'padding-left',
  'padding-top',
  'position',
  'right',
  'text-align',
  'text-overflow',
  'text-shadow',
  'text-transform',
  'top',
  'transform',
  'transform-origin',
  'white-space',
  'width',
  'z-index',
] as const;
export type StyleProp = (typeof STYLE_PROPS)[number];
export type Vars = Partial<Record<StyleProp, string>>;

const KNOWN: ReadonlySet<string> = new Set(STYLE_PROPS);
const isProp = (name: string): name is StyleProp => KNOWN.has(name);
/** The same rule, written twice by the canvas (the prefixed copy of backdrop-filter). Not needed: the plain one works in every browser we serve. */
const REDUNDANT: ReadonlySet<string> = new Set(['-webkit-backdrop-filter']);
const ASSET = /^[A-Za-z0-9_-]{1,60}\.(webp|png|jpg)$/;
export const assetUrl = (name: string): string => `/api/sample-assets/${name}`;
export const isAsset = (name: string): boolean => ASSET.test(name);

/** Splits a style text at the semicolons that are not inside brackets (a colour or a url can hold one). */
function declarations(css: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of css) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ';' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

export interface ReadStyle {
  vars: Vars;
  /** Declarations that were not kept, so a test can show that no board loses anything it draws. */
  dropped: string[];
}

/** Reads one style text. A value that could run something, or that points at anything but a sample picture, is dropped. */
export function readStyle(css: string): ReadStyle {
  const vars: Vars = {};
  const dropped: string[] = [];
  for (const part of declarations(css)) {
    const at = part.indexOf(':');
    if (at < 1) continue;
    const name = part.slice(0, at).trim();
    let value = part.slice(at + 1).trim();
    if (REDUNDANT.has(name)) continue;
    if (!isProp(name) || /expression\(|javascript:|@import/i.test(value)) {
      dropped.push(name);
      continue;
    }
    let ok = true;
    if (value.includes('url(')) {
      value = value.replace(/url\(([^)]*)\)/g, (_m, u: string) => {
        const file = u.replace(/['"]/g, '').trim();
        if (!isAsset(file)) ok = false;
        return `url(${assetUrl(file)})`;
      });
    }
    if (!ok) {
      dropped.push(name);
      continue;
    }
    vars[name] = value;
  }
  return { vars, dropped };
}

/** What goes on the element: the custom properties, and the list of which ones are set (the style sheet applies each by that word). */
export function varsOf(vars: Vars): { style: CSSProperties | undefined; data: string | undefined } {
  const names = Object.keys(vars);
  if (names.length === 0) return { style: undefined, data: undefined };
  const out: Record<`--${string}`, string> = {};
  for (const [k, v] of Object.entries(vars)) out[`--v-${k}`] = v;
  return { style: cssVars(out), data: names.join(' ') };
}

/** A grid with a side panel of 150px or more (or one that sizes itself to its content) beside the content, or two unequal parts: on a phone it stacks. Equal minmax(0,1fr) columns and small fixed ones stay as drawn. */
export function stacksOnPhone(template: string | undefined): boolean {
  if (!template) return false;
  const tracks = template.trim().split(/\s+(?![^(]*\))/);
  if (tracks.some((t) => t === 'auto' || (/^\d+(\.\d+)?px$/.test(t) && parseFloat(t) >= 150))) return true;
  // plain 1fr columns grow with what they hold (a picture pair, a title and a long badge): they stack. minmax(0,1fr) columns are made to shrink, so they stay.
  if (tracks.length >= 2 && tracks.every((t) => t === '1fr')) return true;
  const parts = tracks.map((t) => /^(\d+(?:\.\d+)?)fr$/.exec(t)?.[1]);
  return parts.length >= 2 && parts.every((p) => p !== undefined) && new Set(parts).size > 1;
}
