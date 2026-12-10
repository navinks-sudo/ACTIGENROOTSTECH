// Runs the browser runs one after the other and reports each, so one failing run does not hide the others.
// Run:  node --env-file=.local/env e2e/all.ts
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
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
];
const failed = runs.filter(
  (f) => spawnSync(process.execPath, [`e2e/${f}`], { cwd: root, stdio: 'inherit', env: process.env }).status !== 0,
);
console.log(failed.length ? `\nFailed runs: ${failed.join(', ')}` : '\nAll browser runs passed');
process.exit(failed.length ? 1 : 0);
