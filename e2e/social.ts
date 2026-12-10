// Social sign-in in a real browser, against the pretend provider: a new person, a returning person, someone whose e-mail already has an account,
// an e-mail that is not confirmed, an administrator, a cancel, and the methods card in Settings. At 1440 and 390 wide, with a picture of each screen
// saved to evidence/social. It starts its own copy of the app on port 8095 with a fresh sample database and the pretend provider switched on.
// Run:  node --env-file=.local/env e2e/social.ts        (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const root = resolve(import.meta.dirname, '..');
const shots = resolve(root, '..', 'evidence', 'social');
const PORT = Number(process.env.E2E_PORT ?? 8095);
const base = `http://127.0.0.1:${PORT}`;
const password = process.env.SEED_PASSWORD ?? '';
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-social-'));
const env = {
  ...process.env,
  ACTIGEN_DATA_DIR: dataDir,
  ACTIGEN_PORT: String(PORT),
  ACTIGEN_API_PER_MINUTE: '60000',
  ACTIGEN_DEV_IDP: '1',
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
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/social.ts');
  mkdirSync(shots, { recursive: true });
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
  const go = async (to: string): Promise<void> => {
    await page.goto(base + to);
    await ready();
  };
  const snap = async (tag: string, w: number): Promise<void> => {
    await wait(700);
    await page.shot(join(shots, `${tag}-${w}.png`));
  };
  /** Clicks a social button on the sign-in page and picks a person on the pretend provider's page. */
  const via = async (provider: string, who: string, w: number, tag = ''): Promise<void> => {
    await go('/signin');
    await page.eval(
      `[...document.querySelectorAll('a.sso')].find((a) => a.textContent.trim().endsWith(${JSON.stringify(provider)})).click()`,
    );
    await page.until("location.pathname.startsWith('/dev-idp/')", 'the pretend provider page', 8000);
    if (tag) await snap(`${tag}-provider`, w);
    await page.eval(`document.querySelector('a.who[href*="who=${who}"]').click()`);
    await page.until("!location.pathname.startsWith('/dev-idp/') && !location.pathname.startsWith('/api/')", 'back in ACTIGEN', 10000);
    await ready().catch(() => undefined);
    await wait(400);
  };
  const pick = (title: string): Promise<boolean> =>
    page.eval<boolean>(
      `(() => { const c = [...document.querySelectorAll('.acct')].find((x) => x.textContent.includes(${JSON.stringify(title)})); if (!c) return false; c.click(); return true; })()`,
    );
  const tick = (): Promise<boolean> =>
    page.eval<boolean>("(() => { const c = document.querySelector('[role=checkbox]'); if (!c) return false; c.click(); return true; })()");

  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.viewport(w, h);
    const [newOne, orgOne, orgName] =
      w === 1440 ? (['asha', 'ruth', 'Mensah Records'] as const) : (['kofi', 'mei', 'Tanaka Family Archive'] as const);
    const label = (n: string): string => `${n} (${w})`;

    // 1. a brand-new person, an individual
    await via('Google', newOne, w, 'new-1');
    check(label('a new person is sent to "One more step"'), (await path()) === '/signin/social');
    let text = await page.text();
    check(
      label('it says what will happen and offers the three kinds of account'),
      text.includes('One more step') && text.includes('Individual') && text.includes('Enterprise') && text.includes('Archives'),
    );
    check(
      label('Continue waits for the terms to be ticked'),
      await page.eval<boolean>("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Continue').disabled"),
    );
    await snap('new-2-one-more-step', w);
    await tick();
    await pick('Enterprise');
    await wait(300);
    check(
      label('an organisation needs a name'),
      (await page.text()).includes('Organisation name') &&
        (await page.eval<boolean>("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Continue').disabled")),
    );
    await snap('new-3-organisation-name', w);
    await pick('Individual');
    await wait(200);
    await page.click('Continue');
    await page.until("location.pathname === '/welcome'", 'the first-run guide', 10000);
    await page.until(
      "document.body.innerText.includes('Continue to Home') && document.body.innerText.toLowerCase().includes('first run')",
      'the guide bar',
      8000,
    );
    check(
      label('the new person lands on the first-run guide'),
      (await page.text()).toLowerCase().includes('first run') && (await page.text()).includes('Continue to Home'),
    );
    await snap('new-4-first-run', w);
    await page.click('Continue to Home');
    await page.until("location.pathname === '/app/home'", 'Home', 8000);
    await ready();
    check(
      label('an Individual lands on the simple Home'),
      (await page.text()).includes('Documents') && (await page.text()).includes('Photos'),
    );
    await snap('new-5-home', w);

    // 2. coming back
    await page.clearSite();
    await via('Google', newOne, w, 'returning-1');
    await page.until("location.pathname === '/app/home'", 'Home for the returning person', 10000);
    await ready();
    check(label('a returning person goes straight to Home'), (await path()) === '/app/home');
    await snap('returning-2-home', w);

    // 3. an organisation: Archives, first administrator, Studio
    await page.clearSite();
    await via('Microsoft', orgOne, w);
    await pick('Archives');
    await page.fill('Organisation name', orgName);
    await tick();
    await wait(200);
    await snap('org-1-one-more-step', w);
    await page.click('Continue');
    await page.until("location.pathname === '/welcome'", 'the first-run guide for an organisation', 10000);
    await page.until(
      "document.body.innerText.includes('Continue to Home') && document.body.innerText.toLowerCase().includes('first run')",
      'the guide bar',
      8000,
    );
    check(
      label('an Archives person is told the guide is for Archives'),
      (await page.text()).includes('This guide is for an Archives account.'),
    );
    await page.click('Continue to Home');
    await page.until("location.pathname === '/app/home'", 'Studio home', 8000);
    await ready();
    check(
      label('an Archives person lands on Home as the first administrator of their own space'),
      (await path()) === '/app/home' && (w < 700 || (await page.text()).includes(orgName)),
    );
    await snap('org-2-studio-home', w);

    // 4. someone whose e-mail already has an account: proves it with the password first
    await page.clearSite();
    const joined = w === 1440 ? 'Apple' : 'Microsoft'; // a login can be linked once, and this run keeps one database
    await via(joined, 'liam', w, 'link-1');
    check(
      label('an existing account asks for its password first'),
      (await path()) === '/signin/social' && (await page.text()).includes('Confirm it is you'),
      `${await path()} :: ${(await page.text()).slice(0, 200).replace(/\s+/g, ' ')}`,
    );
    await snap('link-2-confirm', w);
    await page.fill('Password', `${password}x`);
    await page.eval("document.querySelector('button[type=submit]').click()");
    await page.until("document.querySelector('.hint.err')", 'the wrong-password words', 8000);
    check(label('a wrong password is explained and links nothing'), (await path()) === '/signin/social');
    await snap('link-3-wrong-password', w);
    await page.fill('Password', password);
    await page.eval("document.querySelector('button[type=submit]').click()");
    await page.until("location.pathname === '/app/home'", 'Home after linking', 10000);
    check(label('the right password links the login and signs in'), (await path()) === '/app/home');

    // 5. Settings lists the ways to sign in
    await go('/app/settings');
    // An Individual account has the typed settings screen, where sign-in lives on its own tab.
    await page.eval("[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.includes('Sign-in and security'))?.click()");
    await page.until("document.body.innerText.includes('Sign-in methods')", 'the sign-in methods card', 8000);
    text = await page.text();
    check(
      label('Settings lists the new login and Password, and the login can be unlinked'),
      text.includes(joined) && text.includes('Password') && text.includes('Unlink'),
    );
    await page.eval(
      "[...document.querySelectorAll('.card, section')].find((c) => c.textContent.includes('Sign-in methods')).scrollIntoView({ block: 'end' })",
    );
    await snap('settings-methods', w);

    // 6. an e-mail the provider has not confirmed, an administrator, a cancel
    await page.clearSite();
    await via('Google', 'chloe', w);
    check(
      label('an e-mail that is not confirmed stops at sign-in with plain words'),
      (await path()) === '/signin' && (await page.text()).includes('has not confirmed your e-mail'),
    );
    await snap('fail-1-unverified', w);
    await page.clearSite();
    await via('Google', 'sam', w);
    check(
      label('an administrator is told this account cannot sign in this way'),
      (await path()) === '/signin' && (await page.text()).includes('cannot sign in this way'),
    );
    await snap('fail-2-blocked', w);
    await page.clearSite();
    await go('/signin');
    await page.eval("[...document.querySelectorAll('a.sso')].find((a) => a.textContent.trim().endsWith('Facebook')).click()");
    await page.until("location.pathname.startsWith('/dev-idp/')", 'the pretend provider page', 8000);
    await page.eval("document.querySelector('a.no').click()");
    await page.until("location.pathname === '/signin'", 'sign-in after cancel', 8000);
    await ready();
    check(label('cancelling at the provider says so'), (await page.text()).includes('Sign-in was cancelled'));
    await snap('fail-3-cancelled', w);
    await page.clearSite();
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
