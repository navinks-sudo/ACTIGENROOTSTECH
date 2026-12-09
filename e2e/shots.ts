// Takes screenshots of chosen pages at desktop and phone width. Usage: node --env-file=.local/env e2e/shots.ts <email> <name:route> ...
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Browser } from './cdp.ts';

const base = process.env.E2E_BASE ?? 'http://127.0.0.1:8090';
const [email, ...pages] = process.argv.slice(2);
const out = join(import.meta.dirname, '..', '..', 'evidence', 'screens');
mkdirSync(out, { recursive: true });
const b = await Browser.launch();
try {
  await b.viewport(1440, 900);
  await b.goto(`${base}/signin`);
  await b.until("document.querySelector('form')", 'sign-in form');
  await b.fill('E-mail address', email ?? '');
  await b.fill('Password', process.env.SEED_PASSWORD ?? '');
  await b.click('Sign in');
  await b.until("document.querySelector('.shell')", 'the app after sign in', 15000);
  for (const spec of pages) {
    const [name, route] = spec.split('=');
    for (const [w, h, tag] of [
      [1440, 900, 'desktop'],
      [390, 844, 'phone'],
    ] as const) {
      await b.viewport(w, h);
      await b.goto(`${base}/${route}`);
      await b.until("document.querySelector('.main h1')", `heading on ${route}`, 12000);
      await new Promise((r) => setTimeout(r, 500));
      await b.shot(join(out, `${name}-${tag}.png`));
    }
  }
  console.log(JSON.stringify({ errors: b.seen.console, failed: b.seen.failed }));
} finally {
  await b.close();
}
