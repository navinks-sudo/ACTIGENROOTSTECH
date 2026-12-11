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
const peopleIntake = lazy(() => import('./people/IntakePage.tsx').then((m) => ({ default: m.IntakePage })));
const people = lazy(() => import('./people/PeoplePage.tsx').then((m) => ({ default: m.PeoplePage })));
const reports = lazy(() => import('./reports/ReportsPage.tsx').then((m) => ({ default: m.ReportsPage })));
const toolsPage = lazy(() => import('./files/ToolCatalog.tsx').then((m) => ({ default: m.ToolsPage })));
const filesPage = lazy(() => import('./files/FilesPage.tsx').then((m) => ({ default: m.FilesPage })));
const batchFiles = lazy(() => import('./files/BatchFilesPage.tsx').then((m) => ({ default: m.BatchFilesPage })));
const connections = lazy(() => import('./connections/ConnectionsPage.tsx').then((m) => ({ default: m.ConnectionsPage })));
const intake = lazy(() => import('./intake/IntakePage.tsx').then((m) => ({ default: m.IntakePage })));
const batch = lazy(() => import('./batches/BatchPage.tsx').then((m) => ({ default: m.BatchPage })));
const checks = lazy(() => import('./checks/ChecksPage.tsx').then((m) => ({ default: m.ChecksPage })));
const editor = (name: 'PageSlider' | 'PageSide' | 'PageHistory' | 'StoneSlider' | 'StoneSide' | 'StoneHistory') =>
  lazy(() => import('./editor/pages.tsx').then((m) => ({ default: m[name] })));
const claims = lazy(() => import('./catalogue/ClaimsPage.tsx').then((m) => ({ default: m.ClaimsPage })));
const rules = lazy(() => import('./catalogue/RulesPage.tsx').then((m) => ({ default: m.RulesPage })));
const score = lazy(() => import('./measure/ScorePage.tsx').then((m) => ({ default: m.ScorePage })));
const measure = lazy(() => import('./measure/MeasurementsPage.tsx').then((m) => ({ default: m.MeasurementsPage })));
const audioJobs = lazy(() => import('../audio/JobsPage.tsx').then((m) => ({ default: m.AudioJobsPage })));
const audio = lazy(() => import('./media/pages.tsx').then((m) => ({ default: m.AudioPage })));
const video = lazy(() => import('./media/pages.tsx').then((m) => ({ default: m.VideoPage })));
const stones = lazy(() => import('./stones/StonesPage.tsx').then((m) => ({ default: m.StonesPage })));
const transcription = lazy(() => import('./stones/TranscriptionPage.tsx').then((m) => ({ default: m.TranscriptionPage })));
const evidence = lazy(() => import('./research/EvidencePage.tsx').then((m) => ({ default: m.EvidencePage })));
const merge = lazy(() => import('./research/MergePage.tsx').then((m) => ({ default: m.MergePage })));
const proof = lazy(() => import('./research/ProofPage.tsx').then((m) => ({ default: m.ProofPage })));
const researchList = lazy(() => import('./research/ResearchListPage.tsx').then((m) => ({ default: m.ResearchListPage })));
const researchProject = lazy(() => import('./research/ProjectPage.tsx').then((m) => ({ default: m.ProjectPage })));
const help = lazy(() => import('./help/StudioHelp.tsx').then((m) => ({ default: m.StudioHelp })));
const album = lazy(() => import('./files/AlbumPage.tsx').then((m) => ({ default: m.AlbumPage })));
const reading = lazy(() => import('./reading/ReadingPage.tsx').then((m) => ({ default: m.ReadingPage })));

/** The Studio's own addresses. One row per page; the page code loads only when its address is opened. */
export const STUDIO_ROUTES: StudioRoute[] = [
  { pattern: '/studio/projects', board: 'S5-01', Page: projects },
  { pattern: '/studio/projects/:id', board: 'S5-02', Page: project },
  { pattern: '/studio/projects/:id/compare', board: 'S5-02', Page: compare },
  { pattern: '/studio/projects/:id/stones', board: 'S5-18', Page: stones },
  { pattern: '/studio/projects/:id/:tab', board: 'S5-02', Page: project },
  { pattern: '/studio/people', board: 'S5-13', Page: people },
  { pattern: '/studio/people/merge', board: 'S5-22', Page: merge },
  { pattern: '/studio/people/add', board: 'none', Page: peopleIntake },
  { pattern: '/studio/people/:id/evidence', board: 'S5-21', Page: evidence },
  { pattern: '/studio/people/:id/proof', board: 'S5-23', Page: proof },
  { pattern: '/studio/research', board: 'S5-25', Page: researchList },
  { pattern: '/studio/research/:id', board: 'S5-25', Page: researchProject },
  { pattern: '/studio/reports', board: 'S5-14', Page: reports },
  { pattern: '/studio/batches/:id', board: 'S5-03', Page: batch },
  { pattern: '/studio/batches/:id/files', board: 'S5-07', Page: batchFiles },
  { pattern: '/studio/connections', board: 'S5-27', Page: connections },
  { pattern: '/studio/intake', board: 'S5-32', Page: intake },
  { pattern: '/studio/review', board: 'S5-10', Page: review },
  { pattern: '/studio/workflows', board: 'S5-11', Page: workflows },
  { pattern: '/studio/help', board: 'none', Page: help },
  { pattern: '/studio/files', board: 'none', Page: filesPage },
  { pattern: '/studio/files/:id/checks', board: 'S5-33', Page: checks },
  { pattern: '/studio/files/:id/read', board: 'S5-08', Page: reading },
  { pattern: '/studio/files/:id/album', board: 'none', Page: album },
  { pattern: '/studio/files/:id/edit', board: 'S5-04', Page: editor('PageSlider') },
  { pattern: '/studio/files/:id/edit/side-by-side', board: 'S5-05', Page: editor('PageSide') },
  { pattern: '/studio/files/:id/edit/history', board: 'S5-06', Page: editor('PageHistory') },
  { pattern: '/studio/stones/:id/transcription', board: 'S5-20', Page: transcription },
  { pattern: '/studio/stones/:id/edit', board: 'S5-19', Page: editor('StoneSlider') },
  { pattern: '/studio/stones/:id/edit/side-by-side', board: 'S5-19', Page: editor('StoneSide') },
  { pattern: '/studio/stones/:id/edit/history', board: 'S5-19', Page: editor('StoneHistory') },
  { pattern: '/studio/files/:id/restoration', board: 'S5-30', Page: score },
  { pattern: '/studio/files/:id/measurements', board: 'S5-31', Page: measure },
  { pattern: '/studio/audio', board: 'none', Page: audioJobs },
  { pattern: '/studio/audio/:id', board: 'S5-12', Page: audio },
  { pattern: '/studio/video/:id', board: 'S5-24', Page: video },
  { pattern: '/studio/claims', board: 'S5-34', Page: claims },
  { pattern: '/studio/rules', board: 'S5-35', Page: rules },
  { pattern: '/studio/tools', board: 'none', Page: toolsPage },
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
