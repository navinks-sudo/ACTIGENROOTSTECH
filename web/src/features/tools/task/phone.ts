// Layout decisions for a phone that need the part's contents, not only its own style.
import type { Elem, TaskNode } from './parse.ts';
import { stacksOnPhone } from './style.ts';

const px = (v: string | undefined): number => (v && /^\d+(\.\d+)?px$/.test(v) ? parseFloat(v) : 0);
const PHONE = 320; // about what a card has to give on a 390 window

/** The width a part asks for: its own fixed width, or the widest thing it holds. */
function asks(n: TaskNode, depth = 0): number {
  if (typeof n === 'string' || depth > 3) return 0;
  const own = px(n.vars.width);
  return 'kids' in n ? Math.max(own, ...n.kids.map((k) => asks(k, depth + 1))) : own;
}
const total = (el: Elem): number => el.kids.reduce((s, k) => s + asks(k), 0);
const grows = (n: TaskNode): boolean => typeof n !== 'string' && /^[1-9]/.test(n.vars.flex ?? '');
const fixed = (n: TaskNode): boolean => typeof n !== 'string' && n.vars.flex?.startsWith('none') !== false && asks(n) >= 120 && !grows(n);

/** A row whose parts together ask for more width than a phone has (two 290px pictures side by side): on a phone it wraps. */
export const wrapsOnPhone = (el: Elem): boolean => el.words.includes('row') && el.kids.length > 1 && total(el) > PHONE;

/** A row with a picture of fixed width beside details that take the rest: on a phone the details go under the picture. */
export const columnOnPhone = (el: Elem): boolean =>
  el.words.includes('row') && !wrapsOnPhone(el) && el.kids.some(fixed) && el.kids.some(grows);

/** A grid with a side panel beside content, unequal parts, or parts that together ask for more than a phone has: it stacks. */
export const stacksOnPhoneGrid = (el: Elem): boolean => {
  const template = el.vars['grid-template-columns'];
  return template !== undefined && (stacksOnPhone(template) || total(el) > PHONE);
};
