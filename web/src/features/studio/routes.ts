import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { match } from '../../router.tsx';

/** Every Studio page gets the parts of its address by name (for example the project's id). */
export type StudioParams = Record<string, string>;
type Page = LazyExoticComponent<ComponentType<{ params: StudioParams }>>;

export interface StudioRoute {
  pattern: string;
  /** The canvas board this page is built from. */
  board: string;
  Page: Page;
}

const projects = lazy(() => import('./projects/ProjectsPage.tsx').then((m) => ({ default: m.ProjectsPage })));

/** The Studio's own addresses. One row per page; the page code loads only when its address is opened. */
export const STUDIO_ROUTES: StudioRoute[] = [{ pattern: '/studio/projects', board: 'S5-01', Page: projects }];

export function matchStudio(path: string): { route: StudioRoute; params: StudioParams } | null {
  for (const route of STUDIO_ROUTES) {
    const params = match(route.pattern, path);
    if (params) return { route, params };
  }
  return null;
}
/** True for an address that belongs to the Studio. Light on purpose: the app asks this on every page. */
export const isStudioPath = (path: string): boolean => matchStudio(path) !== null;
