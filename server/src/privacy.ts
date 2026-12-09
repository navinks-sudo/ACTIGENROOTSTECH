import type { App } from './context.ts';
import type { Actor } from './authz.ts';
import { limitFor } from './limits.ts';

export interface PersonFacts {
  born: string;
  died: string;
  deceased: number;
  minor: number;
  opened: number;
}
const yearOf = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
/**
 * A person is treated as living (private) unless there is a reason to think not: no death date and born in the last 100 years, or birth unknown.
 * Anyone under 18 is private either way. The Admin can open one person at a time (finding 16: an unticked living person is still private).
 */
export function isPrivate(app: App, p: PersonFacts, atYear = new Date(app.clock()).getUTCFullYear()): boolean {
  if (p.opened) return false;
  const born = yearOf(p.born);
  const years = limitFor(app, null, 'privacy.living_years', 100);
  const minorAge = limitFor(app, null, 'privacy.minor_age', 18);
  if (p.minor || (born !== null && atYear - born < minorAge && !p.died)) return true;
  if (p.deceased || yearOf(p.died) !== null) return false;
  return born === null || atYear - born < years;
}
/** The roles that see the masked version of a private person. The list is a setting, not code. */
export function hidesLiving(app: App, a: Actor): boolean {
  const raw = app.db.one<{ value: string }>("SELECT value FROM settings WHERE key='privacy.hide_living_from'")?.value;
  const roles: string[] = raw ? JSON.parse(raw) : ['Operator', 'Checker', 'Viewer', 'Guest', 'Support'];
  return roles.includes(a.baseRole);
}
export const LIVING_NAME = 'Living person';
