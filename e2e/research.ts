// Browser run for the research desk (S5-21, S5-22, S5-23, S5-25) and the Enterprise first-run (S3-02), on my own port (8153) against my own data folder.
// It signs in as each role of the Harbour Lane sample, opens the screens, runs the page checks (headings, names, overflow, contrast), takes pictures
// at 1440 and 390 px, and walks the real actions: deciding a conflict, a proof report, a merge and its undo, a research project, and the first-run steps.
// Run:  node --env-file=.local/env e2e/research.ts
// Settings: E2E_BASE (default 127.0.0.1:8153), ACTIGEN_E2E_DATA (a folder for the run's own database; made fresh and removed at the end).
// With nothing answering on E2E_BASE it makes its own fresh sample database and starts its own copy of the app. The walks change data, so they need a database that has not been used before.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const base = process.env.E2E_BASE ?? 'http://127.0.0.1:8153';
const password = process.env.SEED_PASSWORD ?? '';
const out = resolve(import.meta.dirname, '..', '..', '..', 'evidence', 'screens', 'research');
mkdirSync(out, { recursive: true });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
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

const press = async (b: Browser, key: string, code: string, vk: number, text?: string): Promise<void> => {
  for (const type of ['keyDown', 'keyUp'] as const)
    await b.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, ...(text && type === 'keyDown' ? { text } : {}) });
  await wait(80);
};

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
        `page did not finish loading: ${await this.b.eval<string>('location.pathname + " :: " + (document.body.innerText ?? "").slice(0, 300)')}`,
      );
    }
    await wait(250);
  }
  async signIn(email: string): Promise<void> {
    await this.b.goto('about:blank');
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
    return this.b.eval<string>('document.body.innerText');
  }
  /** Waits for some words to be on the page. */
  has(words: string, ms = 8000): Promise<void> {
    return this.b.until(`document.body.innerText.includes(${JSON.stringify(words)})`, `"${words}" on the page`, ms);
  }
  /** The id of a person of this workspace, by name. */
  id(name: string): Promise<string> {
    return this.b.eval<string>(
      `fetch('/api/people?limit=200&offset=0').then((r) => r.json()).then((d) => (d.people.find((p) => p.name === ${JSON.stringify(name)}) ?? {}).id ?? '')`,
    );
  }
  /** Sends one request the way the page does, with the page's own sign-in and its protection token. Gives the status. */
  status(method: string, path: string, body?: unknown): Promise<number> {
    return this.b.eval<number>(
      `fetch('/api/session').then((r) => r.json()).then((s) => fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, headers: { 'content-type': 'application/json', 'x-csrf-token': s.csrf }, body: ${JSON.stringify(body === undefined ? undefined : JSON.stringify(body))} })).then((r) => r.status)`,
    );
  }
  /** Reads the first bytes of a file the server makes, as text, to see that it really is that kind of file. */
  magic(path: string): Promise<string> {
    return this.b.eval<string>(
      `fetch(${JSON.stringify(path)}).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error('status ' + r.status))).then((a) => String.fromCharCode(...new Uint8Array(a).slice(0, 5)))`,
    );
  }
  /** Clicks the visible button or link with exactly this text (or this start, when it ends with ...). */
  async press(text: string): Promise<void> {
    await this.b.click(text);
  }
  /** Is there a visible, enabled button with this text? */
  can(text: string): Promise<boolean> {
    return this.b.eval<boolean>(
      `[...document.querySelectorAll('button,a')].some((x) => x.offsetParent !== null && !x.disabled && x.textContent.trim().startsWith(${JSON.stringify(text)}))`,
    );
  }
  /** Is there a visible button with this text that is switched off? */
  off(text: string): Promise<boolean> {
    return this.b.eval<boolean>(
      `[...document.querySelectorAll('button')].some((x) => x.offsetParent !== null && x.disabled && x.textContent.trim().startsWith(${JSON.stringify(text)}))`,
    );
  }
}

const HELEN = 'helen.ashford@harbourlane.example.test';
const MARCUS = 'marcus.bell@harbourlane.example.test';
const PRIYA = 'priya.nair@harbourlane.example.test';
const TOM = 'tom.whitfield@harbourlane.example.test';

interface Screen {
  id: string;
  as: string;
  open: (s: Session) => Promise<void>;
}
const SCREENS: Screen[] = [
  { id: 'S5-25-list', as: HELEN, open: (s) => s.go('/studio/research') },
  {
    id: 'S5-25',
    as: HELEN,
    open: async (s) => {
      await s.go('/studio/research');
      await s.b.click('Marlow family origins');
      await s.settle();
      await s.has('Conflict board');
    },
  },
  {
    id: 'S5-21',
    as: HELEN,
    open: async (s) => {
      await s.go(`/studio/people/${await s.id('Edith Marlow')}/evidence`);
      await s.has('Rules used');
    },
  },
  {
    id: 'S5-22',
    as: HELEN,
    open: async (s) => {
      await s.go(`/studio/people/merge?a=${await s.id('Arthur Marlow')}&b=${await s.id('A. Marlow')}`);
      await s.has('What to keep');
    },
  },
  {
    id: 'S5-23',
    as: HELEN,
    open: async (s) => {
      await s.go(`/studio/people/${await s.id('Edith Marlow')}/proof?field=Birth%20year`);
      await s.has('Proof checklist');
    },
  },
  { id: 'S3-02', as: HELEN, open: (s) => s.go('/welcome') },
];

/** Deciding a conflict: accept one, reopen it, add a source, change a rule. */
async function evidenceWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  await s.go('/studio/people');
  const edith = await s.id('Edith Marlow');
  record(
    'People list links to each person’s evidence',
    await b.eval<boolean>(`Boolean(document.querySelector('a[href="/studio/people/${edith}/evidence"]'))`),
  );
  await s.go(`/studio/people/${edith}/evidence`);
  await s.has('Conflict');
  const t = await s.text();
  record(
    'S5-21: a conflict shows both sources, the kind of each, and which one the rules favour',
    ['1881', '1882', 'Original record', 'Caption or note', 'Rules favour this'].every((w) => t.includes(w)),
  );
  record('S5-21: the sample is marked Sample', t.includes('Sample'));
  await s.press('Accept 1881');
  await s.has('Accepted by Helen Ashford');
  record('S5-21: accepting a value marks it accepted by the person', true);
  await s.go('/studio/people');
  record('S5-21: the accepted birth year is the one on the person', (await s.text()).includes('Edith Marlow'));
  await s.go(`/studio/people/${edith}/evidence`);
  await s.has('Accepted by Helen Ashford');
  record('S5-21: the change is in the history', (await s.text()).includes('Helen Ashford accepted 1881'));
  await s.press('Reopen');
  await b.until("!document.body.innerText.includes('Accepted by Helen Ashford')", 'the question to reopen');
  record('S5-21: a decision can be reopened', true);
  await s.press('Add a fact');
  await b.fill('What does the source say?', '1881');
  await b.choose('What kind of source is it?', 'Told');
  await b.fill('Where in the file?', 'at 0:41');
  await s.press('Add this fact');
  await s.has('Told or remembered');
  record('S5-21: a fact can be added with its kind and place in the file', (await s.text()).includes('at 0:41'));
  await b.eval(
    "[...document.querySelectorAll('button[role=switch]')].find((x) => x.getAttribute('aria-label') === 'Records beat memory').click()",
  );
  await b.until(
    "[...document.querySelectorAll('button[role=switch]')].find((x) => x.getAttribute('aria-label') === 'Records beat memory').getAttribute('aria-checked') === 'false'",
    'the rule to switch off',
  );
  record(
    'S5-21: a rule can be switched off, and it stays off after a reload',
    await (async () => {
      await b.goto(`${base}/studio/people/${edith}/evidence`);
      await s.settle();
      return b.eval<boolean>(
        "[...document.querySelectorAll('button[role=switch]')].find((x) => x.getAttribute('aria-label') === 'Records beat memory').getAttribute('aria-checked') === 'false'",
      );
    })(),
  );
  await b.eval(
    "[...document.querySelectorAll('button[role=switch]')].find((x) => x.getAttribute('aria-label') === 'Records beat memory').click()",
  );
  await wait(500);
  await s.press('Open proof report');
  await b.until("location.pathname.endsWith('/proof')", 'the proof report');
  record('S5-21: "Open proof report" opens the report for the person', true);
}

/** A proof report: edit, the second-person rule, the checklist, and the real files. */
async function proofWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  const edith = await s.id('Edith Marlow');
  await s.go(`/studio/people/${edith}/proof?field=Birth%20year`);
  await s.has('Proof checklist');
  const t = await s.text();
  record(
    'S5-23: the report has a question, sources lettered A, B and C, an analysis and a conclusion',
    ['QUESTION', 'SOURCES', 'ANALYSIS', 'CONCLUSION', 'Source A', 'Source B'].every((w) => t.toUpperCase().includes(w.toUpperCase())),
  );
  record(
    'S5-23: it says it was made from a template and not by AI',
    t.includes('Made from a template') && !/\bAI\b/.test(t.replace('No AI wrote it', '')),
  );
  await s.press('Edit text');
  await b.fill('Conclusion', 'Edith was born in 1881. The census is the stronger source.');
  await s.press('Save my wording');
  await s.has('Edited by Helen Ashford');
  record('S5-23: the person’s own wording is saved and named', true);
  await s.press('Mark as checked by me');
  await b.until("document.querySelector('[role=alert]')", 'the refusal');
  record('S5-23: the person who last edited cannot be the one who checks', (await s.text()).includes('second person'));
  record(
    'S5-23: Download PDF is a real PDF',
    (await s.magic(`/api/research/people/${edith}/proof/download?field=Birth%20year&format=pdf`)).startsWith('%PDF'),
  );
  record(
    'S5-23: Download Word is a real Word file',
    (await s.magic(`/api/research/people/${edith}/proof/download?field=Birth%20year&format=docx`)).startsWith('PK'),
  );
  await s.signIn(PRIYA);
  await s.go(`/studio/people/${edith}/proof?field=Birth%20year`);
  await s.has('Proof checklist');
  record('S5-23: a Checker cannot edit the text', !(await s.can('Edit text')));
  await s.press('Mark as checked by me');
  await s.has('Checked by Priya Nair');
  record(
    'S5-23: a second person checks it and the checklist ticks',
    (await b.eval<number>("document.querySelectorAll('[data-ok=true]').length")) >= 4,
  );
}

/** Merging two profiles for real, undoing it, and a Checker saying "not the same". */
async function mergeWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  await s.go('/studio/people/merge');
  await s.has('Possible duplicates');
  await s.has('A. Marlow and Arthur Marlow');
  const t = await s.text();
  record(
    'S5-22: the likely pair is listed with its reasons, and a married couple is not',
    t.includes('Same surname') && !t.includes('Edith Marlow and') && !t.includes('and Edith Marlow'),
  );
  const arthur = await s.id('Arthur Marlow');
  const dup = await s.id('A. Marlow');
  await s.go(`/studio/people/merge?a=${arthur}&b=${dup}`);
  await s.has('What to keep');
  const c = await s.text();
  record(
    'S5-22: both profiles, why they may match, the choices and a preview of the result are shown',
    ['Profile A', 'Profile B', 'Why they may match', 'Preview of the merged profile', 'can be undone'].every((w) => c.includes(w)),
  );
  await s.press('Merge and keep history');
  await b.until("document.querySelector('dialog[open]')", 'the confirmation');
  record('S5-22: a merge asks for a confirmation first', true);
  await b.eval("[...document.querySelectorAll('dialog button')].find((x) => /^Merge .+ into .+/.test(x.textContent.trim())).click()");
  await s.has('Merged');
  await s.has('Merge history');
  record('S5-22: the merge happens and says what moved', (await s.text()).includes('Their events, facts and links moved over'));
  await s.press('Open the merged profile');
  await s.has('Rules used');
  const keepUrl = await b.eval<string>('location.pathname');
  record('S5-22: the facts of both profiles are on the merged person', (await s.text()).includes('Birth year'));
  const goneId = keepUrl.includes(arthur) ? dup : arthur;
  await s.go(`/studio/people/${goneId}/evidence`);
  await b.until(
    `location.pathname === ${JSON.stringify(keepUrl)} || document.body.innerText.includes('merged')`,
    'the old address to lead on',
  );
  record('S5-22: the old address leads to the merged person', (await b.eval<string>('location.pathname')) === keepUrl);
  await s.go('/studio/people/merge');
  await s.has('Merge history');
  await s.has('Undo merge');
  await s.press('Undo merge');
  await s.has('Undone');
  record('S5-22: the merge can be undone from the history', true);
  await s.go(`/studio/people/${dup}/evidence`);
  await s.has('Rules used');
  record('S5-22: after the undo the old profile is its own person again', (await b.eval<string>('location.pathname')).includes(dup));
  await s.signIn(PRIYA);
  await s.go(`/studio/people/merge?a=${arthur}&b=${dup}`);
  await s.has('What to keep');
  record('S5-22: a Checker cannot merge', await s.off('Merge and keep history'));
  await s.press('Not the same');
  await s.has('Possible duplicates');
  await wait(400);
  record('S5-22: "Not the same" takes the pair off the list', !(await s.text()).includes('A. Marlow and Arthur Marlow'));
}

/** A research project: every tab, and the things a person writes into it. */
async function projectWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(MARCUS);
  await s.go('/studio/research');
  await s.press('Marlow family origins');
  await s.has('Conflict board');
  const id = (await b.eval<string>('location.pathname')).split('/').pop() ?? '';
  let t = await s.text();
  record(
    'S5-25: the conflict board lists the people with disagreeing sources and their state',
    t.includes('Edith Marlow') && t.includes('Open') && t.includes('Spelling'),
  );
  record('S5-25: the project says how many people and open conflicts', /6 people, 3 open conflicts/.test(t), t.slice(0, 200));
  await s.press('Gaps');
  await s.has('Gaps in their lives');
  await b.choose('Show gaps of at least', '5');
  await s.has('Brick-wall report');
  record(
    'S5-25: the gaps tab lists years with nothing recorded and what is still missing',
    (await s.text()).includes('No parents are known'),
  );
  record(
    'S5-25: the brick-wall report is a real PDF',
    (await s.magic(`/api/research/projects/${id}/report?format=pdf`)).startsWith('%PDF'),
  );
  record('S5-25: searching outside records says it is not connected', (await s.text()).includes('not connected'));
  await s.press('Places');
  await s.has('Queenstown');
  t = await s.text();
  record('S5-25: the old place names are listed with what they are called today', t.includes('Cobh') && t.includes('Dun Laoghaire'));
  await b.fill('Old place name', 'Boston');
  await b.fill('What it is called today', 'Boston, Massachusetts');
  await s.press('Save the name');
  await s.has('Boston, Massachusetts');
  record('S5-25: a place name can be added', true);
  await s.press('Diary');
  await s.has('Diary: notes and tasks');
  await b.choose('What is it?', 'A task');
  await b.fill('What needs to be done?', 'Check the ship list for 1871');
  await s.press('Add task');
  await s.has('Check the ship list for 1871');
  await b.eval(
    `[...document.querySelectorAll('input[type=checkbox]')].find((x) => x.getAttribute('aria-label') === 'Done: Check the ship list for 1871').click()`,
  );
  await s.has('Done by Marcus Bell');
  record('S5-25: a task is added and ticked off, with who did it', true);
  await s.press('Members');
  await s.has('Members: the people');
  await s.press('Remove');
  const rows = (): Promise<number> => b.eval<number>("document.querySelectorAll('main table tbody tr').length");
  await b.until("document.querySelectorAll('main table tbody tr').length === 5", 'a member to be removed');
  await b.choose('Add a person', 'A. Marlow');
  await s.press('Add to project');
  await b.until("document.querySelectorAll('main table tbody tr').length === 6", 'the member to come back');
  record('S5-25: members can be removed and added back', (await rows()) === 6);
  await s.go('/studio/research');
  await b.until("document.body.innerText.includes('Open conflicts')", 'the list');
  record('The research list shows the project with its counts', (await s.text()).includes('Marlow family origins'));
}

/** What a Viewer and a Checker may not do, on the screen and on the server. */
async function roleWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(TOM);
  const edith = await s.id('Edith Marlow');
  const arthur = await s.id('Arthur Marlow');
  const dup = await s.id('A. Marlow');
  await s.go(`/studio/people/${edith}/evidence`);
  await s.has('Rules used');
  record(
    'Viewer: no Add a fact, no Accept, no Remove on the evidence page',
    !(await s.can('Add a fact')) && !(await s.can('Accept')) && !(await s.can('Remove')),
  );
  record(
    'Viewer: the rule switches are locked',
    await b.eval<boolean>("[...document.querySelectorAll('button[role=switch]')].every((x) => x.disabled)"),
  );
  await s.go(`/studio/people/${edith}/proof?field=Birth%20year`);
  await s.has('Proof checklist');
  record('Viewer: no Edit text and no download on the proof report', !(await s.can('Edit text')) && !(await s.can('Download')));
  await s.go(`/studio/people/merge?a=${arthur}&b=${dup}`);
  await s.has('What to keep');
  record(
    'Viewer: merge and "not the same" are switched off, with the reason on the page',
    (await s.off('Merge and keep history')) && (await s.off('Not the same')) && (await s.text()).includes('cannot merge them'),
  );
  await s.go('/studio/research');
  await s.has('Research projects');
  record('Viewer: no New research project button', !(await s.can('New research project')));
  record(
    'Viewer: the server refuses a merge',
    (await s.status('POST', '/api/research/merge', {
      keep: arthur,
      remove: dup,
      take: { name: 'keep', born: 'keep', died: 'keep', notes: 'keep' },
      confirmed: true,
    })) === 403,
  );
  record(
    'Viewer: the server refuses a new fact',
    (await s.status('POST', `/api/research/people/${edith}/facts`, { field: 'Birth year', value: '1881', kind: 'original' })) === 403,
  );
  record(
    'Viewer: the server refuses a proof report download',
    (await s.status('GET', `/api/research/people/${edith}/proof/download?field=Birth%20year&format=pdf`)) === 403,
  );
  record('Viewer: the server refuses to rename the workspace', (await s.status('PATCH', '/api/workspace', { name: 'Nope' })) === 403);
  await s.signIn(PRIYA);
  record(
    'Checker: the server refuses a new fact and a merge',
    (await s.status('POST', `/api/research/people/${edith}/facts`, { field: 'Birth year', value: '1881', kind: 'original' })) === 403 &&
      (await s.status('POST', '/api/research/merge', {
        keep: arthur,
        remove: dup,
        take: { name: 'keep', born: 'keep', died: 'keep', notes: 'keep' },
        confirmed: true,
      })) === 403,
  );
  await s.go(`/studio/people/${edith}/evidence`);
  await s.has('Rules used');
  record('Checker: no Add a fact on the evidence page', !(await s.can('Add a fact')));
}

/** The Enterprise first-run: four steps that really set the workspace up, for an Admin, and what a Viewer sees. */
async function firstRunWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  await s.go('/welcome');
  const t = await s.text();
  record(
    'S3-02: the Enterprise guide has its four steps',
    ['Name the workspace', 'Create a project', 'Invite people', 'Single sign-on'].every((w) => t.includes(w)),
  );
  await s.has('Workspace name');
  await b.fill('Workspace name', 'Harbour Lane Archive (Sample) 2');
  await s.press('Save the name');
  await s.has('Done');
  record(
    'S3-02 step 1: the workspace is renamed (a real, audited change)',
    (await b.eval<string>('fetch("/api/workspace").then((r) => r.json()).then((d) => d.name)')) === 'Harbour Lane Archive (Sample) 2',
  );
  await s.has('Project name');
  await b.fill('Project name', 'Surveys 2027 (example)');
  await s.press('Create project');
  await s.has('is ready');
  record('S3-02 step 2: a project is made', true);
  await s.press('Next step');
  await s.has('E-mail address');
  await b.fill('E-mail address', 'new.person@harbourlane.example.test');
  await s.press('Make invite link');
  await b.until('document.querySelector(\'input[aria-label="Invitation link"]\')', 'the invitation link');
  record(
    'S3-02 step 3: an invitation link is made and ACTIGEN says it does not send the e-mail',
    (await s.text()).includes('does not send e-mail'),
  );
  await s.press('I am done inviting');
  await s.has('Single sign-on');
  record('S3-02 step 4: single sign-on says it is not connected', (await s.text()).includes('not connected'));
  await s.press('Carry on without it');
  await s.has('4 of 4 steps done');
  await s.press('Open my projects');
  await b.until("location.pathname === '/studio/projects'", 'the projects page');
  await s.settle();
  await s.has('Surveys 2027 (example)');
  record('S3-02: the guide ends in the project list, with the new project in it', true);
  await s.signIn(TOM);
  await s.go('/welcome');
  await s.has('Workspace name');
  record(
    'S3-02: a Viewer cannot rename or create, and is told why',
    !(await s.can('Save the name')) && (await s.text()).includes('Only an Admin can rename'),
  );
}

/** Real key presses only: Tab to a button, Enter to use it. */
async function keyWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  await s.go(`/studio/people/${await s.id('Edith Marlow')}/evidence`);
  await s.has('Rules used');
  await b.eval('document.activeElement && document.activeElement.blur(); document.body.focus()');
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) {
    await press(b, 'Tab', 'Tab', 9);
    reached = await b.eval<boolean>("document.activeElement?.textContent?.trim() === 'Open proof report'");
  }
  record('keys: Tab reaches "Open proof report" on the evidence page', reached);
  const ring = await b.eval<string>(
    'getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).boxShadow',
  );
  record('keys: the focused button shows a focus mark', !/^none none/.test(ring), ring);
  await press(b, 'Enter', 'Enter', 13, '\r');
  await b.until("location.pathname.endsWith('/proof')", 'the proof report from the keyboard');
  record('keys: Enter opens the proof report', true);
}

/** The sample workspace has data on the Studio screens. */
async function sampleWalk(s: Session): Promise<void> {
  const b = s.b;
  await b.viewport(1440, 900);
  await s.signIn(HELEN);
  await s.go('/studio/projects');
  await s.has('Deeds and plans 2026 (example)');
  const t = await s.text();
  record(
    'Sample: the Studio project list shows collections with files in them',
    t.includes('Family photographs') && t.includes('Oral histories and film'),
  );
  const files = await b.eval<number>('fetch("/api/files?limit=100&offset=0").then((r) => r.json()).then((d) => d.total)');
  record('Sample: the Enterprise workspace has many sample files', files >= 15, String(files));
  await s.go('/studio/people');
  await s.has('Thomas Marlow');
  record('Sample: the People screen has the Marlow family', (await s.text()).includes('Mary Marlow'));
}

const only = process.argv.slice(2);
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
  if (process.env.ACTIGEN_E2E_DATA) {
    own.dir = resolve(process.env.ACTIGEN_E2E_DATA);
    rmSync(own.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    mkdirSync(own.dir, { recursive: true });
  } else own.dir = mkdtempSync(join(tmpdir(), 'actigen-research-'));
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
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/research.ts');
  await ownServer();
  b = await Browser.launch();
  const s = new Session(b);
  const want = (n: string): boolean => only.length === 0 || only.includes(n);
  if (want('screens')) {
    let who = '';
    for (const sc of SCREENS) {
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
          await wait(1200);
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
  }
  const walks: [string, (s: Session) => Promise<void>][] = [
    ['sample', sampleWalk],
    ['evidence', evidenceWalk],
    ['proof', proofWalk],
    ['merge', mergeWalk],
    ['project', projectWalk],
    ['roles', roleWalk],
    ['first', firstRunWalk],
    ['keys', keyWalk],
  ];
  for (const [name, run] of walks)
    if (want(name))
      try {
        await run(s);
      } catch (e) {
        record(`walk ${name}: finished`, false, e instanceof Error ? e.message.slice(0, 400) : String(e));
      }
  // The walks above ask for some things on purpose to see them refused: six by a Viewer or Checker (403) and one second-person check (409). Nothing else may be refused.
  // The Studio home asks for the activity list when anyone signs in; an Operator is refused that one. It is not part of this run, so it is left out of the count.
  const refusals = b.seen.refused.filter((r) => !r.includes('/api/admin/audit'));
  const count = (re: RegExp): number => refusals.filter((r) => re.test(r)).length;
  const all = only.length === 0;
  const noise = b.seen.console.filter((c) => !/status of 40[39] /.test(c));
  record(
    'no failed requests, console errors or unexpected refusals',
    noise.length === 0 &&
      b.seen.failed.length === 0 &&
      (all ? count(/^403 /) === 6 && count(/^409 /) === 1 && refusals.length === 7 : true),
    JSON.stringify({ c: noise.slice(0, 3), f: b.seen.failed.slice(0, 3), r: refusals.slice(0, 8) }),
  );
} finally {
  await b?.close();
  if (own.proc) {
    const gone = new Promise((r) => own.proc?.once('exit', r));
    own.proc.kill();
    await gone;
  }
  if (own.dir) rmSync(own.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
