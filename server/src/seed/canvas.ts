// Loads the canvas boards (made by scripts/import-canvas.ts) and their sample pictures into a sample database.
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { App } from '../context.ts';

const here = join(import.meta.dirname, 'canvas');

/** The sign-in, landing and first-run boards are loaded into every database; the rest only into a sample database. */
export function seedCanvas(app: App, only?: RegExp): number {
  const dir = join(app.cfg.dataDir, 'sample-assets');
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(join(here, 'assets'))) copyFileSync(join(here, 'assets', f), join(dir, f));
  let n = 0;
  app.db.tx(() => {
    for (const f of readdirSync(here).filter((x) => x.endsWith('.json.gz') && (!only || only.test(x)))) {
      const id = f.replace('.json.gz', '');
      const body = readFileSync(join(here, f));
      app.db.run('INSERT OR REPLACE INTO board_previews(id,body) VALUES(?,?)', id, body);
      n++;
    }
  });
  return n;
}
