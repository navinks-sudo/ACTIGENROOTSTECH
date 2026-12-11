// Fills a new database: the reference data (always) and, with --sample, three sample workspaces (--archives adds only the archive).
// SEED_PASSWORD (at least 12 characters) is read from the environment and is never printed or stored.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadConfig } from '../config.ts';
import { createApp } from '../create.ts';
import { seedCanvas } from './canvas.ts';
import { seedReference } from './reference.ts';
import { seedArchivesSample } from './archives.ts';
import { backfillSamples, seedSample } from './sample.ts';

const root = resolve(import.meta.dirname, '..', '..', '..');
const cfg = loadConfig(process.env, root);
const app = createApp(cfg);
// --backfill-samples only brings old sample spaces up to date (sex from the seed, event titles without "(Sample)"); it seeds nothing.
if (process.argv.includes('--backfill-samples')) {
  const b = backfillSamples(app);
  console.log(`Sample spaces updated: ${b.people} people given their sex, ${b.events} event titles tidied.`);
  app.db.close();
  process.exit(0);
}
const ref = seedReference(app.db, join(root, 'seed'));
console.log(`Reference data loaded: ${ref.features} features, ${ref.cells} role cells.`);
seedCanvas(app, /^S[123]-/);
const wantArchives = process.argv.includes('--archives');
if (process.argv.includes('--sample') || wantArchives) {
  const pw = process.env.SEED_PASSWORD ?? '';
  if (pw.length < 12) {
    console.error('Set SEED_PASSWORD (12 characters or more) to create the sample people.'); // scan-ok: the message names the setting, it does not print a value
    process.exit(1);
  }
  // The pictures sit in actigen-screens/assets beside the build folder; looking upward also finds them from a worktree inside the app.
  let assets = process.env.SAMPLE_ASSETS ?? '';
  for (let d = root; !assets && dirname(d) !== d; d = dirname(d))
    if (existsSync(join(d, 'actigen-screens', 'assets'))) assets = join(d, 'actigen-screens', 'assets');
  if (!existsSync(assets))
    console.error('Sample pictures not found (set SAMPLE_ASSETS): the samples will have no photos, papers or films.');
  // --archives adds only the sample archive to a database that already has the other two samples.
  const made = [
    ...(wantArchives ? [] : await seedSample(app, assets, pw, process.env.SEED_GUEST_CODE ?? null)),
    ...(await seedArchivesSample(app, assets, pw)),
  ];
  console.log(`Sample workspaces created. Sign-in names:\n  ${made.join('\n  ')}`);
}
app.db.close();
