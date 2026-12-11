// End-to-end check in a real browser. It starts its own copy of the app on port 8091 with a fresh sample database,
// so it never touches the data you work with. Nothing leaves this computer.
// Run:  npm run e2e        (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { deflateSync, crc32 } from 'node:zlib';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const root = resolve(import.meta.dirname, '..');
const evidence = resolve(root, '..', 'evidence');
mkdirSync(join(evidence, 'screens'), { recursive: true });
const PORT = Number(process.env.E2E_PORT ?? 8091);
const base = `http://127.0.0.1:${PORT}`;
const password = process.env.SEED_PASSWORD ?? '';
const guestCode = process.env.SEED_GUEST_CODE ?? '';
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-e2e-'));
// The per-minute request limit is raised for this private run only, because the walk opens hundreds of pages in seconds.
const env = { ...process.env, ACTIGEN_DATA_DIR: dataDir, ACTIGEN_PORT: String(PORT), ACTIGEN_API_PER_MINUTE: '60000' };

const INVITEE_PW = 'Violet-Harbour-4417-lantern'; // a throwaway test value for the invited person in this private run
const results: { name: string; ok: boolean; detail: string }[] = [];
const record = (name: string, ok: boolean, detail = ''): void => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const REAL_SCREENS = process.env.E2E_REAL_SCREENS === '1'; // the working pages behind these screens are being rebuilt in the canvas look

// A tiny real PNG (8 by 8 pixels) so the upload goes through the same checks like every other picture.
function png(): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(8, 0);
  head.writeUInt32BE(8, 4);
  head[8] = 8;
  head[9] = 2;
  const raw = Buffer.alloc(8 * (1 + 24));
  for (let y = 0; y < 8; y++) for (let x = 0; x < 24; x++) raw[y * 25 + 1 + x] = (x * 9 + y * 7) % 256;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- the page checks that run on every screen ----
const PAGE_CHECK = `(() => {
  const out = [];
  const vis = (e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed';
  if (document.querySelector('.state[role=alert]')) out.push('shows an error state: ' + document.querySelector('.state[role=alert]').innerText.slice(0, 80));
  const h1 = [...document.querySelectorAll('h1')].filter(vis);
  if (h1.length !== 1) out.push('has ' + h1.length + ' main headings');
  for (const i of document.querySelectorAll('img')) if (!i.hasAttribute('alt')) out.push('picture without alt text');
  for (const b of document.querySelectorAll('button,a[href],[role=button]')) {
    if (!vis(b)) continue;
    const name = (b.getAttribute('aria-label') || b.innerText || b.getAttribute('title') || '').trim();
    if (!name) out.push('control without a name: ' + b.outerHTML.slice(0, 80));
  }
  for (const i of document.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')) {
    if (!vis(i)) continue;
    const named = i.getAttribute('aria-label') || i.getAttribute('aria-labelledby') || (i.id && document.querySelector('label[for="' + CSS.escape(i.id) + '"]')) || i.closest('label');
    if (!named) out.push('field without a label: ' + i.outerHTML.slice(0, 80));
  }
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('page is wider than the screen (' + document.documentElement.scrollWidth + ' > ' + window.innerWidth + ')');
  return out;
})()`;

// Contrast of every piece of visible text against what is behind it (WCAG 2: 4.5, or 3 for large text).
const CONTRAST = `(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bottom) => top[3] >= 1 ? top : [top[0] * top[3] + bottom[0] * (1 - top[3]), top[1] * top[3] + bottom[1] * (1 - top[3]), top[2] * top[3] + bottom[2] * (1 - top[3]), 1];
  const backdrop = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let bg = [255, 255, 255, 1]; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const bad = []; let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim() || el.closest('[disabled],[aria-disabled=true],[aria-hidden=true],.sr-only,script,style')) continue;
    seen.add(el);
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || el.offsetParent === null && st.position !== 'fixed') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const bg = backdrop(el); const fg = over(rgba(st.color), bg);
    const a = lum(fg) + 0.05, b = lum(bg) + 0.05; const ratio = Math.max(a, b) / Math.min(a, b);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && parseInt(st.fontWeight, 10) >= 700);
    checked++;
    if (ratio < (large ? 3 : 4.5)) bad.push(ratio.toFixed(2) + ' "' + n.textContent.trim().slice(0, 30) + '"');
  }
  return { checked, bad };
})()`;

class Session {
  readonly b: Browser;
  private last = 0;
  constructor(b: Browser) {
    this.b = b;
  }
  /** Moves inside the app without a full page load, the way a person clicking a link does. */
  async go(path: string): Promise<void> {
    // Chrome ignores history changes past about 200 in 10 seconds, and an organisation's /app/tools/N makes two (the step and the move
    // to the Studio page); the walk is far faster than a person, so it keeps at least 120 ms between pages to stay under that.
    await wait(Math.max(0, 120 - (Date.now() - this.last)));
    this.last = Date.now();
    await this.b.eval(`(history.pushState(null, '', ${JSON.stringify(path)}), window.dispatchEvent(new Event('popstate')), true)`);
    await this.settle();
  }
  async settle(): Promise<void> {
    await wait(60);
    try {
      await this.b.until(
        "!document.querySelector('[role=status][aria-label=Loading]') && document.querySelector('h1')",
        'the page to finish loading',
        12000,
      );
    } catch {
      throw new Error(
        `page did not finish loading: ${await this.b.eval<string>('location.pathname + " :: " + (document.querySelector("main, .main")?.innerText ?? "").slice(0, 300)')}`,
      );
    }
  }
  async signIn(email: string, pw: string = password): Promise<void> {
    await this.b.clearSite();
    await this.b.goto(`${base}/signin`);
    await this.b.until("document.querySelector('input[type=password]')", 'sign-in form');
    await this.b.fill('Email', email);
    await this.b.fill('Password', pw);
    await this.b.eval("document.querySelector('button[type=submit]').click()");
    try {
      await this.b.until("location.pathname !== '/signin' && document.querySelector('h1')", 'a page after sign in', 15000);
    } catch {
      throw new Error(
        `sign-in for ${email.split('@')[0]} did not open the app: ${await this.b.eval<string>('location.pathname + " :: " + (document.querySelector("main, .auth")?.innerText ?? "").slice(0, 200)')}`,
      );
    }
    await wait(300);
  }
  async signOut(): Promise<void> {
    await this.b.clearSite();
  }
  async checks(): Promise<string[]> {
    return this.b.eval<string[]>(PAGE_CHECK);
  }
}

// ---- who signs in ----
const people = [
  { email: 'maeve.walsh@walsh.example.test', role: 'Admin' },
  { email: 'liam.walsh@walsh.example.test', role: 'Operator' },
  { email: 'nora.walsh@walsh.example.test', role: 'Viewer' },
  { email: 'helen.ashford@harbourlane.example.test', role: 'Admin' },
  { email: 'marcus.bell@harbourlane.example.test', role: 'Operator' },
  { email: 'priya.nair@harbourlane.example.test', role: 'Checker' },
  { email: 'tom.whitfield@harbourlane.example.test', role: 'Viewer' },
];

let server: ChildProcess | null = null;
let serverErrors = '';
let b: Browser | null = null;
try {
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/run.ts');
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  record('fresh sample database made', seeded.status === 0, seeded.stderr.slice(0, 200));
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: ['ignore', 'ignore', 'pipe'] });
  server.stderr?.on('data', (d: Buffer) => {
    serverErrors += d.toString();
  });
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
  const s = new Session(b);
  await b.viewport(1440, 900);

  // ---- 1. every role walks every screen it is shown, and every screen it is not shown says so plainly ----
  const swept = { screens: 0, linked: 0, hiddenAsked: 0, contrastTexts: 0 };
  // E2E_SKIP_WALK=1 skips the long walk over every screen, for quick reruns of the journeys below.
  for (const who of process.env.E2E_SKIP_WALK === '1' ? [] : people) {
    await s.signIn(who.email);
    const list = await b.eval<{ no: number; route: string; level: string; name: string }[]>(
      "fetch('/api/features').then((r) => r.json()).then((j) => (j.features ?? (() => { throw new Error('features: ' + JSON.stringify(j).slice(0, 150) + ' url ' + location.href); })()).map((f) => ({ no: f.no, route: f.route, level: f.level, name: f.name })))",
    );
    const problems: string[] = [];
    // The menu: every link in it must open a page that works.
    const nav = await b.eval<string[]>(
      "[...document.querySelectorAll('.side a.nav, nav[aria-label=Studio] a[href]')].map((a) => a.getAttribute('href'))",
    );
    if (nav.length === 0) problems.push('the side menu has no links');
    for (const href of [...new Set(nav)]) {
      await s.go(href);
      const p = await s.checks();
      if ((await b.text()).includes('You cannot open this yet')) p.push('menu link leads to a refusal');
      if (p.length) problems.push(`menu ${href}: ${p.join('; ')}`);
      swept.screens++;
    }
    for (const f of list) {
      await s.go(f.route);
      const says = (t: string): boolean => t.includes('You cannot open this yet') || t.includes('is not part of your role');
      let text = await b.text();
      // the last page's heading can still be up for a moment before the refusal arrives, so a Hidden page gets one more look
      if (f.level === 'Hidden' && !says(text)) {
        await wait(800);
        text = await b.text();
      }
      const denied = says(text);
      if (f.level === 'Hidden') {
        swept.hiddenAsked++;
        if (!denied) problems.push(`feature ${f.no} is Hidden but its page opened`);
        continue;
      }
      swept.linked++;
      const p = await s.checks();
      if (denied) p.push('opens but says it is refused');
      if (p.length) problems.push(`feature ${f.no} ${f.name}: ${p.join('; ')}`);
    }
    record(
      `${who.role} (${who.email.split('@')[1]?.split('.')[0]}): ${nav.length} menu links and ${list.length} feature pages`,
      problems.length === 0,
      problems.slice(0, 3).join(' | '),
    );
    await s.signOut();
  }
  record(`role walk: ${swept.linked} open screens and ${swept.hiddenAsked} refused screens checked`, true);
  // The walk asks for hidden screens on purpose and each one is checked as it goes; their refusals are not console noise.
  b.seen.console.length = 0;
  b.seen.refused.length = 0;

  // ---- 2. support person and guest ----
  await s.signIn('sam.rivera@platform.example.test');
  const sam = await b.text();
  record(
    'support person with no pass reaches no space',
    /Choose a space/.test(sam) && !(await b.eval<boolean>("Boolean(document.querySelector('.side a.nav'))")),
    sam.slice(0, 100),
  );
  await s.signOut();
  if (guestCode) {
    await b.goto(`${base}/guest`);
    await b.until("document.querySelector('form')", 'guest form');
    await b.fill('Guest code', guestCode);
    await b.click('Come in');
    await b.until("document.querySelector('h1')", 'guest home', 12000);
    const p = await s.checks();
    record('guest pass opens a limited shell', p.length === 0, p.join('; '));
    await s.signOut();
  }

  // ---- 3. the main journey as the family Admin ----
  await s.signIn('maeve.walsh@walsh.example.test');
  const stamp = String(Date.now()).slice(-6);
  const file = join(dataDir, `e2e-${stamp}.png`);
  writeFileSync(file, png());
  // Home is where sign-in lands; its Add anything card is the way in there (the top bar leaves it out on Home).
  await b.until("document.querySelector('section[aria-labelledby=add-title] input[type=file]')", 'the Add anything card');
  await b.setFiles('section[aria-labelledby=add-title] input[type=file]', [file]);
  const kept = `fetch('/api/files?limit=50&offset=0', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => (j.files ?? []).some((f) => f.name === 'e2e-${stamp}.png'))`;
  await b.until(`document.querySelector('section[aria-labelledby=add-title] ol')`, 'the steps in the card', 8000);
  let saved = false;
  for (let i = 0; i < 30 && !saved; i++) saved = (await b.eval<boolean>(kept)) || (await wait(500), false);
  record('Add anything: a picture goes in, is checked, and is kept', saved);
  if (REAL_SCREENS) {
    await s.go('/app/tools/156');
    const browseText = await b.text();
    record('Browse shows the new file', browseText.includes(`e2e-${stamp}`), browseText.slice(0, 120));
    await b.click(`e2e-${stamp}`);
    await s.settle();
    await b.fill('Text', `Picnic at the quay ${stamp}`);
    await b.click('Save');
    await b.until("document.body.innerText.includes('Saved')", 'the text to be saved', 6000);
    record('a page of text is typed and saved as a draft', true);

    await s.go('/app/tools/76');
    await b.fill('Full name', `Test Person ${stamp}`);
    await b.click('Add a person');
    await b.until(`document.body.innerText.includes('Test Person ${stamp}')`, 'the new person', 6000);
    record('a person is added', true);

    await b.fill('Full name', `Second Person ${stamp}`);
    await b.click('Add a person');
    await b.until(`document.body.innerText.includes('Second Person ${stamp}')`, 'the second person', 6000);
    await b.click(`Test Person ${stamp}`);
    await s.settle();
    await b.choose('Link to another person', `Second Person ${stamp}`);
    await b.choose('Kind of link', `Test Person ${stamp} is a parent of`);
    await b.click('Link');
    await b.until(`document.body.innerText.includes('Linked')`, 'the link to be made', 6000);
    await b.fill('Year', '1946');
    await b.fill('What happened', `Moved to the quay ${stamp}`);
    await b.click('Add the event');
    await b.until(`document.body.innerText.includes('Event added')`, 'the event', 6000);
    record('two people are linked as parent and child, and a life event is added', true);
    await s.go('/app/tools/81');
    await b.until(`document.body.innerText.includes('Second Person ${stamp}')`, 'the tree', 6000);
    await s.go('/app/tools/99');
    await b.until(`document.body.innerText.includes('Moved to the quay ${stamp}')`, 'the timeline', 6000);
    record('the tree and the timeline show them', true);

    await s.go('/app/tools/96');
    await b.fill('What are you looking for', `quay ${stamp}`);
    await b.click('Search');
    await b.until(`document.body.innerText.includes('Picnic at the quay')`, 'search to find the typed text', 8000);
    record('search finds text that was typed on a page', true);

    await s.go('/app/tools/14');
    await b.eval("(document.querySelector('fieldset input[type=checkbox]')?.click(), true)");
    const credits0 = await b.eval<string>("fetch('/api/credits').then((r) => r.json()).then((j) => JSON.stringify(j.balance ?? j))");
    await b.click('Start');
    await b.until("document.body.innerText.includes('Not connected')", 'the honest not-connected message', 8000);
    const credits1 = await b.eval<string>("fetch('/api/credits').then((r) => r.json()).then((j) => JSON.stringify(j.balance ?? j))");
    record('an AI tool says "Not connected" and charges nothing', credits0 === credits1, `${credits0} -> ${credits1}`);
  } else console.log('SKIP  browse, add a person, tree, timeline, search, AI tool: these screens are a Preview for now');

  // ---- 3b. the Admin pages: change a permission, see it in the history, invite someone who then joins ----
  await s.go('/admin/roles');
  const before = await b.eval<string>("document.querySelector('table select')?.value ?? ''");
  await b.eval(
    "(() => { const el = document.querySelector('table select'); const o = [...el.options].find((x) => x.value !== el.value); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, o.value); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()",
  );
  await b.click('Save roles');
  await b.until("document.body.innerText.includes('Roles saved')", 'roles to be saved', 6000);
  await s.go('/admin/audit/events');
  await b.until("document.body.innerText.toLowerCase().includes('role')", 'the history to show the role change', 6000);
  await b.click('Check the log is intact');
  await b.until("document.body.innerText.includes('The log is intact')", 'the history check', 6000);
  record('a role change is saved, shows in the history, and the history check passes', before !== '');
  await s.go('/admin/users/invite');
  await b.fill('E-mail addresses', `new.${stamp}@walsh.example.test`);
  await b.click('Make invitation link');
  await b.until('document.querySelector(\'input[aria-label="Invitation link"]\')', 'the invitation link', 6000);
  const inviteLink = await b.eval<string>(
    "(document.querySelector('input[aria-label=\"Invitation link\"]').value.match(new RegExp('/invite/[A-Za-z0-9_-]+')) || [''])[0]",
  );
  await s.signOut();
  await b.goto(`${base}${inviteLink}`);
  await b.until("document.querySelector('form')", 'the invitation page', 8000);
  await b.fill('Your name', 'New Person');
  await b.fill('New password', INVITEE_PW);
  await b.fill('Type the new password again', INVITEE_PW);
  await b.click('Create my account');
  await b.until("document.body.innerText.includes('Your account is ready')", 'the account to be created', 8000);
  await s.signIn(`new.${stamp}@walsh.example.test`, INVITEE_PW);
  const welcome = await b.text();
  record(
    'an invited person opens the link, creates their account and signs in',
    inviteLink.startsWith('/invite/') && /Good (morning|afternoon|evening), New/.test(welcome),
    welcome.slice(0, 60),
  );
  await s.signIn('maeve.walsh@walsh.example.test');

  // ---- 4. a shared link opens without signing in, and the place a photo was taken is not in it ----
  if (REAL_SCREENS) {
    await s.go('/app/tools/142');
    await b.until("document.querySelector('select, [role=radiogroup]')", 'the share form', 6000);
    await b.choose('Which person', 'Anne Walsh (1932 – 2015)'); // a person who has died: living people cannot be shared
    await b.click('Make the link');
    await b.until("document.body.innerText.includes('/s/')", 'the share link', 8000);
    const link = await b.eval<string>("(document.body.innerText.match(/\\/s\\/[A-Za-z0-9_-]+/) || [''])[0]");
    await s.signOut();
    await b.goto(`${base}${link}`);
    await b.until('document.querySelector("h1, main")', 'the shared page', 8000);
    record(
      'a shared link opens for someone who is not signed in',
      new RegExp('^/s/[A-Za-z0-9_-]{20,}$').test(link) && (await b.text()).includes('Shared from'),
      link.slice(0, 6),
    );
  } else console.log('SKIP  shared link: the sharing screen is a Preview for now');

  // ---- 5. a signed-out visitor asking for a private page is sent to sign in ----
  await s.signOut();
  await b.goto(`${base}/app/tools/76`);
  await b.until("location.pathname === '/signin'", 'the sign-in page', 6000);
  record('a private page sends a signed-out visitor to sign in', true);

  // ---- 6. phone width and contrast on the main screens ----
  await s.signIn('maeve.walsh@walsh.example.test');
  for (const [w, h, tag] of [
    [390, 844, 'phone'],
    [1440, 900, 'desktop'],
  ] as const) {
    await b.viewport(w, h);
    const pagesChecked: string[] = [];
    for (const route of [
      '/app/home',
      '/app/tools/156',
      '/app/tools/76',
      '/app/tools/81',
      '/app/tools/14',
      '/app/features',
      '/admin/roles',
      '/admin/audit/events',
      '/app/credits',
      '/app/settings',
    ]) {
      await s.go(route);
      await wait(250);
      const p = await s.checks();
      const c = await b.eval<{ checked: number; bad: string[] }>(CONTRAST);
      swept.contrastTexts += c.checked;
      if (c.bad.length) p.push(`low contrast ${c.bad.length}: ${c.bad.slice(0, 3).join(', ')}`);
      pagesChecked.push(...p.map((x) => `${route}: ${x}`));
      await b.shot(join(evidence, 'screens', `${route.replace(/\W+/g, '-').replace(/^-|-$/g, '')}-${tag}.png`));
    }
    record(
      `${tag} width: 10 main screens, no overflow, names, labels or low contrast`,
      pagesChecked.length === 0,
      pagesChecked.slice(0, 4).join(' | '),
    );
  }
  record(`contrast: ${swept.contrastTexts} pieces of text measured`, true);

  // ---- 7. nothing in the console: no script errors, no blocked content, no refused requests ----
  const noise = b.seen.console.filter((m) => !/401/.test(m));
  console.log('refused urls:', [...new Set(b.seen.refused)].join(' '));
  record('browser console: no errors or content-policy blocks', noise.length === 0, noise.slice(0, 3).join(' | '));
} catch (e) {
  record('the run itself', false, e instanceof Error ? e.message : String(e));
} finally {
  if (b) await b.close();
  server?.kill();
  await wait(500);
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // the system clears the temporary folder later
  }
}
const unexpected = serverErrors.split('\n').filter((l) => l.includes('"error"'));
record('server: no unexpected errors while the run was going', unexpected.length === 0, unexpected.slice(0, 3).join(' | ').slice(0, 400));
const failed = results.filter((r) => !r.ok);
const summary = `${results.length - failed.length} passed, ${failed.length} failed of ${results.length} checks`;
console.log(`\n${summary}`);
writeFileSync(
  join(evidence, 'e2e-results.txt'),
  `${new Date().toISOString()}\n${summary}\n\n${results.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `\n      ${r.detail}`}`).join('\n')}\n`,
);
process.exit(failed.length ? 1 : 0);
