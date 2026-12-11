// Browser run for the Archives and Admin screens, on my own port (8093) against my own data folder. It signs in as each role, opens the screens,
// runs the page checks (headings, names, overflow, contrast), takes pictures at 1440 and 390 px, and walks the main actions of the collection screen.
// Run:  node --env-file=.local/env e2e/archives.ts [shots]
// With nothing answering on E2E_BASE (default 127.0.0.1:8093) it makes its own fresh sample database, starts its own copy of the app there and stops it at the end.
// If something already answers there it uses that, and the walks that change data (walk, first, admin, keys) need a database that has not been used before.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const base = process.env.E2E_BASE ?? 'http://127.0.0.1:8093';
const password = process.env.SEED_PASSWORD ?? '';
const out = resolve(import.meta.dirname, '..', '..', '..', 'evidence', 'screens', 'archives');
mkdirSync(out, { recursive: true });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Clicks a card or button once it is on the page (lists load after the heading shows). */
const waitClick = async (b: Browser, text: string): Promise<void> => {
  try {
    await b.until(`[...document.querySelectorAll('button,a')].some((x) => x.getAttribute('aria-label') === ${JSON.stringify(text)})`, text);
  } catch (e) {
    throw new Error(
      `${e instanceof Error ? e.message : String(e)} :: ${await b.eval<string>('location.pathname + " :: " + (document.querySelector("main")?.innerText ?? "").slice(0, 200)')}`,
    );
  }
  await b.click(text);
};
const results: { name: string; ok: boolean; detail: string }[] = [];
const record = (name: string, ok: boolean, detail = ''): void => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};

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
  // The shared table clips what does not fit instead of scrolling, so a table wider than its box hides columns.
  for (const t of document.querySelectorAll('table')) {
    const box = t.parentElement;
    const scrolls = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth) return true; return false; };
    if (box && vis(t) && !scrolls(box) && t.getBoundingClientRect().width > box.clientWidth + 1) out.push('a table is wider than its box and hides columns (' + Math.round(t.getBoundingClientRect().width) + ' > ' + box.clientWidth + ')');
  }
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('page is wider than the screen (' + document.documentElement.scrollWidth + ' > ' + window.innerWidth + ')');
  return out;
})()`;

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
    if (!el || seen.has(el) || !n.textContent.trim() || el.closest('[disabled],[aria-disabled=true],.sr-only,script,style,[class*=thumbCaption]')) continue;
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
  constructor(b: Browser) {
    this.b = b;
  }
  /** Moves inside the app without a full page load, the way a person clicking a link does. */
  async go(path: string): Promise<void> {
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
  async signIn(email: string): Promise<void> {
    await this.b.goto('about:blank'); // leave the old page first, so it cannot ask the server after its session is cleared
    await this.b.clearSite();
    await this.b.goto(`${base}/signin`);
    await this.b.until("document.querySelector('input[type=password]')", 'sign-in form');
    await this.b.fill('Email', email);
    await this.b.fill('Password', password);
    await this.b.eval("document.querySelector('button[type=submit]').click()");
    await this.b.until("location.pathname !== '/signin' && document.querySelector('h1')", 'a page after sign in', 15000);
    await wait(300);
  }
  text(): Promise<string> {
    return this.b.eval<string>('document.querySelector("main, .main")?.innerText ?? ""');
  }
}

const RUTH = 'ruth.calder@larkfield.example.test';
const DANIEL = 'daniel.okoro@larkfield.example.test';
const MEI = 'mei.lin@larkfield.example.test';
const GRACE = 'grace.whitlock@larkfield.example.test';
const SAM = 'sam.rivera@platform.example.test';

interface Screen {
  id: string;
  as: string;
  /** Gets to the screen from the signed-in app. */
  open: (s: Session) => Promise<void>;
}
const viaMenu =
  (path: string) =>
  async (s: Session): Promise<void> =>
    s.go(path);
const SCREENS: Screen[] = [
  { id: 'S5-26-collections', as: RUTH, open: viaMenu('/studio/collections') },
  {
    id: 'S5-26',
    as: RUTH,
    open: async (s) => {
      await s.go('/studio/collections');
      await waitClick(s.b, 'Open Walsh and Adams papers');
      await s.settle();
      await s.b.until('document.querySelectorAll(\'ul[aria-label^="Items in"] button\').length > 20', 'the wall');
    },
  },
  { id: 'S3-02', as: RUTH, open: viaMenu('/welcome') },
  { id: 'S5-15', as: RUTH, open: viaMenu('/admin/users') },
  { id: 'S5-16', as: RUTH, open: viaMenu('/admin/audit') },
  { id: 'S5-17', as: RUTH, open: viaMenu('/admin/usage') },
  { id: 'S5-28', as: RUTH, open: viaMenu('/studio/team') },
  { id: 'S5-29', as: SAM, open: viaMenu('/operator') },
  { id: 'S10-16', as: RUTH, open: viaMenu('/admin/navigation') },
  { id: 'S10-01', as: RUTH, open: viaMenu('/admin/roles') },
  { id: 'S10-02', as: RUTH, open: viaMenu('/admin/users/invite') },
  { id: 'S10-03', as: RUTH, open: viaMenu('/admin/roles/new') },
  { id: 'S10-08', as: RUTH, open: viaMenu('/admin/audit/events') },
  { id: 'S10-07', as: RUTH, open: viaMenu('/admin/requests') },
  { id: 'S10-06', as: RUTH, open: viaMenu('/studio/review/approvals') },
  { id: 'S10-05', as: RUTH, open: viaMenu('/admin/approvals/workflows') },
  { id: 'S10-04', as: RUTH, open: viaMenu('/admin/sharing') },
  { id: 'S10-09', as: RUTH, open: viaMenu('/admin/sessions') },
  { id: 'S10-10', as: RUTH, open: viaMenu('/admin/api-keys') },
  { id: 'S10-11', as: RUTH, open: viaMenu('/admin/export-gate') },
  { id: 'S10-12', as: RUTH, open: viaMenu('/admin/support-access') },
  { id: 'S10-13', as: RUTH, open: viaMenu('/admin/privacy-rules') },
  { id: 'S10-17', as: RUTH, open: viaMenu('/admin/credits-by-role') },
  { id: 'reading-room', as: GRACE, open: viaMenu('/studio/reading-room') },
  { id: 'access-rules', as: RUTH, open: viaMenu('/admin/access-rules') },
];

/** The actions of the collection screen, as three different people. It uses up two drafts: make a fresh sample database to run it again. */
async function walk(s: Session): Promise<void> {
  const b = s.b;
  const tiles = (): Promise<number> => b.eval<number>('document.querySelectorAll(\'ul[aria-label^="Items in"] button\').length');
  const openCollection = async (): Promise<void> => {
    await s.go('/studio/collections');
    await waitClick(b, 'Open Walsh and Adams papers');
    await s.settle();
    await b.until(`document.querySelectorAll('ul[aria-label^="Items in"] button').length > 20`, 'the wall');
    await wait(600);
  };
  const pick = (i: number): Promise<unknown> => b.eval(`document.querySelectorAll('ul[aria-label^="Items in"] button')[${i}].click()`);
  const settled = (word: string): Promise<void> =>
    b.until(`document.querySelector('main, .main').innerText.includes(${JSON.stringify(word)})`, word);
  // Each number is drawn twice (the running one and a hidden one for screen readers): read the hidden one, which is always the final value.
  const numbers = (): Promise<string[]> =>
    b.eval<string[]>(
      `[...[...document.querySelectorAll('section')].find((x) => x.querySelector('h2')?.textContent === 'Bulk processing').querySelectorAll('dd')].map((d) => d.lastElementChild.textContent)`,
    );
  await b.viewport(1440, 900);

  // Ruth is the Admin (collection manager).
  await s.signIn(RUTH);
  await openCollection();
  record('wall shows 32 items, as a button each', (await tiles()) === 32);
  await settled('Draft by Daniel Okoro');
  const before = await numbers();
  record('totals are counted from the records (queued, done, need checking)', before.join(',') === '4,20,8', before.join(','));
  await pick(2);
  await settled('Accepted by Ruth Calder');
  record('clicking an accepted item swaps in its record', true);
  await pick(1);
  await settled('Draft by Daniel Okoro');
  await b.click('Accept all');
  await settled('Accepted by Ruth Calder');
  await wait(1500);
  const after = await numbers();
  record('Accept all makes the record accepted and the totals tick', after.join(',') === '4,21,7', after.join(','));
  await b.click('Edit fields');
  await b.fill('Creator', 'Edited in the run (sample)');
  await b.click('Save as draft');
  await settled('Draft by Ruth Calder');
  const own = await b.eval<boolean>(
    `[...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Accept all')?.disabled === true`,
  );
  record('the person who edited cannot accept their own edit', own);
  await b.eval(
    `window.__saved = ''; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { blob.text().then((t) => { window.__saved = t; }); return o(blob); }; true`,
  );
  await b.click('Export catalogue');
  await b.until('window.__saved', 'the exported file');
  const csv = await b.eval<string>('window.__saved');
  record(
    'Export catalogue saves a CSV of accepted records',
    csv.startsWith('"Title","Date"') && csv.trim().split('\r\n').length === 22,
    `${csv.trim().split('\r\n').length} lines`,
  );
  await b.click('Bulk process');
  await settled('Not connected');
  record('Bulk process says Not connected, with a plain reason', true);

  // Daniel is staff: he writes records but does not accept them or export.
  await s.signIn(DANIEL);
  await openCollection();
  const names = await b.eval<string[]>(`[...document.querySelectorAll('main button, .main button')].map(x => x.textContent.trim())`);
  record(
    'staff see no Accept all and no Export catalogue',
    !names.includes('Accept all') && !names.includes('Export catalogue'),
    names.filter(Boolean).slice(0, 8).join(' | '),
  );
  record('staff do see Edit fields and Bulk process', names.includes('Edit fields') && names.includes('Bulk process'));

  // Mei is a volunteer checker: she accepts, but may not start bulk work.
  await s.signIn(MEI);
  await openCollection();
  const mine = await b.eval<string[]>(`[...document.querySelectorAll('main button, .main button')].map(x => x.textContent.trim())`);
  record(
    'a volunteer sees Accept all but not Bulk process or Export',
    mine.includes('Accept all') && !mine.includes('Bulk process') && !mine.includes('Export catalogue'),
    mine.filter(Boolean).slice(0, 8).join(' | '),
  );

  // Grace is a public viewer: the working catalogue is not hers. Typing the address gives a plain refusal, not a blank page.
  await s.signIn(GRACE);
  const id = await b.eval<string>(
    '(async () => { const r = await fetch("/api/collections"); const j = await r.json(); return j.collections?.[0]?.id ?? ""; })()',
  );
  await s.go(`/studio/collections/${id || 'none'}`);
  const t = await s.text();
  record('a public viewer who types the address is refused in plain words', /not part of your role|Your role/i.test(t), t.slice(0, 120));
  // The refusal above is a 403 by design: it is the only failure allowed, so clear it before the final check.
  const refused = b.seen.console.length > 0 && b.seen.console.every((m) => m.includes('403'));
  record(
    "the only failed requests are the public viewer's refusals (403)",
    refused && b.seen.failed.length === 0,
    JSON.stringify(b.seen.console.slice(0, 3)),
  );
  b.seen.console.length = 0;
}

/** The Archives first-run guide, doing all four steps for real. Makes a collection and an invite: use a fresh sample database. */
async function first(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  await s.go('/welcome');
  const text = (): Promise<string> => s.text();
  await b.fill('Collection name', 'Minute books (first run)');
  await b.fill('Reference code', 'MB');
  await b.click('Create collection');
  await b.until("document.querySelector('main').innerText.includes('Hide records under')", 'step 2 to open');
  record('step 1 makes the collection and opens step 2', true);
  const made = await b.eval<boolean>(
    '(async () => { const r = await fetch("/api/collections"); const j = await r.json(); return j.collections.some((c) => c.name === "Minute books (first run)"); })()',
  );
  record('the new collection is really in the library', made);
  await b.fill('Hide records under', '50');
  await b.click('Save rules');
  await b.until("document.querySelector('main').innerText.includes('Every record starts with')", 'step 3 to open');
  const rules = await b.eval<number>(
    '(async () => { const r = await fetch("/api/archive/rules"); const j = await r.json(); return j.closureYears; })()',
  );
  record('step 2 saves the closure years on the server', rules === 50, String(rules));
  await b.click('Use these fields');
  await b.until("document.querySelector('main').innerText.includes('E-mail address')", 'step 4 to open');
  await b.fill('E-mail address', 'new.volunteer@larkfield.example.test');
  await b.eval("document.querySelector('input[name=role][value=Checker]').click()");
  await b.click('Make invite link');
  await b.until('document.querySelector(\'input[aria-label=\\"Invitation link\\"]\')', 'the invitation link');
  record('step 4 makes an invitation link for a volunteer', true);
  await b.click('I am done inviting');
  await b.until("document.querySelector('main').innerText.includes('4 of 4 steps done')", 'all four steps done');
  record('all four steps show as done', (await text()).includes('Open my archive'));
}

/** The real actions on the people and roles screens. Changes a role rule and makes an invite: use a fresh sample database. */
async function adminWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  await s.go('/admin/roles');
  const sel = 'select[aria-label^="Operator: "]';
  await b.until(`document.querySelectorAll('${sel}').length > 3`, 'editable cells for Operator');
  const first = await b.eval<string>(
    `(() => { const el = document.querySelector('${sel}'); const to = el.value === 'Hidden' ? 'View only' : 'Hidden'; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, to); el.dispatchEvent(new Event('change', { bubbles: true })); return el.getAttribute('aria-label') + ' -> ' + to; })()`,
  );
  await b.until("document.querySelector('main').innerText.includes('to ')", 'the change to be listed');
  record('a staged role change is listed before saving', (await s.text()).includes('Before you save'), first);
  await b.click('Save roles');
  await b.until("document.querySelector('main').innerText.includes('Nothing has changed yet')", 'the save to finish');
  record('Save roles writes the change to the server', true);
  await b.click('Preview as');
  await b.until('document.querySelector(\'ul[aria-label^=\\"Menu for\\"]\')', 'the preview menu');
  record('Preview as shows the role menu', true);
  await s.go('/admin/roles/new');
  await b.fill('Role name', 'Volunteer transcriber');
  await b.click('Save role');
  await b.until("location.pathname === '/admin/roles'", 'the roles page after saving');
  await b.until("document.querySelector('main').innerText.includes('Volunteer transcriber')", 'the custom role in the list');
  record('a custom role is made on its own page and listed on Roles', true);
  await s.go('/admin/users/invite');
  await b.fill('E-mail addresses', 'a.reader@larkfield.example.test, b.reader@larkfield.example.test');
  await b.click('Make 2 invitation links');
  await b.until('document.querySelectorAll(\'input[aria-label=\\"Invitation link\\"]\').length === 2', 'two links');
  record('two addresses make two invitation links', true);
  await b.click('Invitations');
  await b.until("document.querySelector('main').innerText.includes('a.reader@')", 'the invitations tab');
  record('the Invitations tab lists them', true);
  await s.go('/admin/audit/events');
  await b.click('Check the log is intact');
  await b.until("document.querySelector('main').innerText.includes('The log is intact')", 'the log check');
  record('the audit log checks itself and finds it intact', true);
  await b.click('Role changes');
  await b.until("document.querySelector('main').innerText.includes('Changed a role rule')", 'role changes tab');
  record('the Role changes tab shows the rule just changed', true);
  await s.go('/admin/approvals/workflows');
  await b.until('document.querySelectorAll(\'select[aria-label^=\\"Who approves\\"]\').length > 3', 'the approval rules');
  await b.choose('Who approves', 'Checker');
  await b.until("document.querySelector('main').innerText.includes('Set by you')", 'the rule to show as set');
  record('S10-05: choosing who approves a rule saves it and marks it Set by you', true);
  await s.go('/studio/review/approvals');
  await b.until(
    "document.querySelector('main h1')?.textContent === 'Review queue' && [...document.querySelectorAll('main [role=tab]')].some((x) => x.textContent.startsWith('Waiting for me'))",
    'the review queue',
  );
  await b.click('I asked');
  await s.settle();
  record('S10-06: the review queue has Waiting for me, I asked and All', (await s.text()).includes('All ('));
  await s.go('/admin/sharing');
  await b.until("document.querySelector('#share-who')", 'the sharing form');
  await b.choose('Person', 'Daniel');
  await b.click('Give access');
  await b.until(
    "[...document.querySelectorAll('button')].some((x) => x.getAttribute('aria-label')?.startsWith('Remove Daniel'))",
    'Daniel to be listed',
  );
  record('S10-04: giving a person access lists them for the collection', true);
  await b.eval("[...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label')?.startsWith('Remove Daniel')).click()");
  await b.until(
    "document.querySelector('main').innerText.includes('Everyone who may see files can see this collection')",
    'the access to be removed',
  );
  record('S10-04: removing the person puts the collection back to everyone', true);
  await s.go('/admin/sessions');
  await b.until("document.querySelector('main').innerText.includes('This device')", 'the sessions list');
  record('S10-09: the sessions list marks this device', true);
  await s.go('/admin/api-keys');
  await b.fill('What is it for', 'Library catalogue reader');
  await b.click('Read files');
  await b.click('Make the key');
  await b.until("document.querySelector('main').innerText.includes('shown only now')", 'the new key');
  record('S10-10: a key is made and shown once', true);
  await b.click('Stop the key Library catalogue reader');
  // stopping cannot be undone, so it asks first
  await b.until(
    "document.querySelector('dialog[open]')?.innerText.includes('Stop the key Library catalogue reader?')",
    'the stop question',
  );
  await b.click('Stop this key');
  await b.until("document.querySelector('main').innerText.includes('Stopped')", 'the key to be stopped');
  record('S10-10: a key is stopped only after the question is answered', true);
  await s.go('/admin/export-gate');
  await b.until("document.querySelector('button[role=switch]')", 'the gate switch');
  await b.click('Only the Admin may take data out');
  await b.until("document.querySelector('main').innerText.includes('closed to everyone but an Admin')", 'the gate to close');
  record('S10-11: the gate switch closes data export to everyone but an Admin', true);
  await b.click('Only the Admin may take data out');
  await b.until("document.querySelector('main').innerText.includes('Who may ask')", 'the gate to open again');
  record('S10-11: the gate switch opens it again and lists the roles', true);
  await s.go('/admin/support-access');
  await b.until("document.querySelector('#sup-who')", 'the support form');
  const staffCount = await b.eval<number>("document.querySelector('#sup-who').options.length - 1");
  if (staffCount > 0) {
    await b.fill('Support person', await b.eval<string>("document.querySelector('#sup-who').options[1].value"));
    await b.fill('Why', 'Checking an import for the owner');
    await b.click('I agree that platform support may look at this archive');
    await b.click('Open the pass');
    await b.until(
      "[...document.querySelectorAll('button')].some((x) => x.getAttribute('aria-label')?.startsWith('End the pass'))",
      'the pass to be listed',
    );
    record('S10-12: a pass is opened with a reason and agreement, and listed', true);
    await b.eval("[...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label')?.startsWith('End the pass')).click()");
    await b.until("document.querySelector('main').innerText.includes('Ended')", 'the pass to end');
    record('S10-12: the pass can be ended at once', true);
  } else {
    record(
      'S10-12: no support person exists in the sample, so opening a pass was NOT run (page opens and says so)',
      (await s.text()).includes('Support person'),
    );
  }
  await s.go('/admin/privacy-rules');
  await b.until("document.querySelector('main button[role=switch]')", 'the privacy switches');
  await b.eval("document.querySelector('main button[role=switch]').click()");
  await b.click('Save');
  await b.until("document.body.innerText.includes('Privacy rules saved')", 'the privacy save');
  record('S10-13: changing who living people are hidden from saves', true);
  await b.eval("document.querySelector('main button[role=switch]').click()");
  await b.click('Save');
  await wait(800);
  await s.go('/admin/credits-by-role');
  await b.until('document.querySelector(\'input[aria-label^=\\"Monthly limit for\\"]\')', 'the monthly limits');
  await b.eval(
    "(() => { const el = document.querySelector('input[aria-label^=\\\"Monthly limit for\\\"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '40'); el.dispatchEvent(new Event('input', { bubbles: true })); })()",
  );
  await b.eval('document.querySelector(\'button[aria-label^=\\"Save the limit for\\"]\').click()');
  await b.until("document.body.innerText.includes('Saved.')", 'the limit to save');
  record('S10-17: a monthly limit is saved', true);
}

/** Real key presses only (no mouse): Tab, arrows, Enter. Then the reduced-motion setting. Changes one role rule: use a fresh sample database. */
const pressKey = async (b: Browser, key: string, code: string, vk: number, text?: string): Promise<void> => {
  for (const type of ['keyDown', 'keyUp'] as const)
    await b.send('Input.dispatchKeyEvent', {
      type,
      key,
      code,
      windowsVirtualKeyCode: vk,
      ...(text && type === 'keyDown' ? { text } : {}),
    });
  await wait(80);
};
async function keyboardWalk(s: Session): Promise<void> {
  const b = s.b;
  const press = (key: string, code: string, vk: number, text?: string): Promise<void> => pressKey(b, key, code, vk, text);
  const tabTo = async (test: string, max = 120): Promise<boolean> => {
    for (let i = 0; i < max; i++) {
      await press('Tab', 'Tab', 9);
      if (await b.eval<boolean>(`Boolean((() => { const el = document.activeElement; return el && (${test}); })())`)) return true;
    }
    return false;
  };
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  await s.go('/admin/roles');
  await b.until('document.querySelectorAll(\'select[aria-label^=\\"Operator: \\"]\').length > 3', 'cells');
  await b.eval('document.body.focus()');
  record('keys: Tab reaches an editable role cell', await tabTo('el.matches(\'select[aria-label^=\\"Operator: \\"]\')'));
  const before = await b.eval<string>('document.activeElement.value');
  await press('ArrowDown', 'ArrowDown', 40);
  // On the last option ArrowDown has nowhere to go, so go up instead.
  if ((await b.eval<string>('document.activeElement.value')) === before) await press('ArrowUp', 'ArrowUp', 38);
  await b.until(
    "document.querySelector('main').innerText.includes('Before you save') && !document.querySelector('main').innerText.includes('Nothing has changed')",
    'the change to be listed',
  );
  record('keys: the arrow keys change the cell and it is listed', (await b.eval<string>('document.activeElement.value')) !== before);
  record('keys: Tab reaches Save roles', await tabTo("el.textContent.trim() === 'Save roles'"));
  await press('Enter', 'Enter', 13, '\r');
  await b.until("document.querySelector('main').innerText.includes('Nothing has changed yet')", 'the save');
  record('keys: Enter on Save roles saves', true);

  await s.go('/studio/collections');
  await waitClick(b, 'Open Walsh and Adams papers');
  await s.settle();
  await b.until('document.querySelectorAll(\'ul[aria-label^=\\"Items in\\"] button\').length > 20', 'the wall');
  await b.eval('document.body.focus()');
  record('keys: Tab reaches the picture wall', await tabTo('el.closest(\'ul[aria-label^=\\"Items in\\"]\')'));
  const at = await b.eval<string>('document.activeElement.getAttribute("aria-label") ?? ""');
  await press('Tab', 'Tab', 9);
  await press('Tab', 'Tab', 9);
  const to = await b.eval<string>('document.activeElement.getAttribute("aria-label") ?? ""');
  record('keys: Tab moves from tile to tile', at !== to && to.startsWith('Open'), at + ' -> ' + to);
  await press('Enter', 'Enter', 13, '\r');
  const ref = to.replace('Open ', '');
  await b.until(
    `[...document.querySelectorAll('main dl')].some((d) => d.innerText.includes(${JSON.stringify(ref)}))`,
    'the picked item record',
  );
  record('keys: Enter picks the item and its record opens', true, ref);
  const outline = await b.eval<string>(
    'getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).boxShadow',
  );
  record('keys: the focused tile shows a focus mark', !/^none none/.test(outline), outline);

  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await b.goto(`${base}/studio/collections`);
  await s.settle();
  await waitClick(b, 'Open Walsh and Adams papers');
  await s.settle();
  await wait(250);
  const m = await b.eval<string>('getComputedStyle(document.documentElement).getPropertyValue("--m").trim()');
  const dim = await b.eval<number>(
    '[...document.querySelectorAll(\'ul[aria-label^="Items in"] button\')].filter((x) => Number(getComputedStyle(x).opacity) < 0.99).length',
  );
  record('reduced motion: the motion switch is off (--m is 0)', m === '0', m);
  record('reduced motion: the whole wall is there at once, no wave', dim === 0, String(dim) + ' tiles still fading');
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}

/** The Admin screens that must work with the keyboard alone and with reduced motion (the board ids from the canvas). */
const KEY_SCREENS = ['S10-04', 'S10-05', 'S10-06', 'S10-09', 'S10-10', 'S10-11', 'S10-12', 'S10-13', 'S10-17'];
/** What a person using only Tab sees on one screen. Starts at the page heading, tabs through the main area, and writes down every stop. Reads only: it changes nothing. */
const TAB_PASS = `(() => {
  const el = document.activeElement;
  const main = document.querySelector('main, .main');
  if (!el || el === document.body || !main || !main.contains(el)) return null;
  const by = el.getAttribute('aria-labelledby');
  const labelled = by ? by.split(' ').map((id) => document.getElementById(id)?.innerText ?? '').join(' ') : '';
  const name = (el.getAttribute('aria-label') || labelled || el.labels?.[0]?.innerText || el.innerText || el.value || el.getAttribute('title') || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
  const st = getComputedStyle(el);
  const mark = (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0) || st.boxShadow !== 'none';
  el.setAttribute('data-kv', '1');
  return { name, mark, tag: el.tagName.toLowerCase() + (el.type ? '[' + el.type + ']' : '') + (el.id ? '#' + el.id : '') };
})()`;
const UNREACHED = `(() => {
  const vis = (e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
  // Items inside tab lists, radio groups and the like are reached with the arrow keys, so Tab stops once in the group.
  const roving = '[role=tablist],[role=radiogroup],[role=toolbar],[role=listbox],[role=menu],[role=grid],[role=tree]';
  return [...document.querySelectorAll('main button, main a[href], main input:not([type=hidden]), main select, main textarea')]
    .filter((e) => vis(e) && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e.getAttribute('tabindex') !== '-1' && !e.hasAttribute('data-kv') && !e.closest(roving))
    .map((e) => (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40));
})()`;
async function screensWalk(s: Session): Promise<void> {
  const b = s.b;
  const spec = SCREENS.filter((x) => KEY_SCREENS.includes(x.id));
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  for (const sc of spec) {
    await b.goto(`${base}/app/home`);
    await s.settle();
    await sc.open(s);
    await wait(900);
    await b.eval("(() => { const m = document.querySelector('main, .main'); m.tabIndex = -1; m.focus(); })()"); // Tab then starts at the top of the page body (the section bar sits above the heading)
    const stops: { name: string; mark: boolean; tag: string }[] = [];
    for (let i = 0; i < 160; i++) {
      await pressKey(b, 'Tab', 'Tab', 9);
      const x = await b.eval<{ name: string; mark: boolean; tag: string } | null>(TAB_PASS);
      if (!x) break;
      stops.push(x);
    }
    const noMark = stops.filter((x) => !x.mark).map((x) => `${x.tag} "${x.name}"`);
    const unnamed = stops.filter((x) => !x.name).length;
    const left = await b.eval<boolean>("!document.querySelector('main, .main')?.contains(document.activeElement)");
    const missed = await b.eval<string[]>(UNREACHED);
    record(
      `keys ${sc.id}: Tab walks through the page (${stops.length} stops) and leaves it, no trap`,
      stops.length > 0 && stops.length < 160 && left,
      `${stops.length} stops`,
    );
    record(
      `keys ${sc.id}: every stop shows a focus mark and has a name`,
      noMark.length === 0 && unnamed === 0,
      `${noMark.slice(0, 3).join('; ')}${unnamed ? ` ; ${unnamed} unnamed` : ''}`,
    );
    record(`keys ${sc.id}: nothing on the page is missed by Tab`, missed.length === 0, missed.slice(0, 4).join('; '));
  }
  // The platform page is for ACTIGEN staff only: an Admin who types the address gets a plain refusal, no way to ask, and no menu item leads there.
  await s.go('/operator');
  await b.until("document.querySelector('main, .main')?.innerText.includes('staff only')", 'the plain refusal');
  const asks = await b.eval<number>(
    "[...document.querySelectorAll('main button')].filter((x) => /ask|request/i.test(x.textContent)).length",
  );
  const links = await b.eval<number>('document.querySelectorAll(\'a[href="/operator"]\').length');
  record(
    'platform page: an Admin gets the staff-only page, no ask button and no link to it',
    asks === 0 && links === 0,
    `${asks} ask buttons, ${links} links`,
  );
  // The browser logs that one deliberate 403 as a console line; take out exactly that one so any other refusal still fails the run.
  const refused = b.seen.console.findIndex((x) => x.includes('status of 403'));
  if (refused >= 0) b.seen.console.splice(refused, 1);
  // The review queue's "Open to answer" link for an Archives catalogue draft must land on that record, not on an older Individual page.
  await s.go('/studio/review/approvals');
  await b.until(
    "[...document.querySelectorAll('main a')].some((x) => x.textContent.trim() === 'Open to answer')",
    'the Open to answer link',
  );
  const link = await b.eval<string>(
    "[...document.querySelectorAll('main a')].find((x) => x.textContent.trim() === 'Open to answer').getAttribute('href')",
  );
  const itemId = new URLSearchParams(link.slice(link.indexOf('?'))).get('item') ?? '';
  record(
    'queue link: a catalogue draft opens on its collection with the item named',
    /^\/studio\/collections\/[^/?]+\?item=/.test(link),
    link,
  );
  await b.eval("[...document.querySelectorAll('main a')].find((x) => x.textContent.trim() === 'Open to answer').click()");
  await s.settle();
  const ref = await b.eval<string>(
    `(async () => { const d = await (await fetch('/api/archive/items/' + ${JSON.stringify(itemId)})).json(); return d.item.reference ?? d.item.name; })()`,
  );
  await b.until(
    `[...document.querySelectorAll('main dl')].some((d) => d.innerText.includes(${JSON.stringify(ref)}))`,
    'the record named by the queue',
  );
  record('queue link: the page shows that record and its Accept button', /Accept/.test(await s.text()), ref);

  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  for (const sc of spec) {
    await b.goto(`${base}/app/home`);
    await s.settle();
    await sc.open(s);
    await wait(1500);
    const m = await b.eval<string>('getComputedStyle(document.documentElement).getPropertyValue("--m").trim()');
    const moving = await b.eval<string[]>(
      `document.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getComputedTiming().iterations === Infinity || (Number(a.effect?.getComputedTiming().duration) > 1 && Number(a.effect?.getComputedTiming().duration) < 1e6))).map((a) => (a.animationName ?? a.transitionProperty ?? 'animation') + ' on ' + (a.effect?.target?.tagName ?? '?').toLowerCase()).slice(0, 5)`,
    );
    record(
      `reduced motion ${sc.id}: motion switch off (--m is 0) and nothing is still moving`,
      m === '0' && moving.length === 0,
      `--m=${m}; ${moving.join(', ')}`,
    );
  }
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}

/** Grid, Thumbnails and Table on the screens with a list, and the choice staying in the address. */
async function viewsWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  await s.go('/studio/collections');
  await waitClick(b, 'Open Walsh and Adams papers');
  await s.settle();
  await b.until('document.querySelectorAll(\'ul[aria-label^=\\"Items in\\"] li\').length === 32', 'thumbnails');
  record(
    'S5-26 opens on the picture wall (Thumbnails)',
    await b.eval<boolean>('Boolean(document.querySelector(\'ul[aria-label^=\\"Items in\\"] li img\'))'),
  );
  await b.click('Table');
  await b.until("document.querySelectorAll('main table tbody tr').length === 32", 'the table');
  const heads = await b.eval<string[]>("[...document.querySelectorAll('main table thead th')].map((x) => x.textContent.trim())");
  record(
    'S5-26 Table: one row per item, six catalogue fields and the status',
    ['Reference', 'Title', 'Date', 'Creator', 'Extent', 'Rights', 'Status'].every((h) => heads.includes(h)),
    heads.join(','),
  );
  record('the choice is put in the address (?view=table)', (await b.eval<string>('location.search')).includes('view=table'));
  await b.click('Grid');
  await b.until('document.querySelectorAll(\'ul[aria-label^=\\"Items in\\"] li strong\').length === 32', 'the grid cards');
  record('S5-26 Grid: one card per item with its title', true);
  await b.click('Thumbnails');
  await s.go('/studio/collections');
  record(
    'Collections list has the three buttons',
    await b.eval<boolean>(
      "['Grid','Thumbnails','Table'].every((w) => [...document.querySelectorAll('main button')].some((x) => x.textContent.trim() === w))",
    ),
  );
  await s.go('/admin/audit/events');
  await b.click('Grid');
  await b.until("document.querySelectorAll('main ul li').length > 5", 'audit cards');
  record('Audit log can be shown as a grid', true);
  await s.signIn(GRACE);
  await s.go('/studio/reading-room');
  await b.click('Thumbnails');
  await wait(1500);
  const pics = await b.eval<number>("[...document.querySelectorAll('main li img')].filter((i) => i.naturalWidth > 0).length");
  record('Reading room thumbnails load their pictures for a public viewer', pics > 3, String(pics));
}

/** Reading engines on the collection screen: base engine, the Compare switch, the comparison page, and who may see them. Switches one setting on: use a fresh sample database. */
async function enginesWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(RUTH);
  await s.go('/studio/collections');
  await waitClick(b, 'Open Walsh and Adams papers');
  await s.settle();
  await b.until("document.querySelector('main').innerText.includes('reads every batch')", 'the engines panel');
  record('S5-26: the Reading engines panel names the base engine for an Admin', (await s.text()).includes('Standard reads every batch'));
  await b.eval("document.querySelector('input[role=switch]').click()");
  await b.until("document.querySelector('input[role=switch]').checked === true", 'Compare engines on');
  record('S5-26: an Admin can switch Compare engines on in the sample archive', true);
  await b.click('See the comparison');
  await b.until("location.pathname.endsWith('/compare')", 'the compare page');
  await s.settle();
  await b.until("document.querySelector('main').innerText.includes('SAMPLE')", 'the SAMPLE label');
  record('Compare page: readings are marked SAMPLE', true);
  await s.signIn(MEI);
  await s.go('/studio/collections');
  await waitClick(b, 'Open Walsh and Adams papers');
  await s.settle();
  await wait(800);
  record('a volunteer does not see the Reading engines panel', !(await s.text()).includes('Reading engines'));
}

const only = process.argv.slice(2).filter((a) => a !== 'shots');
let b: Browser | null = null;
const own: { proc: ChildProcess | null; dir: string } = { proc: null, dir: '' };
/** Starts the app on this run's port with a new sample database, unless something already answers there. */
async function ownServer(): Promise<void> {
  const up = (): Promise<boolean> =>
    fetch(`${base}/signin`).then(
      (r) => r.ok,
      () => false,
    );
  if ((await up()) || process.env.E2E_BASE) return;
  const root = resolve(import.meta.dirname, '..');
  own.dir = mkdtempSync(join(tmpdir(), 'actigen-archives-'));
  const pictures = [
    resolve(root, '..', '..', 'actigen-screens', 'assets'),
    resolve(root, '..', '..', '..', 'actigen-screens', 'assets'),
  ].find((p) => existsSync(p));
  const env = {
    ...process.env,
    ACTIGEN_DATA_DIR: own.dir,
    ACTIGEN_PORT: new URL(base).port,
    ACTIGEN_API_PER_MINUTE: '100000',
    ...(pictures && !process.env.SAMPLE_ASSETS ? { SAMPLE_ASSETS: pictures } : {}),
  };
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  record('fresh sample database made', seeded.status === 0, seeded.stderr.slice(0, 200));
  own.proc = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await up()); i++) await wait(200);
}
try {
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/archives.ts');
  await ownServer();
  b = await Browser.launch();
  const s = new Session(b);
  let who = '';
  for (const sc of SCREENS.filter(
    (x) => (only.length === 0 || only.some((o) => x.id.startsWith(o))) && !only.includes('walk') && !only.includes('first'),
  )) {
    if (who !== sc.as) {
      await s.signIn(sc.as);
      who = sc.as;
    }
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
    ] as const) {
      try {
        await b.viewport(w, h);
        await b.goto(`${base}/app/home`);
        await s.settle();
        await sc.open(s);
        await wait(1200); // let the entrance finish
        const problems = await b.eval<string[]>(PAGE_CHECK);
        const contrast = await b.eval<{ checked: number; bad: string[] }>(CONTRAST);
        await b.shot(join(out, `${sc.id}-${w}.png`));
        record(`${sc.id} at ${w}px: page checks`, problems.length === 0, problems.join('; '));
        record(
          `${sc.id} at ${w}px: text contrast (${contrast.checked} pieces)`,
          contrast.bad.length === 0,
          contrast.bad.slice(0, 4).join('; '),
        );
      } catch (e) {
        record(`${sc.id} at ${w}px: opens`, false, e instanceof Error ? e.message.slice(0, 300) : String(e));
      }
    }
  }
  if (only.length === 0 || only.includes('walk')) await walk(s);
  if (only.length === 0 || only.includes('first')) await first(s);
  if (only.length === 0 || only.includes('admin')) await adminWalk(s);
  if (only.length === 0 || only.includes('keys')) await keyboardWalk(s);
  if (only.length === 0 || only.includes('screens')) await screensWalk(s);
  if (only.length === 0 || only.includes('views')) await viewsWalk(s);
  if (only.length === 0 || only.includes('engines')) await enginesWalk(s);
  record(
    'no failed requests or console errors',
    b.seen.console.length === 0 && b.seen.failed.length === 0,
    JSON.stringify({ c: b.seen.console.slice(0, 3), f: b.seen.failed.slice(0, 3) }),
  );
} finally {
  await b?.close();
  if (own.proc) {
    const gone = new Promise((r) => own.proc?.once('exit', r)); // the database file stays locked until the app has really stopped
    own.proc.kill();
    await gone;
  }
  if (own.dir) rmSync(own.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
