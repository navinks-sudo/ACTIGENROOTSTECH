// Writes web/src/boardRoutes.ts: which app address shows which canvas board, from the canvas route map (handoff/routes.json) and the
// boards that import-canvas.ts loaded. Screens that are built as working pages are listed in WORKING and are left out.
// Run from the app folder after import-canvas.ts:  node scripts/make-board-routes.ts [path to actigen-screens]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const screens = resolve(process.argv[2] ?? join(root, '..', '..', 'actigen-screens'));
const routes = JSON.parse(readFileSync(join(screens, 'handoff', 'routes.json'), 'utf8')) as { route: string; frame: string }[];
const index = JSON.parse(readFileSync(join(root, 'server', 'src', 'seed', 'canvas', 'index.json'), 'utf8')) as {
  id: string;
  shell: string;
}[];
const shell = new Map(index.map((b) => [b.id, b.shell]));

/** Boards that are working pages (data from the database, real buttons), not pictures of the board. */
const WORKING = new Set(JSON.parse(readFileSync(join(root, 'scripts', 'working-boards.json'), 'utf8')) as string[]);
/** Addresses that already have their own page in the app. */
const OWN = new Set(['/app/features']);

const out: [string, string][] = [];
for (const r of routes) {
  const id = r.frame.trim();
  const path = r.route.replace(/^#/, '').replace(/ \(.*\)$/, '');
  if (!shell.has(id) || WORKING.has(id) || OWN.has(path) || /^S11|^S12|^S13/.test(id)) continue;
  if (!out.some(([p]) => p === path)) out.push([path, id]);
}
// The menu's Videos and Audio have one canvas board each (a film's page, a tape's page).
for (const [p, id] of [
  ['/app/videos', 'S4-05'],
  ['/app/audio', 'S4-06'],
] as const)
  if (shell.has(id) && !WORKING.has(id)) out.push([p, id]);
// The sheets that explain the sign-in have no address in the canvas route map.
for (const [p, id] of [
  ['/welcome/routing', 'S3-01'],
  ['/welcome/roles', 'S3-03'],
  ['/boards/S1-03', 'S1-03'],
  ['/boards/S2-08', 'S2-08'],
  ['/boards/S2-06', 'S2-06'],
  ['/boards/S4-35', 'S4-35'],
  ['/boards/S4-36', 'S4-36'],
] as const)
  if (shell.has(id) && !out.some(([q]) => q === p)) out.push([p, id]);
const lines = out.map(([p, id]) => `  ['${p}', '${id}', '${shell.get(id)}'],`);
writeFileSync(
  join(root, 'web', 'src', 'boardRoutes.ts'),
  `// Made by scripts/make-board-routes.ts. Do not edit by hand.\n/** [address, canvas board, shell the board is drawn in] */\nexport const BOARD_ROUTES: [string, string, 'side' | 'rail' | 'bare'][] = [\n${lines.join('\n')}\n];\n`.replace(
    /'(side|rail|bare)'\]/g,
    (m) => m,
  ),
);
console.log(`${out.length} addresses written`);
