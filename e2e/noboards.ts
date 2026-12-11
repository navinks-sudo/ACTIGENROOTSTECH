// Opens every address the app knows (the board table and the Studio table) as one sample person of each kind of account, and says which still
// show a drawn board (a page marked data-drawn-board) instead of a working screen. Fails when a menu item, or any address a person can reach, is drawn.
// Run all three:  node --env-file=.local/env e2e/noboards.ts      One account:  NOBOARDS_EMAIL=ruth.calder@larkfield.example.test ...
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BOARD_ROUTES } from '../web/src/boardRoutes.ts';
import { root, scenario, wait } from './harness.ts';

const PEOPLE = ['maeve.walsh@walsh.example.test', 'helen.ashford@harbourlane.example.test', 'ruth.calder@larkfield.example.test'];
const email = process.env.NOBOARDS_EMAIL;
if (!email) {
  const failed = PEOPLE.filter(
    (p) =>
      spawnSync(process.execPath, [import.meta.filename], { cwd: root, stdio: 'inherit', env: { ...process.env, NOBOARDS_EMAIL: p } })
        .status !== 0,
  );
  console.log(failed.length ? `\nDrawn pages found for: ${failed.join(', ')}` : '\nNo drawn pages for any account');
  process.exit(failed.length ? 1 : 0);
}

// The reviewers' sheets and the two pages that explain sign-in: sample words only, never linked from a menu. They may stay drawn.
const REVIEWER = (p: string): boolean => p.startsWith('/boards/') || p === '/welcome/routing' || p === '/welcome/roles';
// The Studio table is read as text: it loads React pages, which plain Node cannot import.
const studio = [...readFileSync(resolve(root, 'web/src/features/studio/routes.ts'), 'utf8').matchAll(/pattern: '([^']+)'/g)].map(
  (x) => x[1] ?? '',
);
const fill = (p: string): string => p.replace(/:n\b/g, '1').replace(/:[a-z]+/g, 'x');

await scenario({ name: `noboards-${email.split('@')[1]?.split('.')[0] ?? 'x'}`, port: 8141, email }, async (t) => {
  const { page, check } = t;
  const me = await page.eval<{ accountType: string; nav: { to: string }[] }>("fetch('/api/session').then((r) => r.json())");
  await page.goto(`${t.base}${me.nav[0]?.to ?? '/app/home'}`);
  await page.until("document.querySelector('nav a')", 'the menu', 12000);
  await wait(900);
  const side = await page.eval<string[]>(
    "[...new Set([...document.querySelectorAll('nav a[href^=\"/\"]')].map((x) => x.getAttribute('href').split('?')[0]))]",
  );
  const menu = new Set([...me.nav.map((n) => n.to.split('?')[0] ?? ''), ...side]);
  const all = [...new Set([...menu, ...BOARD_ROUTES.map(([p]) => fill(p)), ...studio.map(fill)])].filter((p) => p !== '/');
  let drawn = 0;
  for (const to of all) {
    await page.goto(`${t.base}${to}`);
    await page.until("document.querySelector('h1,h2,[role=alert],[data-drawn-board] *')", to, 10000).catch(() => undefined);
    await wait(700);
    const s = await page.eval<{ drawn: string; notFound: boolean; at: string }>(`({
      drawn: document.querySelector('[data-drawn-board]')?.getAttribute('data-drawn-board') ?? '',
      notFound: /Page not found/.test(document.body.innerText),
      at: location.pathname,
    })`);
    const kind = s.drawn ? `drawn ${s.drawn}` : s.notFound ? 'not found' : 'real';
    console.log(`ROUTE ${me.accountType} | ${to} | ${kind} | ${s.at}${menu.has(to) ? ' | menu' : ''}`);
    if (s.drawn) drawn++;
    if (menu.has(to)) check(`menu item ${to} is a working screen`, !s.drawn && !s.notFound, kind);
    else if (s.drawn) check(`${to} is a working screen`, REVIEWER(to), `drawn ${s.drawn}`);
  }
  // The screens built in place of a drawn board, at desktop and phone width.
  mkdirSync(join(root, 'evidence', 'screens', 'no-boards'), { recursive: true });
  const built = me.accountType === 'individual' ? [] : ['/app/settings', '/app/memory-fun'];
  for (const to of built)
    for (const w of [1440, 375]) {
      await t.open(to, w, w > 700 ? 900 : 812, "document.querySelector('h1')");
      check(`${to} fits a ${w} px window`, await t.fits());
      await page.shot(join(root, 'evidence', 'screens', 'no-boards', `${me.accountType}${to.replaceAll('/', '-')}-${w}.png`));
    }
  console.log(`SUMMARY ${me.accountType}: ${all.length} addresses, ${menu.size} in the menu, ${drawn} drawn`);
});
