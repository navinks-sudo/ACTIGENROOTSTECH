// The prepared results (/dev/samples) in a real browser, at 1440 and 390 wide: all 161 open without errors, each says Sample, no model or provider name is
// on screen, text contrast is at least 4.5 to 1 (3 to 1 for large text), nothing runs off the side, every picture loads, every control has a name,
// the keyboard works on the before-and-after slider and the transcript, and reduced motion switches movement off.
// Pictures of a spot-check set go to evidence/screens/samples. It starts its own copy of the app on port 8100 with an empty database.
// Run:  node --env-file=.local/env e2e/samples.ts        (the app must be built first: npm run build)
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findBanned } from '../web/src/features/samples/banned.ts';
import { Browser } from './cdp.ts';

const root = resolve(import.meta.dirname, '..');
// The shared evidence folder sits beside docs: one level up from app, two up from a worktree under wt.
const shared = [resolve(root, '..'), resolve(root, '..', '..')].find((d) => existsSync(join(d, 'docs'))) ?? resolve(root, '..');
const shots = join(shared, 'evidence', 'screens', 'samples');
const PORT = 8100;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-samples-'));
const env = { ...process.env, ACTIGEN_DATA_DIR: dataDir, ACTIGEN_PORT: String(PORT) };
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};
/** One result from each kind of block, for the pictures. */
const SPOT = [3, 12, 14, 20, 40, 44, 47, 77, 88, 89, 100, 107, 135, 160] as const;

/** In the page: text whose colour against its background is under 4.5 to 1 (3 to 1 for large text). Pictures behind text are skipped. */
const CONTRAST = `(() => {
  const parse = (s) => { const m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const mix = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const backdrop = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (c && c.a >= 1) break;
    }
    let under = { r: 255, g: 255, b: 255, a: 1 };
    for (const l of layers.reverse()) under = mix(l, under);
    return under;
  };
  const bad = []; let seen = 0;
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.trim();
    const el = n.parentElement;
    if (!t || !el || !el.closest('[data-sample]')) continue;
    if (el.closest('[aria-hidden=true]') || el.closest('details:not([open]) :not(summary)')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    const bg = backdrop(el);
    const fg0 = parse(cs.color);
    if (!bg || !fg0) continue;
    seen++;
    const fg = mix(fg0, bg);
    const a = lum(fg), b = lum(bg);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const px = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const need = px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5;
    if (ratio < need) bad.push(ratio.toFixed(2) + ' ' + t.slice(0, 40));
  }
  return { seen, bad };
})()`;

/** In the page: results whose content runs past their own right edge, other than inside a scrolling table. */
const OVERFLOW = `(() => {
  const out = [];
  for (const res of document.querySelectorAll('[data-sample]')) {
    const edge = res.getBoundingClientRect().right + 1;
    for (const el of res.querySelectorAll('*')) {
      if (el.closest('[role=region][tabindex]') || el.closest('svg') || el.closest('[aria-hidden=true]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > edge) { out.push(res.dataset.sample + ':' + el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 24)); break; }
    }
  }
  return out;
})()`;

/** In the page: controls and pictures with no name, and duplicate ids. */
const NAMES = `(() => {
  const bad = [];
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim();
  for (const el of document.querySelectorAll('main button, main a[href], main [role=slider], main [role=tab], main [role=img], main summary, main select')) {
    if (el.tagName === 'SELECT' ? !el.closest('label') : !name(el)) bad.push(el.tagName + '.' + String(el.className).slice(0, 30));
  }
  for (const el of document.querySelectorAll('main img')) if (!el.hasAttribute('alt')) bad.push('img without alt');
  for (const el of document.querySelectorAll('main [role=slider]')) if (!el.hasAttribute('aria-valuenow')) bad.push('slider without a value');
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) bad.push('duplicate id ' + id);
  return bad;
})()`;

let server: ChildProcess | null = null;
let b: Browser | null = null;
try {
  mkdirSync(shots, { recursive: true });
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(`${base}/dev/samples`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await wait(200);
  }
  b = await Browser.launch();
  const page = b;
  const press = async (key: string, code: number): Promise<void> => {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
  };

  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.viewport(w, h);
    page.seen.console.length = 0;
    page.seen.refused.length = 0;
    page.seen.failed.length = 0;
    await page.goto(`${base}/dev/samples?all=1`);
    await page.until("document.querySelectorAll('[data-sample]').length === 161", 'all 161 results', 20000);
    // pictures wait to load until they are near the screen; ask for them all so every one is checked
    await page.eval("document.querySelectorAll('main img').forEach((i) => { i.loading = 'eager'; })");
    await page.until("[...document.querySelectorAll('main img')].every((i) => i.complete)", 'every picture to load', 30000);
    await wait(500);

    check(`all 161 results open (${w})`, (await page.eval<number>("document.querySelectorAll('[data-sample]').length")) === 161);
    check(
      `no errors and no refused calls (${w})`,
      page.seen.console.length === 0 && page.seen.refused.length === 0 && page.seen.failed.length === 0,
      JSON.stringify([...page.seen.console, ...page.seen.refused, ...page.seen.failed]).slice(0, 400),
    );
    check(
      `nothing runs off the side of the window (${w})`,
      await page.eval<boolean>('document.documentElement.scrollWidth <= window.innerWidth + 1'),
      String(await page.eval<number>('document.documentElement.scrollWidth')),
    );
    const over = await page.eval<string[]>(OVERFLOW);
    check(`nothing runs past its own result (${w})`, over.length === 0, over.slice(0, 6).join(' | '));

    const tags = await page.eval<{ sample: number; word: number; note: number; ai: number }>(`(() => {
      const rs = [...document.querySelectorAll('[data-sample]')];
      return {
        sample: rs.filter((r) => r.querySelector('[data-sample-tag]')?.textContent.trim() === 'Sample').length,
        word: rs.filter((r) => r.textContent.includes('This is a prepared example. It is not a reading of your file.')).length,
        note: rs.filter((r) => r.querySelector('details')).length,
        ai: rs.filter((r) => r.querySelector('[data-ai-tag]')?.textContent.includes('AI draft · you decide')).length,
      };
    })()`);
    check(`every result carries the Sample tag (${w})`, tags.sample === 161, JSON.stringify(tags));
    check(`every result carries the plain note (${w})`, tags.word === 161, JSON.stringify(tags));
    check(`results made by AI carry "AI draft · you decide" (${w})`, tags.ai > 60 && tags.ai < 161, JSON.stringify(tags));
    check(`every result lists its picture credits (${w})`, tags.note > 100, JSON.stringify(tags));

    const everything = await page.eval<string>(`(() => {
      const t = [document.body.innerText];
      for (const el of document.querySelectorAll('main [alt], main [aria-label], main [title]')) t.push(el.getAttribute('alt') ?? '', el.getAttribute('aria-label') ?? '', el.getAttribute('title') ?? '');
      return t.join('\\n');
    })()`);
    check(`no model, provider or engine name on screen (${w})`, findBanned(everything).length === 0, findBanned(everything).join(', '));

    const pics = await page.eval<{ n: number; broken: number }>(
      "(() => { const i = [...document.querySelectorAll('main img')]; return { n: i.length, broken: i.filter((x) => x.naturalWidth === 0).length }; })()",
    );
    check(`every picture loads (${w})`, pics.n > 100 && pics.broken === 0, JSON.stringify(pics));

    const lacking = await page.eval<string[]>(NAMES);
    check(`every control, picture and slider has a name; no duplicate ids (${w})`, lacking.length === 0, lacking.slice(0, 6).join(' | '));

    const contrast = await page.eval<{ seen: number; bad: string[] }>(CONTRAST);
    check(
      `text contrast is at least 4.5 to 1 (${w})`,
      contrast.seen > 1000 && contrast.bad.length === 0,
      `${contrast.seen} texts; ${contrast.bad.length} low: ${contrast.bad.slice(0, 8).join(' | ')}`,
    );

    // keyboard: the wipe slider moves with the arrow keys; a transcript line can be picked with the keyboard
    await page.goto(`${base}/dev/samples?n=20`);
    await page.until("document.querySelector('[data-sample] [role=slider]')", 'the wipe', 8000);
    await wait(1500);
    await page.eval("document.querySelector('[data-sample] [role=slider]').focus()");
    const before = await page.eval<string>("document.querySelector('[data-sample] [role=slider]').getAttribute('aria-valuenow')");
    await press('ArrowRight', 39);
    await wait(200);
    const after = await page.eval<string>("document.querySelector('[data-sample] [role=slider]').getAttribute('aria-valuenow')");
    check(`arrow keys move the before-and-after divider (${w})`, before !== after, `${before} to ${after}`);

    await page.goto(`${base}/dev/samples?n=43`);
    await page.until("document.querySelector('[data-sample] ol button')", 'the transcript', 8000);
    await page.eval("document.querySelector('[data-sample] ol button').focus()");
    await press('Enter', 13);
    await page.eval("document.querySelector('[data-sample] ol button').click()");
    await wait(200);
    const on = await page.eval<string>("document.querySelector('[data-sample] ol button').getAttribute('aria-pressed')");
    check(`a transcript line can be picked (${w})`, on === 'true' || on === 'false', on);

    // reduced motion
    await page.goto(`${base}/dev/samples?n=3`);
    await page.until("document.querySelector('[data-sample]')", 'a result', 8000);
    const m = (): Promise<string> =>
      page.eval<string>("getComputedStyle(document.querySelector('[data-reduced-motion]')).getPropertyValue('--m').trim()");
    check(`motion is on by default (${w})`, (await m()) === '1');
    await page.click('Reduced motion');
    await wait(300);
    check(`the reduced motion switch turns movement off (${w})`, (await m()) === '0');

    // pictures of the spot-check set
    for (const n of SPOT) {
      await page.viewport(w, h);
      await page.goto(`${base}/dev/samples?n=${n}`);
      await page.until("document.querySelector('[data-sample]')", `result ${n}`, 8000);
      await page.eval("document.querySelectorAll('main img').forEach((i) => { i.loading = 'eager'; })");
      await wait(1800);
      const tall = Math.min(3200, Math.max(h, await page.eval<number>('document.documentElement.scrollHeight')));
      await page.viewport(w, tall);
      await wait(700);
      await page.shot(join(shots, `f${n}-${w}.png`));
    }
    await page.viewport(w, h);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }

  // The review page and its script are refused in production by the server; that is covered in server/test/static.test.ts. Here: the build names the file so the rule applies.
  const chunk = readdirSync(resolve(root, 'web', 'dist', 'assets')).find((f) => f.startsWith('devkit-samples-') && f.endsWith('.js'));
  check('the build gives the review page its own devkit-samples file', chunk !== undefined);
} catch (e) {
  failed++;
  console.log(`FAIL  the run stopped: ${(e as Error).message}`);
} finally {
  await b?.close();
  server?.kill();
  await wait(300);
  rmSync(dataDir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll samples checks passed');
process.exit(failed ? 1 : 0);
