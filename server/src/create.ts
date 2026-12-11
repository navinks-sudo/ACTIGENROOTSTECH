import { loadConfig, type Config } from './config.ts';
import type { App } from './context.ts';
import { Db } from './db.ts';
import { notConnected, type Engine } from './engine.ts';
import { Limiter } from './limiter.ts';
import { Routes } from './router.ts';
import { makeScanner, type Scanner } from './scanner.ts';
import { makeRestorer, type Restorer } from './restorer.ts';
import { authRoutes } from './routes/auth.ts';
import { accountRoutes } from './routes/account.ts';
import { featureRoutes } from './routes/features.ts';
import { adminRoutes } from './routes/admin.ts';
import { archiveRoutes } from './routes/archive.ts';
import { governanceRoutes } from './routes/governance.ts';
import { boardRoutes } from './routes/boards.ts';
import { homeRoutes } from './routes/home.ts';
import { libraryRoutes } from './routes/library.ts';
import { miscRoutes } from './routes/misc.ts';
import { faceRoutes } from './routes/faces.ts';
import { photoRoutes } from './routes/photos.ts';
import { peopleRoutes } from './routes/people.ts';
import { familyRoutes } from './routes/family.ts';
import { personRoutes } from './routes/person.ts';
import { planRoutes } from './routes/plan.ts';
import { enginesRoutes } from './routes/engines.ts';
import { socialRoutes } from './routes/social.ts';
import { studioRoutes } from './routes/studio.ts';
import { researchRoutes } from './routes/research.ts';
import { researchProjectRoutes } from './routes/researchProjects.ts';
import { studio2Routes } from './routes/studio2.ts';
import { treeRoutes } from './routes/tree.ts';
import { projectRoutes } from './routes/projects.ts';
import { spaceToolRoutes } from './routes/spaceTools.ts';
import { pageRoutes } from './routes/pages.ts';
import { audioRoutes } from './routes/audio.ts';
import { restorationRoutes } from './routes/restoration.ts';
import { chatRoutes } from './routes/chat.ts';

export function createApp(cfg: Config, o: { engine?: Engine; scanner?: Scanner; clock?: () => number; restorer?: Restorer } = {}): App {
  return {
    cfg,
    db: new Db(cfg.dataDir),
    limiter: new Limiter(),
    engine: o.engine ?? notConnected,
    scanner: o.scanner ?? makeScanner(cfg),
    restorer: o.restorer ?? makeRestorer(cfg),
    clock: o.clock ?? Date.now,
  };
}
export function buildRoutes(): Routes {
  const r = new Routes();
  authRoutes(r);
  accountRoutes(r);
  featureRoutes(r);
  libraryRoutes(r);
  archiveRoutes(r);
  adminRoutes(r);
  governanceRoutes(r);
  peopleRoutes(r);
  familyRoutes(r);
  faceRoutes(r);
  photoRoutes(r);
  personRoutes(r);
  treeRoutes(r);
  miscRoutes(r);
  planRoutes(r);
  homeRoutes(r);
  boardRoutes(r);
  socialRoutes(r);
  studioRoutes(r);
  studio2Routes(r);
  projectRoutes(r);
  spaceToolRoutes(r);
  enginesRoutes(r);
  researchRoutes(r);
  researchProjectRoutes(r);
  pageRoutes(r);
  audioRoutes(r);
  restorationRoutes(r);
  chatRoutes(r);
  return r;
}
export { loadConfig };
