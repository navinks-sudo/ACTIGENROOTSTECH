// What every browser run of the Individual screens needs: its own copy of the app on its own port with a fresh sample database, a real Chrome,
// a sign-in as a sample person, and a summary at the end. Nothing leaves this computer; the password comes from SEED_PASSWORD and is never printed.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

export const root = resolve(import.meta.dirname, '..');
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export interface Run {
  page: Browser;
  base: string;
  /** A folder for small files made during the run. Removed at the end. */
  dir: string;
  check: (name: string, ok: boolean, detail?: string) => void;
  /** Saves a picture to evidence/screens/individual/<name>. */
  shot: (name: string) => Promise<void>;
  /** Opens a page of the app at a window size and waits until the given condition is true on it. */
  open: (path: string, w: number, h: number, ready: string) => Promise<void>;
  text: (selector: string) => Promise<string>;
  /** True when nothing runs off the side of the window. */
  fits: () => Promise<boolean>;
  /** Names every control and picture, and finds duplicate ids. Empty when all is well. */
  a11y: () => Promise<string[]>;
  move: (x: number, y: number) => Promise<unknown>;
  box: (selector: string, nth?: number) => Promise<{ x: number; y: number; w: number; h: number }>;
  /** Lines of console and refused-call noise seen so far, other than those that hold any text in `allow`. */
  noise: (...allow: string[]) => string[];
}

/** Runs `steps` against a private copy of the app, signed in as `email` (a sample person), and exits 0 only when every check passed. */
export async function scenario(
  opts: { name: string; port: number; email: string; chrome?: string[] },
  steps: (run: Run) => Promise<void>,
): Promise<never> {
  const shots = process.env.ACTIGEN_SHOTS ?? resolve(root, '..', 'evidence', 'screens', 'individual');
  const port = Number(process.env.E2E_PORT) || opts.port;
  const base = `http://127.0.0.1:${port}`;
  const dir = mkdtempSync(join(tmpdir(), `actigen-${opts.name}-`));
  const env = { ...process.env, ACTIGEN_DATA_DIR: dir, ACTIGEN_PORT: String(port) };
  let failed = 0;
  const check = (name: string, ok: boolean, detail = ''): void => {
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
  };
  let server: ChildProcess | null = null;
  let b: Browser | null = null;
  try {
    const password = process.env.SEED_PASSWORD ?? '';
    if (password.length < 12) throw new Error(`Run with the local settings file: node --env-file=.local/env e2e/${opts.name}.ts`);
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
    b = await Browser.launch(opts.chrome);
    const page = b;
    await page.viewport(1440, 900);
    await page.goto(`${base}/signin`);
    await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
    await page.fill('Email', opts.email);
    await page.fill('Password', password);
    await page.eval("document.querySelector('button[type=submit]').click()");
    await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
    await steps({
      page,
      base,
      dir,
      check,
      shot: (name) => page.shot(join(shots, name)),
      open: async (path, w, h, ready) => {
        await page.viewport(w, h);
        await page.goto(`${base}${path}`);
        await page.until(ready, path, 12000);
        await wait(1200);
      },
      text: (selector) => page.eval(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`),
      fits: () => page.eval<boolean>('document.documentElement.scrollWidth <= window.innerWidth'),
      a11y: () =>
        page.eval<string[]>(`(() => {
          const out = [];
          for (const i of document.querySelectorAll('img')) if (!i.hasAttribute('alt')) out.push('picture without alt');
          for (const el of document.querySelectorAll('button,a[href],[role=button],input,select,textarea')) {
            if (el.offsetParent === null || el.closest('[aria-hidden=true]')) continue;
            const n = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.labels?.[0]?.innerText || '').trim();
            if (!n) out.push('control without a name: ' + el.outerHTML.slice(0, 80));
          }
          const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
          for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) out.push('duplicate id ' + id);
          return out;
        })()`),
      move: (x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
      box: (selector, nth = 0) =>
        page.eval(
          `(() => { const r = document.querySelectorAll(${JSON.stringify(selector)})[${nth}].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
        ),
      noise: (...allow) => [...page.seen.console, ...page.seen.refused].filter((m) => !allow.some((a) => m.includes(a))),
    });
  } catch (e) {
    failed++;
    console.log(`FAIL  the run stopped: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    await b?.close();
    server?.kill();
    await wait(300);
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // the system clears it later
    }
  }
  console.log(failed ? `\n${failed} check(s) failed` : `\nAll ${opts.name} checks passed`);
  process.exit(failed ? 1 : 0);
}
