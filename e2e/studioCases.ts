// The Studio pages the browser run opens: one row per board. `roles` are who walks to it; `deniedFor` are roles for which the page must say no plainly.
import type { Browser } from './cdp.ts';

export type StudioRole = 'Admin' | 'Operator' | 'Checker' | 'Viewer';
export interface StudioCase {
  board: string;
  path: string;
  roles: StudioRole[];
  deniedFor?: StudioRole[];
  /** Extra things to check on this page. */
  check?: (b: Browser, role: StudioRole) => Promise<void>;
}
const ALL: StudioRole[] = ['Admin', 'Operator', 'Checker', 'Viewer'];

export const STUDIO_CASES: StudioCase[] = [{ board: 'S5-01', path: '/studio/projects', roles: ALL }];
