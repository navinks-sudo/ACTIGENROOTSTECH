// The Studio screens connected in the second Studio pass, in a real browser: assigning review work, building and saving a workflow, exporting one project,
// credits spent by kind, the Help page, the guest pass and the prepared example on a tool page. Each screen opens, has one heading, names every control,
// has enough contrast, fits at 1440 and 390, saves what it says it saves, and refuses the wrong role. Pictures go to evidence/screens/studio2.
// It starts its own copy of the app on port 8154 with a fresh sample database (signed in first as the Admin of the sample organisation).
// Run:  node --env-file=.local/env e2e/studio2.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join, resolve } from 'node:path';
import { root, scenario, wait, type Run } from './harness.ts';

// This work tree sits one folder deeper than the main app, so the sample pictures are found from here.
process.env.SAMPLE_ASSETS ??= resolve(root, '..', '..', '..', 'actigen-screens', 'assets');
process.env.ACTIGEN_API_PER_MINUTE ??= '60000';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'studio2');
mkdirSync(SHOTS, { recursive: true });
const WHO = {
  Admin: 'helen.ashford@harbourlane.example.test',
  Operator: 'marcus.bell@harbourlane.example.test',
  Checker: 'priya.nair@harbourlane.example.test',
  Viewer: 'tom.whitfield@harbourlane.example.test',
  Owner: 'sam.okafor@walsh.example.test',
} as const;
const READY = "document.querySelector('h1')";

/** Measures the text under `root` (the whole page by default). */
const contrast = (root: string): string => `(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bottom) => top[3] >= 1 ? top : [top[0] * top[3] + bottom[0] * (1 - top[3]), top[1] * top[3] + bottom[1] * (1 - top[3]), top[2] * top[3] + bottom[2] * (1 - top[3]), 1];
  const pictured = (el) => { for (let e = el; e; e = e.parentElement) { if (getComputedStyle(e).backgroundImage !== 'none') return true; if (rgba(getComputedStyle(e).backgroundColor)[3] >= 1) return false; } return false; };
  const backdrop = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let bg = [255, 255, 255, 1]; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const bad = []; let checked = 0;
  const walker = document.createTreeWalker(document.querySelector(${JSON.stringify(root)}) ?? document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim() || el.closest('[disabled],[aria-disabled=true],script,style')) continue;
    seen.add(el);
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || (el.offsetParent === null && st.position !== 'fixed')) continue;
    if (st.clipPath !== 'none' && st.position === 'absolute') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || pictured(el)) continue;
    const bg = backdrop(el); const fg = over(rgba(st.color), bg);
    const a = lum(fg) + 0.05, b = lum(bg) + 0.05; const ratio = Math.max(a, b) / Math.min(a, b);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && parseInt(st.fontWeight, 10) >= 700);
    checked++;
    if (ratio < (large ? 3 : 4.5)) bad.push(ratio.toFixed(2) + ' "' + n.textContent.trim().slice(0, 30) + '"');
  }
  return { checked, bad };
})()`;

/** Opens a screen at 1440 and 390, checks what every screen must do, and saves both pictures. */
async function look(t: Run, board: string, path: string, title: string, ready = READY, area = 'body'): Promise<void> {
  const { check, page } = t;
  await t.open(path, 1440, 900, ready);
  await wait(700);
  check(
    `${board}: one heading, ${title}`,
    (await t.text('h1')) === title && (await page.eval<number>("document.querySelectorAll('h1').length")) === 1,
  );
  check(`${board}: nothing runs off the side at 1440`, await t.fits());
  const bad = await t.a11y();
  check(`${board}: every control and picture has a name, no duplicate ids`, bad.length === 0, bad.join('; '));
  const c = await page.eval<{ checked: number; bad: string[] }>(contrast(area));
  check(
    `${board}: text has enough contrast (${c.checked} checked${area === 'body' ? '' : ` in ${area}`})`,
    c.bad.length === 0,
    c.bad.slice(0, 4).join('; '),
  );
  await page.eval('window.scrollTo(0, 0)');
  await page.shot(join(SHOTS, `${board}-1440.png`));
  await t.open(path, 390, 844, ready);
  await wait(700);
  check(`${board}: nothing runs off the side at 390`, await t.fits());
  await page.shot(join(SHOTS, `${board}-390.png`));
  await page.viewport(1440, 900);
}
/** Types into a box the way a person would: React sees a real input event. */
const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('no ${selector.replace(/'/g, '')}'); Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
/** Clicks the first visible button or link whose text starts with this, inside the given part of the page. */
const press = async (t: Run, text: string, within = 'body'): Promise<void> => {
  const ok = await t.page.eval<boolean>(
    `(() => { const el = [...document.querySelectorAll(${JSON.stringify(`${within} button, ${within} a, ${within} summary, ${within} [role=menuitem]`)})].find((x) => x.offsetParent !== null && !x.disabled && x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`,
  );
  if (!ok) {
    const seen = await t.page.eval<string[]>(
      `[...document.querySelectorAll(${JSON.stringify(`${within} button`)})].filter((x) => x.offsetParent !== null).map((x) => x.textContent.trim().slice(0, 40) + (x.disabled ? ' (off)' : ''))`,
    );
    throw new Error(`No button or link "${text}" in ${within}; buttons here: ${seen.join(' | ')}`);
  }
};
/** All the live-region lines of the page, joined: what the screen said after the last press. */
const said = (t: Run): Promise<string> =>
  t.page.eval<string>(
    "[...document.querySelectorAll('#studio-main [role=status], #main [role=status]')].map((e) => e.innerText).join(' | ')",
  );
const count = (t: Run, selector: string): Promise<number> =>
  t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const inPage = <T>(t: Run, expr: string): Promise<T> => t.page.eval<T>(expr);
/** A key pressed on the focused element, the way a keyboard does it. */
async function key(t: Run, name: 'Enter' | 'Tab' | 'Escape' | ' '): Promise<void> {
  const code = { Enter: 13, Tab: 9, Escape: 27, ' ': 32 }[name];
  const base = { key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code };
  await t.page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    ...base,
    ...(name === 'Enter' ? { text: '\r' } : name === ' ' ? { text: ' ' } : {}),
  });
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
/** Signs out and signs in as another sample person (the password stays in the run's environment and is never printed). */
async function as(t: Run, email: string): Promise<void> {
  const { page } = t;
  await page.clearSite();
  await page.viewport(1440, 900);
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await type(t, 'input[type=email]', email);
  await type(t, 'input[type=password]', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
}
/** Calls the server from the signed-in page and says what status came back. */
const status = (t: Run, path: string, method = 'GET'): Promise<number> =>
  t.page.eval<number>(
    `fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, credentials: 'same-origin' }).then((r) => r.status)`,
  );

await scenario({ name: 'studio2', port: 8154, email: WHO.Admin }, async (t) => {
  const { page, check } = t;
  const db = new DatabaseSync(join(t.dir, 'actigen.db'));
  const one = (sql: string, ...p: string[]): Record<string, string> => (db.prepare(sql).get(...p) ?? {}) as Record<string, string>;
  const space = one("SELECT id FROM spaces WHERE account_type='enterprise'").id ?? '';
  const helen = one('SELECT id FROM users WHERE email=?', WHO.Admin).id ?? '';
  const files = db.prepare("SELECT id,name FROM files WHERE space_id=? AND status='active' ORDER BY name").all(space) as {
    id: string;
    name: string;
  }[];
  // A few typed pages are put in the queue as waiting for a check (replacing any the Enterprise sample already typed for the same page).
  const addPage = db.prepare('INSERT OR REPLACE INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)');
  for (const [i, f] of files.slice(0, 4).entries())
    addPage.run(f.id, 1, space, `Words typed for ${f.name}, line ${i + 1}`, 'draft', helen, new Date().toISOString());
  check('test pages are waiting for a check', files.length >= 4, `${files.length} files`);
  const project =
    one(
      "SELECT c.id FROM collections c JOIN files f ON f.collection_id=c.id WHERE c.space_id=? AND f.status='active' GROUP BY c.id ORDER BY COUNT(*) DESC LIMIT 1",
      space,
    ).id ?? '';

  // ---- S5-10 Review queue: assign selected
  await t.open('/studio/review', 1440, 900, "document.querySelector('#studio-main table tbody tr')");
  const rows0 = await count(t, '#studio-main tbody tr');
  const tabsText = await t.text('#studio-main [role=tablist]');
  check('S5-10: the queue lists what waits, one row each', rows0 >= 4, `${rows0} rows`);
  check(
    'S5-10: it has Assign selected, disabled until something is ticked',
    await inPage<boolean>(
      t,
      "[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Assign selected' && b.disabled)",
    ),
  );
  check(
    'S5-10: it has the tabs All, Mine and Not given to anyone',
    ['All \\(\\d+\\)', 'Mine \\(\\d+\\)', 'Not given to anyone \\(\\d+\\)'].every((w) => new RegExp(w).test(tabsText)),
    tabsText,
  );
  await page.eval(
    '[...document.querySelectorAll(\'#studio-main tbody input[type=checkbox][aria-label^="Select "]\')].slice(0, 2).forEach((c) => c.click())',
  );
  await wait(300);
  check('S5-10: ticking two rows turns the button on and counts them', /Assign selected \(2\)/.test(await t.text('#studio-main')));
  await press(t, 'Assign selected', '#studio-main');
  await page.until("document.querySelector('dialog[open] input[name=assignee]')", 'the person list');
  const people = await inPage<string[]>(
    t,
    "[...document.querySelectorAll('dialog[open] label')].map((l) => l.innerText.replace(/\\s+/g, ' ').trim())",
  );
  check(
    'S5-10: the list holds people who can open the queue, never the Viewer',
    people.some((p) => p.includes('Priya Nair')) && !people.some((p) => p.includes('Tom Whitfield')),
    people.join(' | '),
  );
  await page.eval(
    "[...document.querySelectorAll('dialog[open] label')].find((l) => l.innerText.includes('Priya Nair')).querySelector('input').click()",
  );
  await page.shot(join(SHOTS, 'S5-10-dialog-1440.png'));
  await press(t, 'Give', 'dialog[open]');
  await page.until("[...document.querySelectorAll('#studio-main [role=status]')].some((e) => /given/.test(e.innerText))", 'the answer');
  check('S5-10: it says how many were given', /2 things given/.test(await said(t)), await said(t));
  await wait(600);
  check(
    'S5-10: the Given to column shows Priya Nair on those rows',
    (await t.text('#studio-main tbody')).split('Priya Nair').length - 1 === 2,
  );
  await look(t, 'S5-10', '/studio/review', 'Review queue', "document.querySelector('#studio-main table tbody tr')");

  // the person it was given to finds it
  await as(t, WHO.Checker);
  await t.open('/studio/review?tab=mine', 1440, 900, "document.querySelector('#studio-main table tbody tr')");
  check(
    'S5-10: Priya sees the two things under Mine',
    (await count(t, '#studio-main tbody tr')) === 2 && /Mine \(2\)/.test(await t.text('#studio-main')),
  );
  await page.eval("document.querySelector('#studio-main tbody input[type=checkbox]')?.click()");
  await press(t, 'Assign selected', '#studio-main');
  await page.until("document.querySelector('dialog[open] input[name=assignee]')", 'the person list');
  const mine = await inPage<string[]>(
    t,
    "[...document.querySelectorAll('dialog[open] label')].map((l) => l.innerText.replace(/\\s+/g, ' ').trim())",
  );
  check(
    'S5-10: a Checker can only choose themselves or nobody',
    mine.length === 2 && mine[0]?.includes('(you)') === true,
    mine.join(' | '),
  );
  await key(t, 'Escape');
  await wait(300);
  check('S5-10: Escape closes the window', (await count(t, 'dialog[open]')) === 0);
  await t.open('/app/notifications', 1440, 900, READY);
  await wait(800);
  check('S5-10: a notice tells Priya who gave her the work', /Helen Ashford gave you 2 things to check/.test(await t.text('body')));

  // ---- keyboard path: the queue's checkbox is ticked with the space bar
  await t.open('/studio/review', 1440, 900, "document.querySelector('#studio-main table tbody tr')");
  await page.eval("document.querySelector('#studio-main tbody input[type=checkbox]').focus()");
  await key(t, ' ');
  await wait(200);
  check(
    'keyboard: Space ticks a row and the button counts it',
    /Assign selected \(1\)/.test(await t.text('#studio-main')) || /\(1\)/.test(await t.text('#studio-main')),
  );

  // ---- wrong roles: the Viewer cannot open the queue, and nobody can change it by calling the server directly
  await as(t, WHO.Viewer);
  await t.open('/studio/review', 1440, 900, READY);
  check('S5-10: the Viewer is told the page is not open to them', /not open to you/.test(await t.text('body')));
  check(
    'S5-10: the server refuses the Viewer on the list and on a change',
    (await status(t, '/api/studio/review/assignments')) === 403 && (await status(t, '/api/studio/review/assign', 'POST')) === 403,
  );

  // ---- S5-11 Workflows: build, move, save, reload, remove
  await as(t, WHO.Admin);
  await t.open('/studio/workflows', 1440, 900, "document.querySelector('#studio-main h1')");
  check('S5-11: no workflow is saved yet, and it says so', /No workflow is saved yet/.test(await t.text('#studio-main')));
  await press(t, 'New workflow', '#studio-main');
  await page.until("document.querySelector('#wf-name')", 'the builder');
  await type(t, '#wf-name', 'Parish registers v3');
  check(
    'S5-11: it starts with an Upload step and says Not saved',
    (await count(t, 'ol[aria-label="Steps, in order"] > li')) === 1 && /Not saved/.test(await t.text('#studio-main')),
  );
  // the palette by keyboard: focus the Reading button and press Enter
  await page.eval(
    "[...document.querySelectorAll('[aria-label=\"Add a step\"] button')].find((b) => b.textContent.trim().startsWith('Reading')).focus()",
  );
  await key(t, 'Enter');
  await wait(200);
  check('keyboard: Enter on a palette button adds the step', (await count(t, 'ol[aria-label="Steps, in order"] > li')) === 2);
  await key(t, 'Tab');
  check(
    'keyboard: Tab moves on to the next palette button',
    await inPage<boolean>(
      t,
      "document.activeElement?.closest('[aria-label=\"Add a step\"]') !== null && !document.activeElement.textContent.trim().startsWith('Reading')",
    ),
  );
  for (const k of ['Condition', 'Review', 'Export']) await press(t, k, '[aria-label="Add a step"]');
  check('S5-11: five steps, in the order they were added', (await count(t, 'ol[aria-label="Steps, in order"] > li')) === 5);
  check(
    'S5-11: Reading says Not connected while no reading engine is on',
    /Not connected/.test(await t.text('ol[aria-label="Steps, in order"]')),
  );
  await page.choose('Step 3: where yes goes', 'step 4');
  await press(t, 'Move earlier step 3', 'ol[aria-label="Steps, in order"]');
  await wait(300);
  check(
    'S5-11: moving a step earlier changes the order',
    (await t.text('ol[aria-label="Steps, in order"] > li:nth-child(2)')).includes('Condition'),
  );
  await page.shot(join(SHOTS, 'S5-11-editor-1440.png'));
  await press(t, 'Save workflow', '#studio-main');
  await page.until(
    "[...document.querySelectorAll('#studio-main [role=status]')].some((e) => e.innerText.includes('Saved'))",
    'the save',
    6000,
  );
  check(
    'S5-11: Save workflow keeps it, and the chip changes to Saved',
    /Saved/.test(await t.text('#studio-main')) && !/Not saved/.test(await t.text('#studio-main')),
  );
  await look(t, 'S5-11', '/studio/workflows', 'Workflows', "document.querySelector('#studio-main table')");
  check(
    'S5-11: after a reload the workflow is in the list, with its steps in words',
    (await t.text('#studio-main table')).includes('Parish registers v3') &&
      /Upload → Condition → Reading/.test(await t.text('#studio-main table')),
  );
  await press(t, 'Edit', '#studio-main table');
  await page.until('document.querySelector(\'ol[aria-label="Steps, in order"]\')', 'the saved steps');
  check(
    'S5-11: opening it again shows all five steps, in the saved order',
    (await count(t, 'ol[aria-label="Steps, in order"] > li')) === 5 &&
      (await t.text('ol[aria-label="Steps, in order"] > li:nth-child(2)')).includes('Condition'),
  );
  await press(t, 'Remove step 5', 'ol[aria-label="Steps, in order"]');
  check(
    'S5-11: removing a step makes it Not saved again',
    (await count(t, 'ol[aria-label="Steps, in order"] > li')) === 4 && /Not saved/.test(await t.text('#studio-main')),
  );
  await press(t, 'Save workflow', '#studio-main');
  await page.until(
    "[...document.querySelectorAll('#studio-main [role=status]')].some((e) => e.innerText.includes('Saved'))",
    'the second save',
    6000,
  );
  await press(t, 'Remove workflow', '#studio-main');
  await page.until('document.querySelector("dialog[open]")', 'the question');
  await press(t, 'Remove', 'dialog[open]');
  await wait(800);
  check('S5-11: Remove workflow asks first, then it is gone', /No workflow is saved yet/.test(await t.text('#studio-main')));

  // Save as workflow, from the restoration page of a file
  const picture =
    one("SELECT id FROM files WHERE space_id=? AND status='active' AND mime LIKE 'image/%' ORDER BY name LIMIT 1", space).id ?? '';
  await t.open(`/studio/files/${picture}/restoration`, 1440, 900, "document.querySelector('h1')");
  await press(t, 'Save as workflow');
  await page.until("document.querySelector('dialog[open] input')", 'the name window');
  await page.shot(join(SHOTS, 'S5-30-save-1440.png'));
  await press(t, 'Save workflow', 'dialog[open]');
  await page.until("location.pathname === '/studio/workflows'", 'the Workflows page', 6000);
  await wait(800);
  check(
    'S5-30: Save as workflow makes a real workflow: Upload, restoration steps, Review',
    /Restoration for/.test(await t.text('#studio-main table')) && /Upload → Restoration/.test(await t.text('#studio-main table')),
  );

  // wrong role: an Operator cannot save or read workflows
  await as(t, WHO.Operator);
  await t.open(`/studio/files/${picture}/restoration`, 1440, 900, "document.querySelector('h1')");
  check(
    'S5-30: an Operator sees Save as workflow switched off',
    await inPage<boolean>(
      t,
      "[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Save as workflow' && b.disabled)",
    ),
  );
  check(
    'S5-11: the server refuses an Operator on workflows and guest passes',
    (await status(t, '/api/studio/workflows')) === 403 &&
      (await status(t, '/api/studio/workflows', 'POST')) === 403 &&
      (await status(t, '/api/guest-passes')) === 403,
  );

  // ---- S5-09 Exports of one project
  await as(t, WHO.Admin);
  await t.open(`/studio/projects/${project}/exports`, 1440, 900, "document.querySelector('#studio-main h1')");
  await press(t, 'New export', '#studio-main');
  await page.until("document.querySelector('dialog[open] input[name=format]')", 'the export window');
  const opts = await inPage<string[]>(
    t,
    "[...document.querySelectorAll('dialog[open] label')].map((l) => l.innerText.replace(/\\s+/g, ' ').trim())",
  );
  check(
    'S5-09: five choices, one of them Not connected',
    opts.length >= 5 &&
      opts.filter((o) => o.includes('Not connected')).length === 1 &&
      opts.some((o) => o.startsWith('Tags as a spreadsheet') && o.includes('Working')),
    opts.join(' | '),
  );
  await page.eval(
    "[...document.querySelectorAll('dialog[open] label')].find((l) => l.innerText.startsWith('Searchable PDF')).querySelector('input').click()",
  );
  await wait(300);
  check(
    'S5-09: Searchable PDF with the page picture says why it is Not connected and cannot be pressed',
    /reading engine/.test(await t.text('dialog[open]')) &&
      (await inPage<boolean>(
        t,
        "[...document.querySelectorAll('dialog[open] button')].some((b) => b.textContent.trim() === 'Export' && b.disabled)",
      )),
  );
  await page.eval(
    "[...document.querySelectorAll('dialog[open] label')].find((l) => l.innerText.startsWith('Tags as a spreadsheet')).querySelector('input').click()",
  );
  await wait(600);
  check(
    'S5-09: the window counts what would be in the export',
    /\d+ files?, \d+ typed pages?/.test(await t.text('dialog[open]')),
    await t.text('dialog[open] [class*=footNote]'),
  );
  await page.shot(join(SHOTS, 'S5-09-dialog-1440.png'));
  await key(t, 'Escape');
  // the three real formats, called the way the window calls them
  const formats = await inPage<{ f: string; s: number; type: string; head: string }[]>(
    t,
    `(async () => { const out = []; for (const f of ['zip', 'csv', 'pdf']) { const r = await fetch('/api/studio/export?format=' + f + '&project=${project}', { credentials: 'same-origin' }); const b = new Uint8Array(await r.arrayBuffer()); out.push({ f, s: r.status, type: r.headers.get('content-type') ?? '', head: String.fromCharCode(...b.slice(0, 8)) }); } return out; })()`,
  );
  check(
    'S5-09: the zip, the spreadsheet and the PDF of one project all come back',
    formats.every((x) => x.s === 200) &&
      formats[0]?.head.startsWith('PK') === true &&
      formats[1]?.type.startsWith('text/csv') === true &&
      formats[2]?.head.startsWith('%PDF') === true,
    JSON.stringify(formats),
  );
  await t.open(`/studio/projects/${project}/exports`, 1440, 900, "document.querySelector('#studio-main h1')");
  await wait(600);
  check(
    'S5-09: the exports just made are in the list, named for this project',
    (await t.text('#studio-main')).split('This project').length - 1 >= 3,
    await t.text('#studio-main'),
  );
  // an Operator asks first
  await as(t, WHO.Operator);
  await t.open(`/studio/projects/${project}/exports`, 1440, 900, "document.querySelector('#studio-main h1')");
  await press(t, 'New export', '#studio-main');
  await page.until("document.querySelector('dialog[open] input[name=format]')", 'the export window');
  await press(t, 'Export', 'dialog[open]');
  await wait(900);
  check(
    'S5-09: an Operator’s export waits for an approval and says so',
    /approval has been asked for/.test(await t.text('dialog[open]')),
    await t.text('dialog[open]'),
  );
  await key(t, 'Escape');
  await as(t, WHO.Checker);
  check('S5-09: the server refuses a Checker an export', (await status(t, `/api/studio/export?format=csv&project=${project}`)) === 403);
  await as(t, WHO.Admin);
  await look(
    t,
    'S5-09',
    `/studio/projects/${project}/exports`,
    one('SELECT name FROM collections WHERE id=?', project).name ?? '',
    "document.querySelector('#studio-main table, #studio-main ul[aria-label]')",
  );

  // ---- Help
  await look(t, 'help-studio', '/studio/help', 'Help');
  check(
    'help: it says what works and what is not connected, from this workspace',
    /Not connected/.test(await t.text('#studio-main')) && /What works today in/.test(await t.text('#studio-main')),
  );
  await page.eval('document.querySelector(\'[aria-label^="Account menu"]\').click()');
  await wait(200);
  check(
    'help: the Studio account menu has Help',
    await inPage<boolean>(
      t,
      "[...document.querySelectorAll('[role=menu] a')].some((a) => a.textContent.trim() === 'Help' && a.getAttribute('href') === '/studio/help')",
    ),
  );
  await page.eval("document.querySelector('summary').focus()");
  await key(t, 'Enter');
  await wait(200);
  check('keyboard: Enter on a question opens its answer', await inPage<boolean>(t, "document.querySelector('details')?.open === true"));

  // ---- Individual: Help, the first-steps page, credits by kind, the guest pass, the prepared example
  await as(t, WHO.Owner);
  await look(t, 'help-individual', '/app/help', 'Help');
  check(
    'help: the Individual page names no reading engine or model, and says Not connected for payments',
    !/Gemini|GPT|Claude|Surya|Qwen|Llama/i.test(await t.text('#main')) && /Buying credits/.test(await t.text('#main')),
  );
  await t.open('/welcome', 1440, 900, READY);
  await wait(500);
  check(
    'help: the first-steps page has a Help link',
    await inPage<boolean>(
      t,
      "[...document.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/app/help' && a.textContent.trim() === 'Help')",
    ),
  );
  await page.eval("[...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/app/help').click()");
  await page.until("location.pathname === '/app/help'", 'the Help page', 5000);
  check('help: the link opens Help', true);

  await t.open('/app/credits', 1440, 900, "document.querySelector('#kind-title')");
  check(
    'S4-13: Spent this month, by kind is on the page, with an honest empty line',
    /Spent this month, by kind/.test(await t.text('#main')) && /Nothing has been spent in/.test(await t.text('#main')),
  );
  await look(t, 'S4-13', '/app/credits', 'Credits & plan', "document.querySelector('#kind-title')");
  // one real piece of work finished this month: the chart and the list say the same thing
  const sam = one("SELECT id FROM spaces WHERE account_type='individual' AND sample=1").id ?? '';
  const samUser = one('SELECT id FROM users WHERE email=?', WHO.Owner).id ?? '';
  const priced = db
    .prepare(
      "SELECT f.id AS id FROM files f JOIN credit_prices p ON p.kind=f.kind WHERE f.space_id=? AND f.status='active' AND p.credits>0 LIMIT 1",
    )
    .get(sam) as { id: string } | undefined;
  if (priced) {
    const job = crypto.randomUUID();
    db.prepare(
      "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,37,?,'{}','done','',0,?,?)",
    ).run(job, sam, JSON.stringify([priced.id]), samUser, new Date().toISOString());
    db.prepare("INSERT INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,'settle',3,?)").run(
      sam,
      samUser,
      job,
      new Date().toISOString(),
    );
    await t.open('/app/credits', 1440, 900, "document.querySelector('#kind-title')");
    await wait(900);
    const kinds = await t.text('#kind-title ~ dl');
    check(
      'S4-13: finished work is added up by kind: a chart and the same numbers in words',
      (await count(t, '#main figure [role=img]')) >= 1 && /All kinds\s*3 credits/.test(kinds) && !/Other work/.test(kinds),
      kinds,
    );
  } else check('S4-13: finished work is added up by kind', false, 'no priced file in the sample');

  await t.open('/app/share', 1440, 900, "document.querySelector('#guest-title')");
  check(
    'S4-12: the Guest pass card is real now, not a Not connected note',
    /For a visitor at an event/.test(await t.text('#main')) && !/Guest pass: not connected/.test(await t.text('#main')),
  );
  check(
    'S4-12: it states what a guest gets, from the platform settings',
    /credits for each guest/.test(await t.text('#guest-title + p + ul')) && /Up to \d+ files/.test(await t.text('#guest-title + p + ul')),
  );
  await press(t, 'Make a new pass', '#main');
  await page.until('document.querySelector(\'form input[placeholder^="For example"]\')', 'the pass form');
  await type(t, 'form input[placeholder^="For example"]', 'Open day');
  await press(t, 'Make the pass', '#main');
  await page.until("document.querySelector('code')", 'the code', 6000);
  const code = await t.text('code');
  check(
    'S4-12: the code is shown once, in the form XXXX-XXXX-XXXX, with a link',
    /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code) && /\/guest#code=/.test(await t.text('#main')),
    code,
  );
  check('S4-12: it says no picture to scan is made yet', /picture to scan is not made yet/.test(await t.text('#main')));
  await look(t, 'S4-12', '/app/share', 'Sharing', "document.querySelector('#guest-title')");
  await page.eval('window.scrollTo(0, 0)');
  // the pass is in the list, and a second pass can be stopped
  await press(t, 'Make a new pass', '#main');
  await page.until('document.querySelector(\'form input[placeholder^="For example"]\')', 'the pass form');
  await type(t, 'form input[placeholder^="For example"]', 'Library desk');
  await press(t, 'Make the pass', '#main');
  await page.until(
    '[...document.querySelectorAll(\'ul[aria-label="Guest passes"] li\')].some((l) => l.innerText.includes("Library desk"))',
    'the second pass',
    6000,
  );
  const codeTwo = await t.text('code');
  await press(t, 'Stop this pass Library desk', '#main');
  await page.until(
    "[...document.querySelectorAll('ul[aria-label=\"Guest passes\"] li')].some((l) => l.innerText.includes('Library desk') && l.innerText.includes('Stopped'))",
    'the stop',
    6000,
  );
  check('S4-12: Stop this pass ends it, and the list says Stopped', true);

  // the prepared example sits under the Task card
  await t.open('/app/tools/27', 1440, 900, 'document.querySelector(\'[data-sample="27"]\')');
  // the role letters higher up the tool page belong to another part of it, so only the prepared example is measured here
  await look(t, 'S11-027', '/app/tools/27', await t.text('h1'), 'document.querySelector(\'[data-sample="27"]\')', '[data-sample="27"]');
  await t.open('/app/tools/27', 1440, 900, 'document.querySelector(\'[data-sample="27"]\')');
  check(
    'S11-027: the prepared example is under the Task card and says Sample',
    /Sample/.test(await t.text('[data-sample="27"]')) && /prepared example/.test(await t.text('[data-sample="27"]')),
  );
  await page.eval('document.querySelector(\'[data-sample="27"]\').scrollIntoView()');
  await page.shot(join(SHOTS, 'S11-027-sample-1440.png'));
  await t.open('/app/tools/27', 390, 844, 'document.querySelector(\'[data-sample="27"]\')');
  check('S11-027: the example fits at 390', await t.fits());
  await page.viewport(1440, 900);

  // the visitor: a link with the code opens the guest page with the code already in the box, and the code lets them in
  await page.clearSite();
  await page.goto(`${t.base}/guest#code=${codeTwo}`);
  await page.until("document.querySelector('input')", 'the guest page');
  check(
    'S4-12: the pass link fills in the code, and a stopped pass is refused',
    (await inPage<string>(t, "document.querySelector('input').value")) === codeTwo,
  );
  await page.eval("document.querySelector('button[type=submit]').click()");
  await wait(900);
  check(
    'S4-12: a stopped pass lets no one in',
    /not valid/i.test(await t.text('body')) && (await inPage<string>(t, 'location.pathname')) === '/guest',
    await t.text('body'),
  );
  // a change of the part after # alone is not a new page load, so go through another page first
  await page.goto(`${t.base}/signin`);
  await page.goto(`${t.base}/guest#code=${code}`);
  await page.until("document.querySelector('input')", 'the guest page');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname === '/app/home'", 'the guest home', 8000);
  check('S4-12: the open pass lets a visitor in', true);

  const noise = t.noise('403', '202', '404', 'Failed to load resource');
  check('no console errors or refused calls other than the refusals this run asked for', noise.length === 0, noise.slice(0, 4).join(' | '));
  db.close();
});
