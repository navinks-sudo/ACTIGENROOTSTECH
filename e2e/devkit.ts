// The reviewers' kit page (/dev/kit) in a real browser: it opens without errors, nothing runs off the side at 1440 or 390 wide, every control has a name,
// reduced motion really switches movement off, the keyboard works on the tabs, and a picture of each part is saved to evidence/devkit.
// It starts its own copy of the app on port 8096 with an empty database.
// Run:  node --env-file=.local/env e2e/devkit.ts        (the app must be built first: npm run build)
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const root = resolve(import.meta.dirname, '..');
const shots = resolve(root, '..', 'evidence', 'devkit');
const PORT = Number(process.env.E2E_PORT ?? 8096);
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-kit-'));
const env = { ...process.env, ACTIGEN_DATA_DIR: dataDir, ACTIGEN_PORT: String(PORT) };
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};
const SECTIONS = ['buttons', 'surfaces', 'charts', 'views', 'motion', 'media', 'parts'] as const;

let server: ChildProcess | null = null;
let b: Browser | null = null;
try {
  mkdirSync(shots, { recursive: true });
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(`${base}/dev/kit`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await wait(200);
  }
  b = await Browser.launch();
  const page = b;
  const open = async (): Promise<void> => {
    await page.goto(`${base}/dev/kit`);
    await page.until("document.querySelector('h1') && document.querySelector('#media')", 'the kit page', 10000);
    await wait(500);
  };
  const reducedNow = (): Promise<string> =>
    page.eval<string>("getComputedStyle(document.querySelector('[data-reduced-motion]')).getPropertyValue('--m').trim()");

  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.viewport(w, h);
    await open();
    check(
      `the kit page opens with no errors (${w})`,
      page.seen.console.length === 0 && page.seen.refused.length === 0,
      JSON.stringify([...page.seen.console, ...page.seen.refused]).slice(0, 400),
    );
    check(
      `nothing runs off the side (${w})`,
      await page.eval<boolean>('document.documentElement.scrollWidth <= window.innerWidth + 1'),
      String(await page.eval<number>('document.documentElement.scrollWidth')),
    );

    const lacking = await page.eval<string[]>(`(() => {
      const bad = [];
      const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim();
      for (const el of document.querySelectorAll('button, a[href], [role=slider], [role=progressbar], [role=tab], [role=img]')) if (!name(el)) bad.push(el.tagName + '.' + (el.className || '').toString().slice(0, 30));
      for (const el of document.querySelectorAll('img')) if (!el.hasAttribute('alt')) bad.push('img without alt');
      for (const el of document.querySelectorAll('[role=slider], [role=progressbar]')) if (!el.hasAttribute('aria-valuenow') && el.getAttribute('role') === 'slider') bad.push('slider without a value');
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) bad.push('duplicate id ' + id);
      return bad;
    })()`);
    check(`every control, picture and slider has a name (${w})`, lacking.length === 0, lacking.slice(0, 5).join(' | '));
    const tables = await page.eval<number>("document.querySelectorAll('figure table').length");
    check(`the line chart carries a table for screen readers (${w})`, tables >= 1, String(tables));

    // reduced motion: off by default in this browser, then switched on from the page
    check(`motion is on by default (${w})`, (await reducedNow()) === '1');
    const lift = (): Promise<string> =>
      page.eval<string>(
        "(() => { const e = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'hover'); return e ? getComputedStyle(e).transform : 'none found'; })()",
      );
    await wait(400);
    const moving = await lift();
    check(
      `a forced-hover button lifts when motion is on (${w})`,
      moving.startsWith('matrix') && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(moving),
      moving,
    );
    await page.click('Reduced motion');
    await wait(400);
    check(`the reduced motion switch turns movement off (${w})`, (await reducedNow()) === '0');
    const still = await lift();
    check(
      `a forced-hover button does not lift when motion is off (${w})`,
      still === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(still),
      still,
    );
    await page.click('Reduced motion'); // back on for the pictures

    // keyboard on the tabs
    await page.eval("document.querySelector('[role=tab][aria-selected=true]').focus()");
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await wait(300);
    check(
      `arrow keys move between tabs (${w})`,
      await page.eval<boolean>("document.querySelector('[role=tab][aria-selected=true]').textContent.trim() === 'Photos'"),
    );

    for (const s of SECTIONS) {
      await page.eval(`document.getElementById(${JSON.stringify(s)}).scrollIntoView()`);
      await wait(1500);
      await page.shot(join(shots, `kit-${s}-${w}.png`));
    }
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
} catch (e) {
  failed++;
  console.log(`FAIL  the run stopped: ${(e as Error).message}`);
} finally {
  await b?.close();
  server?.kill();
  await wait(300);
  rmSync(dataDir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
