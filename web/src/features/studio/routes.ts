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

const tool = lazy(() => import('./feature/pages.tsx').then((m) => ({ default: m.ToolPage })));
const toolAs = lazy(() => import('./feature/pages.tsx').then((m) => ({ default: m.RolePage })));

const project = lazy(() => import('./projects/ProjectPage.tsx').then((m) => ({ default: m.ProjectPage })));
const compare = lazy(() => import('./projects/ComparePage.tsx').then((m) => ({ default: m.ComparePage })));
const review = lazy(() => import('./review/ReviewPage.tsx').then((m) => ({ default: m.ReviewPage })));
const workflows = lazy(() => import('./workflows/WorkflowsPage.tsx').then((m) => ({ default: m.WorkflowsPage })));
const reading = lazy(() => import('./reading/ReadingPage.tsx').then((m) => ({ default: m.ReadingPage })));

/** The Studio's own addresses. One row per page; the page code loads only when its address is opened. */
export const STUDIO_ROUTES: StudioRoute[] = [
  { pattern: '/studio/projects', board: 'S5-01', Page: projects },
  { pattern: '/studio/projects/:id', board: 'S5-02', Page: project },
  { pattern: '/studio/projects/:id/compare', board: 'S5-02', Page: compare },
  { pattern: '/studio/review', board: 'S5-10', Page: review },
  { pattern: '/studio/workflows', board: 'S5-11', Page: workflows },
  { pattern: '/studio/files/:id/read', board: 'S5-08', Page: reading },
  { pattern: '/studio/tools/:n', board: 'S12', Page: tool },
  { pattern: '/studio/tools/:n/as/:role', board: 'S13', Page: toolAs },
];

export function matchStudio(path: string): { route: StudioRoute; params: StudioParams } | null {
  for (const route of STUDIO_ROUTES) {
    const params = match(route.pattern, path);
    if (params) return { route, params };
  }
  return null;
}
/** True for an address that belongs to the Studio. Light on purpose: the app asks this on every page. */
export const isStudioPath = (path: string): boolean => matchStudio(path) !== null;
