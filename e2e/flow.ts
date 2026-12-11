// The public flow in a real browser: landing page, its buttons, sign-up and sign-in screens, the things that cannot work on this computer
// (they must say "Not connected"), a wrong password, and the way in to Home for a sample user. It starts its own copy of the app on port
// 8093 with a fresh sample database, so it never touches the data you work with. Nothing leaves this computer.
// Run:  node --env-file=.local/env e2e/flow.ts        (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const root = resolve(import.meta.dirname, '..');
const PORT = Number(process.env.E2E_PORT ?? 8093);
const base = `http://127.0.0.1:${PORT}`;
const password = process.env.SEED_PASSWORD ?? '';
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-flow-'));
// The pretend sign-in provider and SMTP are kept off here, so the social buttons say Not connected and mail goes to the local mailbox.
const env = {
  ...process.env,
  ACTIGEN_DATA_DIR: dataDir,
  ACTIGEN_PORT: String(PORT),
  ACTIGEN_API_PER_MINUTE: '60000',
  ACTIGEN_DEV_IDP: '0',
  ACTIGEN_SMTP_URL: '',
  ACTIGEN_MAIL_FROM: '',
};
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};

let server: ChildProcess | null = null;
let b: Browser | null = null;
try {
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/flow.ts');
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  if (seeded.status !== 0) throw new Error(`seed failed: ${seeded.stderr.slice(0, 300)}`);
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
  const path = (): Promise<string> => page.eval<string>('location.pathname');
  const ready = (): Promise<void> =>
    page.until("document.querySelector('.fr, .lp') && !document.querySelector('[role=status][aria-label=Loading]')", 'a page', 10000);
  const notConnected = async (what: string): Promise<boolean> => {
    await page
      .until(`document.body.innerText.includes(${JSON.stringify(`Not connected: ${what}`)})`, `a "Not connected" notice for ${what}`, 3000)
      .catch(() => undefined);
    return (await page.text()).includes(`Not connected: ${what}`);
  };
  const go = async (to: string): Promise<void> => {
    await page.goto(base + to);
    await ready();
  };
  await page.viewport(1440, 900);

  // 1. the landing page is the first page, with its buttons
  await go('/');
  check(
    'the first page is the landing page, not the sign-in',
    (await path()) === '/' && (await page.text()).includes('Everything you kept'),
  );
  const look = await page.eval<{ font: string; logo: number }>(
    `({ font: getComputedStyle(document.querySelector('h1')).fontFamily, logo: document.querySelector('img').getBoundingClientRect().height })`,
  );
  check('the landing page uses the canvas font and logo size', look.font.includes('DM Sans') && look.logo < 100, JSON.stringify(look));
  await page.click('Start free');
  await page.until("location.pathname === '/signup'", 'sign-up page');
  await ready();
  check('"Start free" opens the sign-up page', (await page.text()).includes('Create your account'));
  // sign-up for real: Check your e-mail, the link from the local mailbox, confirmed, and into the first-run guide
  const newcomer = `flow-${Date.now()}@example.test`;
  await page.fill('Your name', 'Flow Tester');
  await page.fill('Email', newcomer);
  await page.fill('Password', 'Violet-Harbour-4417-lantern');
  await page.click('Create account');
  await page.until("document.body.innerText.includes('Check your e-mail')", 'the Check your e-mail step', 8000).catch(() => undefined);
  const sent = await page.text();
  check(
    '"Create account" asks to check the e-mail and offers the local mailbox',
    sent.includes('Check your e-mail') && sent.includes(newcomer) && sent.includes('Open the local mailbox'),
  );
  await page.goto(base + '/dev/mail'); // the mailbox is a plain page, outside the board frame
  await page
    .until('document.querySelector(\'a[href^="/verify/"]\')', 'the confirmation link in the local mailbox', 8000)
    .catch(() => undefined);
  check('the local mailbox holds the confirmation e-mail', (await page.text()).includes(newcomer));
  await page.eval('document.querySelector(\'a[href^="/verify/"]\').click()');
  await page.until("location.pathname === '/welcome'", 'the first-run guide after confirming', 10000).catch(() => undefined);
  check('the link confirms the address, signs in and opens the first-run guide', (await path()) === '/welcome');
  await page.clearSite();
  await go('/signup');
  await page.eval("[...document.querySelectorAll('[role=radio]')].find((x) => x.textContent.includes('Enterprise')).click()");
  await page.until("location.pathname === '/signup/organisation'", 'organisation sign-up');
  await page.until("document.body.innerText.includes('Organisation name')", 'the organisation form', 5000).catch(() => undefined);
  check('choosing Enterprise opens the organisation sign-up', (await page.text()).includes('Organisation name'));
  await page.fill('Password', 'Violet-Harbour-4417');
  check('the strength bar follows the typing', (await page.text()).includes('Good') || (await page.text()).includes('Strong'));

  // 2. the landing page links and the compare slider
  await go('/');
  await page.click('Pricing');
  await wait(1200);
  check('"Pricing" scrolls to the prices', (await page.eval<number>('window.scrollY')) > 3000);
  await go('/');
  await page.eval("document.querySelector('[role=slider]').focus()");
  const before = await page.eval<number>("Number(document.querySelector('[role=slider]').getAttribute('aria-valuenow'))");
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  await wait(100);
  const after = await page.eval<number>("Number(document.querySelector('[role=slider]').getAttribute('aria-valuenow'))");
  check('the before and after handle moves with the arrow keys', after < before, `${before} to ${after}`);
  await page.click('Talk to us');
  check('"Talk to us" says it is not connected', await notConnected('the contact form'));

  // 3. sign-in screen: things that cannot work, a wrong password, forgotten password, single sign-on
  await go('/');
  await page.click('Sign in');
  await page.until("location.pathname === '/signin'", 'sign-in page');
  await ready();
  for (const [button, what] of [
    ['Google', 'Google sign-in'],
    ['Microsoft', 'Microsoft sign-in'],
    ['Apple', 'Apple sign-in'],
    ['Facebook', 'Facebook sign-in'],
  ] as const) {
    await page.eval(
      `[...document.querySelectorAll('a.sso')].find((a) => a.textContent.trim().endsWith(${JSON.stringify(button)})).click()`,
    );
    check(`${button} says it is not connected`, await notConnected(what));
  }
  // passkeys are real: on a number address (127.0.0.1) the browser refuses, and the page says why in plain words
  await page.click('Sign in with a passkey');
  await page
    .until('/Passkeys need|passkey step|cannot use passkeys/.test(document.body.innerText)', 'the passkey answer', 5000)
    .catch(() => undefined);
  check(
    '"Sign in with a passkey" asks the browser and explains a refusal',
    /Passkeys need|passkey step|cannot use passkeys/.test(await page.text()),
  );
  await page.fill('Email', 'sam.okafor@walsh.example.test');
  await page.fill('Password', `${password}x`);
  await page.eval(`document.querySelector('button[type=submit]').click()`);
  await page.until("document.querySelector('.hint.err')", 'the wrong-password words', 5000).catch(() => undefined);
  check(
    'a wrong password is explained under the field and keeps the page',
    (await path()) === '/signin' && (await page.eval<boolean>("Boolean(document.querySelector('.hint.err'))")),
  );
  await page.click('Single sign-on for your organisation');
  await page.until("location.pathname === '/signin/sso'", 'single sign-on page');
  await ready();
  await page.fill('Work email', 'sam.okafor@walsh.example.test');
  await page.click('Continue with single sign-on');
  await page
    .until("document.body.innerText.includes('Single sign-on is not set up')", 'the single sign-on answer', 5000)
    .catch(() => undefined);
  check('single sign-on says when an address has no setup', (await page.text()).includes('Single sign-on is not set up for this address'));
  await go('/forgot');
  await page.fill('Email', 'sam.okafor@walsh.example.test');
  await page.click('Send me a link');
  await page.until("document.body.innerText.includes('is on its way')", 'the forgot answer', 5000).catch(() => undefined);
  check('forgotten password says a link is on its way', (await page.text()).includes('a link to choose a new password is on its way'));

  // 4. the way in: a sample user signs in and lands on Home
  await go('/signin');
  await page.fill('Email', 'sam.okafor@walsh.example.test');
  await page.fill('Password', password);
  await page.eval(`document.querySelector('button[type=submit]').click()`);
  await page.until("location.pathname === '/app/home'", 'Home after sign-in', 10000);
  await ready();
  const home = await page.text();
  check('a sample user signs in and lands on Home', home.includes('Documents') && home.includes('Photos') && home.includes('186'));
  await go('/');
  await page.until("location.pathname === '/app/home'", 'Home from the landing address when signed in', 6000).catch(() => undefined);
  check('signed in, the first address goes to Home', (await path()) === '/app/home');

  // 5. phone
  await page.clearSite();
  await page.viewport(390, 844);
  await go('/');
  const phone = await page.eval<{ w: number; h: number }>(
    '({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })',
  );
  check('the phone landing page fits the width', phone.w <= 391 && phone.h > 3000, JSON.stringify(phone));
  await page.click('Sign in');
  await page.until("location.pathname === '/signin'", 'phone sign-in');
  await ready();
  await page.fill('Email', 'sam.okafor@walsh.example.test');
  await page.fill('Password', password);
  await page.eval(`document.querySelector('button[type=submit]').click()`);
  await page.until("location.pathname === '/app/home'", 'Home on a phone', 10000);
  check('a sample user signs in on a phone and lands on Home', (await path()) === '/app/home');
} catch (e) {
  failed++;
  console.log(`FAIL  the flow stopped: ${(e as Error).message}`);
} finally {
  await b?.close();
  server?.kill();
  await wait(300);
  rmSync(dataDir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
