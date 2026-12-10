// Home for a family (S4-01 on a desktop, S4-16 on a phone) in a real browser: what it shows, what the pointer does to it, and Add anything from a real
// file chooser through to the picture arriving in Recently added. Also saves the pictures to evidence/screens/individual.
// It starts its own copy of the app on port 8097 with a fresh sample database.
// Run:  node --env-file=.local/env e2e/home.ts        (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';
import { picture, refused } from './fixtures.ts';

const root = resolve(import.meta.dirname, '..');
const shots = resolve(root, '..', 'evidence', 'screens', 'individual');
const PORT = Number(process.env.E2E_PORT ?? 8097);
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-home-'));
const env = { ...process.env, ACTIGEN_DATA_DIR: dataDir, ACTIGEN_PORT: String(PORT) };
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};

let server: ChildProcess | null = null;
let b: Browser | null = null;
try {
  if ((process.env.SEED_PASSWORD ?? '').length < 12)
    throw new Error('Run with the local settings file: node --env-file=.local/env e2e/home.ts');
  mkdirSync(shots, { recursive: true });
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  check('fresh sample database made', seeded.status === 0, seeded.stderr.slice(0, 200));
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(`${base}/signin`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await wait(200);
  }
  b = await Browser.launch();
  const page = b;
  const move = (x: number, y: number): Promise<unknown> => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const box = (sel: string, nth = 0): Promise<{ x: number; y: number; w: number; h: number }> =>
    page.eval(
      `(() => { const r = document.querySelectorAll(${JSON.stringify(sel)})[${nth}].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
    );
  const text = (sel: string): Promise<string> => page.eval(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ''`);
  const open = async (w: number, h: number): Promise<void> => {
    await page.viewport(w, h);
    await page.goto(`${base}/app/home`);
    await page.until(
      "document.querySelector('#page-title') && document.querySelector('section[aria-labelledby=recent-title], article')",
      'Home',
      12000,
    );
    await wait(1800);
  };

  await page.viewport(1440, 900);
  await page.goto(`${base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await page.fill('Email', 'maeve.walsh@walsh.example.test');
  await page.fill('Password', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);

  // ---- the page at rest, desktop ----
  await open(1440, 900);
  const hour = await page.eval<number>('new Date().getHours()');
  const want = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const h1 = await text('#page-title');
  check('one heading that greets by name and follows the clock', h1.includes('Maeve') && h1.includes(want), h1);
  check('exactly one main heading', (await page.eval<number>("document.querySelectorAll('h1').length")) === 1);
  const names = await page.eval<string[]>("[...document.querySelectorAll('article h3')].map((h) => h.textContent)");
  check('six area cards', names.join(',') === 'Documents,Photos,Videos,Audio,Family tree,Timelines', names.join(','));
  const metas = await page.eval<string[]>(
    "[...document.querySelectorAll('article')].map((a) => a.querySelector('span:not([aria-hidden])')?.parentElement?.innerText ?? '')",
  );
  const body = await page.text();
  for (const want2 of ['12 files', '48 photos', '3 films', '5 tapes', '23 people', '1851 to 1996'])
    check(`the count "${want2}" is shown`, body.includes(want2), JSON.stringify(metas).slice(0, 200));
  check(
    'Waiting for you lists the two sample rows',
    body.includes('Postcard to Mil needs a check') && body.includes('Wedding scan, restoring'),
  );
  check(
    'seven pictures in Recently added',
    (await page.eval<number>("document.querySelectorAll('section[aria-labelledby=recent-title] a').length")) === 7,
  );
  check('the sample is labelled', /sample/i.test(await text('header p')));
  const a11y = await page.eval<string[]>(`(() => {
    const out = [];
    for (const i of document.querySelectorAll('img')) if (!i.hasAttribute('alt')) out.push('picture without alt');
    for (const el of document.querySelectorAll('button,a[href],[role=button]')) {
      if (el.offsetParent === null) continue;
      const n = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').trim();
      if (!n) out.push('control without a name: ' + el.outerHTML.slice(0, 80));
    }
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) out.push('duplicate id ' + id);
    return out;
  })()`);
  check('every control and picture has a name, no duplicate ids', a11y.length === 0, a11y.join('; '));
  check('nothing runs off the side at 1440', await page.eval<boolean>('document.documentElement.scrollWidth <= window.innerWidth'));
  await move(5, 5);
  await page.shot(join(shots, 'S4-01-1440.png'));

  // ---- what the pointer does ----
  const frames = async (): Promise<number> =>
    page.eval<number>(
      "[...document.querySelectorAll('article')[2].querySelectorAll('img')].findIndex((i) => getComputedStyle(i).opacity === '1')",
    );
  const vid = await box('article', 2);
  await move(vid.x + vid.w * 0.05, vid.y + vid.h / 2);
  await wait(300);
  const f0 = await frames();
  await move(vid.x + vid.w * 0.95, vid.y + vid.h / 2);
  await wait(300);
  const f1 = await frames();
  check('moving across Videos scrubs through the films', f0 === 0 && f1 === 2, `${f0} then ${f1}`);
  const tl = await box('article', 5);
  await move(tl.x + tl.w * 0.12, tl.y + tl.h * 0.7);
  await wait(500);
  const tag0 = await page.eval<string>("document.querySelectorAll('article')[5].querySelector('span[class*=tag]')?.textContent ?? ''");
  await move(tl.x + tl.w * 0.95, tl.y + tl.h * 0.7);
  await wait(500);
  const tag1 = await page.eval<string>("document.querySelectorAll('article')[5].querySelector('span[class*=tag]')?.textContent ?? ''");
  check(
    'the Timelines marker snaps to the nearest year',
    /^\d{4}$/.test(tag0) && /^\d{4}$/.test(tag1) && tag0 !== tag1,
    `${tag0} then ${tag1}`,
  );
  await page.shot(join(shots, 'S4-01-hover-timelines-1440.png'));
  const lift = await page.eval<string>("getComputedStyle(document.querySelectorAll('article')[5]).transform");
  check('a hovered card lifts', lift !== 'none', lift);
  const add = await box('section[aria-labelledby=add-title]');
  const rim = (): Promise<string> =>
    page.eval<string>("getComputedStyle(document.querySelector('section[aria-labelledby=add-title] rect')).strokeDashoffset");
  await move(5, 5);
  await wait(1400);
  const rim0 = await rim();
  await move(add.x + add.w * 0.4, add.y + add.h / 2);
  await wait(1500);
  const rim1 = await rim();
  check('the line round Add anything draws itself on hover', parseFloat(rim0) > 0.9 && parseFloat(rim1) < 0.1, `${rim0} then ${rim1}`);
  await page.shot(join(shots, 'S4-01-hover-add-1440.png'));
  const strip = await box('section[aria-labelledby=recent-title] a', 1);
  await move(strip.x + strip.w / 2, strip.y + strip.h / 2);
  await wait(900);
  const capY = await page.eval<number>(
    "new DOMMatrix(getComputedStyle(document.querySelectorAll('section[aria-labelledby=recent-title] a')[1].querySelector('span')).transform).m42",
  );
  check('a hovered picture shows that the original is kept', capY < 1, String(capY));
  await move(5, 5);

  // ---- Add anything, from a real chooser ----
  const file = picture(dataDir);
  await page.setFiles('input[type=file][aria-label="Choose files"]', [file]);
  await page.until("document.querySelector('section[aria-labelledby=add-title] ol')", 'the steps', 5000);
  const steps = await text('section[aria-labelledby=add-title] ol');
  check(
    'the steps appear in the card, in place',
    /Saving/.test(steps) && /Reading/.test(steps) && /Restoring/.test(steps) && /Organising/.test(steps),
    steps.replace(/\n/g, ' '),
  );
  check('the AI steps say Not connected and show no result', (steps.match(/Not connected/g) ?? []).length === 3, steps.replace(/\n/g, ' '));
  check('the path did not change while adding', new URL(await page.eval<string>('location.href')).pathname === '/app/home');
  await page.until("document.querySelector('section[aria-labelledby=add-title]')?.innerText.includes('Added')", 'Added', 8000);
  await page.shot(join(shots, 'S4-01-added-1440.png'));
  await page.until("document.body.innerText.includes('49 photos')", 'the new count', 8000);
  check('Photos counts up to 49', true);
  await wait(1200);
  const first = await page.eval<string>(
    "document.querySelector('section[aria-labelledby=recent-title] a')?.getAttribute('aria-label') ?? ''",
  );
  check('the new picture is first in Recently added', first.startsWith('Open home-test-picture'), first);
  await page.until("!document.querySelector('section[aria-labelledby=add-title] ol')", 'the card to return', 6000);
  check('the card returns to Add anything on its own', (await text('section[aria-labelledby=add-title] h2')) === 'Add anything');

  // ---- a refused file says why, in place ----
  const bad = refused(dataDir);
  await page.setFiles('input[type=file][aria-label="Choose files"]', [bad]);
  await page.until("document.querySelector('section[aria-labelledby=add-title] [role=alert]')", 'the reason', 8000);
  const why = await text('section[aria-labelledby=add-title] [role=alert]');
  check('a refused file shows its plain reason and stays until closed', why.includes('not-allowed.exe') && why.length > 25, why);
  await page.click('Close');
  await page.until("!document.querySelector('section[aria-labelledby=add-title] ol')", 'the card to close', 4000);

  // ---- reduced motion: nothing lifts, everything is already there ----
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await open(1440, 900);
  const tl2 = await box('article', 5);
  await move(tl2.x + tl2.w / 2, tl2.y + tl2.h / 2);
  await wait(500);
  const still = await page.eval<string>("getComputedStyle(document.querySelectorAll('article')[5]).transform");
  check('with reduced motion a hovered card does not move', still === 'none' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(still), still);
  check('with reduced motion the numbers are final at once', (await page.text()).includes('49 photos'));
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // ---- the phone ----
  await open(390, 844);
  check('nothing runs off the side at 390', await page.eval<boolean>('document.documentElement.scrollWidth <= window.innerWidth'));
  const phoneText = await page.text();
  check(
    'the phone shows the greeting, Add anything and one waiting row',
    /Maeve/.test(phoneText) && phoneText.includes('Photo, letter, tape or film') && phoneText.includes('Postcard to Mil needs a check'),
  );
  check(
    'the phone hides the second waiting row and Recently added',
    !(await page.eval<boolean>("document.body.innerText.includes('Wedding scan, restoring')")) && !phoneText.includes('Recently added'),
  );
  await page.shot(join(shots, 'S4-01-390.png'));

  // the one refusal in this run (415) is the file it sent on purpose
  const noise = [...page.seen.console, ...page.seen.refused].filter((m) => !m.includes('415'));
  check('no errors in the console and no refused calls', noise.length === 0, JSON.stringify(noise).slice(0, 400));
} catch (e) {
  failed++;
  console.log(`FAIL  the run stopped: ${e instanceof Error ? e.message : String(e)}`);
} finally {
  await b?.close();
  server?.kill();
  await wait(300);
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // the system clears it later
  }
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll Home checks passed');
process.exit(failed ? 1 : 0);
