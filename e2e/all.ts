// Runs the browser runs one after the other and reports each, so one failing run does not hide the others.
// Run:  node --env-file=.local/env e2e/all.ts
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
// The sample pictures (actigen-screens/assets) sit above the app folder; found once here so every run, also from a worktree, uses them.
for (let d = root; !process.env.SAMPLE_ASSETS && dirname(d) !== d; d = dirname(d))
  if (existsSync(join(d, 'actigen-screens', 'assets'))) process.env.SAMPLE_ASSETS = join(d, 'actigen-screens', 'assets');
const runs = [
  'run.ts',
  'flow.ts',
  'social.ts',
  'devkit.ts',
  'views.ts',
  'home.ts',
  'add.ts',
  'files.ts',
  'archives.ts',
  'research.ts',
  'studio.ts',
  'individual2.ts',
  'tools.ts',
  'samples.ts',
  'rootsshell.ts',
  'roots-pages.ts',
  'record.ts',
  'capture.ts',
  'studio2.ts',
  'person.ts',
  'motion.ts',
  'module25.ts',
  'noboards.ts',
  'ask.ts',
  'voice.ts',
  'twostep.ts',
  'tree.ts',
];
const failed = runs.filter(
  (f) => spawnSync(process.execPath, [`e2e/${f}`], { cwd: root, stdio: 'inherit', env: process.env }).status !== 0,
);
console.log(failed.length ? `\nFailed runs: ${failed.join(', ')}` : '\nAll browser runs passed');
process.exit(failed.length ? 1 : 0);
