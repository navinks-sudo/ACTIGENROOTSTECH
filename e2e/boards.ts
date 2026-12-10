// Which app screen each canvas board is compared with. `as` is the person the board is signed in as (null: signed out).
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BOARD_ROUTES } from '../web/src/boardRoutes.ts';

const SAM = 'sam.okafor@walsh.example.test';
const png = process.env.CANVAS_PNG ?? process.env.ACTIGEN_PNG ?? resolve(import.meta.dirname, '..', '..', '..', 'actigen-screens', 'png');

export interface Board {
  id: string;
  route: string;
  as: string | null;
  /** script that puts the screen in the state the board shows (open a menu, tick a box) */
  steps?: string;
  /** milliseconds to wait before the screenshot (motion to settle) */
  wait?: number;
  /** the board shows the bell with its red dot (news not read yet); every other board shows it read */
  unread?: boolean;
}

const feature = (series: string): Board[] =>
  readdirSync(png)
    .filter((f) => f.startsWith(`${series}-`))
    .map((f) => /^S\d+-(\d+)/.exec(f)?.[1] ?? '')
    .filter(Boolean)
    .map((n) => ({ id: `${series}-${n}`, route: `/app/tools/${Number(n)}`, as: SAM }));

// The public flow: the landing page, sign-in, sign-up, forgotten password and the sheets that explain them. S2-06 is the second step,
// which is only reached in the middle of a sign-in, so its board is compared as the page of sample words.
const PUBLIC: Board[] = [
  { id: 'S1-01', route: '/', as: null, wait: 2600 },
  { id: 'S1-02', route: '/', as: null, wait: 2600 },
  { id: 'S1-03', route: '/boards/S1-03', as: null },
  { id: 'S2-01', route: '/signin', as: null },
  { id: 'S2-02', route: '/signin/sso', as: null },
  { id: 'S2-03', route: '/signup', as: null },
  { id: 'S2-04', route: '/signup/organisation', as: null },
  { id: 'S2-05', route: '/forgot', as: null },
  { id: 'S2-06', route: '/boards/S2-06', as: null },
  { id: 'S2-07', route: '/signin', as: null },
  { id: 'S2-08', route: '/boards/S2-08', as: null },
  { id: 'S3-01', route: '/welcome/routing', as: null },
  { id: 'S3-02', route: '/welcome', as: null },
  { id: 'S3-03', route: '/welcome/roles', as: null },
];
// The person's own screens (S4). A route with {photo}, {film}, {tape} or {paper} is filled in with a file of that kind from the sample.
const OWN: Record<string, string> = {
  'S4-03': '/app/library',
  'S4-04': '/app/files/{photo}',
  'S4-05': '/app/files/{film}',
  'S4-06': '/app/files/{tape}',
  'S4-16': '/app/home',
  'S4-20': '/app/headstone',
  'S4-21': '/app/headstone/x',
  'S4-25': '/app/people/x',
};
const routeFor = (id: string): string => OWN[id] ?? BOARD_ROUTES.find(([, b]) => b === id)?.[0].replace(/:[a-z]+/g, 'x') ?? `/boards/${id}`;
const own = (): Board[] =>
  readdirSync(png)
    .map((f) => /^(S4-\d+)-/.exec(f)?.[1] ?? '')
    .filter(Boolean)
    .map((id) => ({ id, route: routeFor(id), as: SAM, unread: ['S4-01', 'S4-15', 'S4-16'].includes(id) }));

export const BOARDS: Board[] = [...PUBLIC, ...own(), ...feature('S11')];
