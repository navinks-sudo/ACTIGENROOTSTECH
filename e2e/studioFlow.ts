// The Studio as one journey, for an organisation (Helen, Harbour Lane) and an archive (Ruth, Larkfield):
// add files -> the project or collection -> open a file -> its Tools -> run (Not connected) -> type the result -> a checker approves
// in the Review queue -> it shows on the file. Then every one of the 161 tools is reached from the rail (Tools, then the tool)
// and shows its step bar, the account rules still hold for an Operator, and an archive Viewer's request reaches Access requests.
// Run: node --env-file=.local/env e2e/studioFlow.ts helen|ruth   (no argument runs Helen; ports 8195 and 8196)
import { resolve } from 'node:path';
import { FAMILY_FEATURES } from '../shared/familyFeatures.ts';
import { root, scenario, wait, type Run } from './harness.ts';

const who = process.argv[2] === 'ruth' ? 'ruth' : 'helen';
const ORG = {
  helen: {
    admin: 'helen.ashford@harbourlane.example.test',
    checker: 'priya.nair@harbourlane.example.test',
    operator: 'marcus.bell@harbourlane.example.test',
    first: '/studio/projects',
    port: 8195,
  },
  ruth: {
    admin: 'ruth.calder@larkfield.example.test',
    checker: 'mei.lin@larkfield.example.test',
    operator: 'daniel.okoro@larkfield.example.test',
    viewer: 'grace.whitlock@larkfield.example.test',
    first: '/studio/collections',
    port: 8196,
  },
}[who];
process.env.ACTIGEN_SHOTS ??= resolve(root, '.local', 'shots', 'studio-flow');
const SAMPLE = resolve(root, 'web', 'public', 'samples', 'census.webp');
/** One tool per area, run end to end: documents, repair, audio, photos, people, admin. */
const FLOW: { n: number; kind: 'paper' | 'photo' | 'tape' | null; area: string }[] = [
  { n: 37, kind: 'paper', area: 'documents' },
  { n: 16, kind: 'photo', area: 'repair' },
  { n: 44, kind: 'tape', area: 'audio' },
  { n: 71, kind: 'photo', area: 'photos' },
  { n: 77, kind: 'photo', area: 'people' },
  { n: 152, kind: 'paper', area: 'admin' },
];

await scenario({ name: `studioFlow-${who}`, port: ORG.port, email: ORG.admin }, async (t) => {
  const { page, check } = t;
  const signIn = async (email: string): Promise<void> => {
    await page.goto('about:blank');
    await page.clearSite();
    await page.goto(`${t.base}/signin`);
    await page.until("document.querySelector('input[type=password]')", 'sign-in form');
    await page.fill('Email', email);
    await page.fill('Password', process.env.SEED_PASSWORD ?? '');
    await page.eval("document.querySelector('button[type=submit]').click()");
    await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'a page after sign in', 15000);
    await wait(400);
  };
  const studioFrame = (): Promise<boolean> => page.eval<boolean>("!!document.querySelector('nav[aria-label=Studio]')");
  const at = (): Promise<string> => page.eval<string>('location.pathname');
  const has = (text: string): Promise<boolean> => page.eval<boolean>(`document.body.innerText.includes(${JSON.stringify(text)})`);
  const clickSel = (sel: string): Promise<boolean> =>
    page.eval<boolean>(
      `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`,
    );
  const files = async (): Promise<{ id: string; kind: string; name: string }[]> =>
    (await page.eval<{ files: { id: string; kind: string; name: string }[] }>("fetch('/api/files?limit=200').then(r => r.json())")).files;

  // 1. The first page, and a typed Studio address, open in the Studio frame.
  await t.open('/studio', 1440, 900, "document.querySelector('h1')");
  check('/studio opens the first Studio page', (await at()) === ORG.first, await at());
  check('in the Studio frame', await studioFrame());
  await t.open('/studio/nope', 1440, 900, "document.querySelector('h1')");
  check('a missing Studio address stays in the Studio frame', await studioFrame());
  await t.open('/app/settings', 1440, 900, "document.querySelector('h1')");
  check('settings open in the Studio frame too', await studioFrame());

  // 2. Add files where the work is: the first project or collection.
  const cols = await page.eval<{ collections: { id: string; name: string }[] }>("fetch('/api/collections').then(r => r.json())");
  const home = cols.collections[0];
  const base = who === 'ruth' ? '/studio/collections' : '/studio/projects';
  await t.open(`${base}/${home?.id ?? ''}`, 1440, 900, "document.querySelector('h1')");
  await page.eval("[...document.querySelectorAll('main button')].find((b) => b.textContent.trim() === 'Add files').click()");
  await page.until("document.querySelector('dialog[open] input[type=file][multiple]')", 'the uploader');
  await page.setFiles('dialog[open] input[type=file][multiple]', [SAMPLE]);
  await page.until(
    "[...document.querySelectorAll('dialog[open] button')].some(b => /Add the files \\(1\\)/.test(b.textContent) && !b.disabled)",
    'the add button',
  );
  await page.eval("[...document.querySelectorAll('dialog[open] button')].find(b => /Add the files/.test(b.textContent)).click()");
  await page.until("document.body.innerText.includes('1 file added.')", 'the toast after adding', 15000);
  check('adding files says how many and offers the next step', await has('Open the first one'));
  await t.shot(`${who}-01-added.png`);
  await page.click('Open the first one');
  await page.until("location.pathname.endsWith('/read') && document.querySelector('h1')", 'the new file');
  await page
    .until(
      "document.querySelector('nav[aria-label^=\"Work on\"]') && document.body.innerText.includes('Found by tools')",
      'the file and its tools',
    )
    .catch(() => undefined);
  check('the next step opens the new file', /\/studio\/files\/[^/]+\/read$/.test(await at()), await at());
  check('the file page shows its tools bar', await page.eval<boolean>('!!document.querySelector(\'nav[aria-label^="Work on"]\')'));
  check('the file page shows what tools found', await has('Found by tools'));

  // 3. From the file: Tools lists the tools for this kind of file; one opens with the file already picked.
  const fileId = (await at()).split('/')[3] ?? '';
  await clickSel('nav[aria-label^="Work on"] button');
  await page.until("document.querySelector('dialog[open] a[data-tool]')", 'the tools of this file');
  const listed = await page.eval<number>("document.querySelectorAll('dialog[open] a[data-tool]').length");
  check('the file lists its tools in plain groups', listed > 10, String(listed));
  await t.shot(`${who}-02-file-tools.png`);
  const firstTool = await page.eval<string>("document.querySelector('dialog[open] a[data-tool]').dataset.tool");
  await clickSel('dialog[open] a[data-tool]');
  await page.until("document.querySelector('nav[aria-label=Steps]')", 'the tool page');
  await page
    .until(`document.querySelector('#run-file-${firstTool} option[value="${fileId}"]')`, 'the file list of the tool')
    .catch(() => undefined);
  check(
    'a tool from the file opens with the file picked',
    (await page.eval<string>(`document.querySelector('#run-file-${firstTool}')?.value ?? ''`)) === fileId,
  );

  // 4. One tool per area, end to end: run, Not connected, type the result. The Admin's own result counts at once
  //    (the server lets her role check it); a result about a person, or one typed by an Operator, waits for a second person.
  const all = await files();
  const pick = (kind: string | null): string => (kind ? (all.find((f) => f.kind === kind)?.id ?? '') : '');
  const done: { n: number; file: string; text: string }[] = [];
  const typeOne = async (n: number, file: string, area: string): Promise<string> => {
    await t.open(`/studio/tools/${n}${file ? `?file=${file}` : ''}`, 1440, 900, "document.querySelector('nav[aria-label=Steps]')");
    await clickSel('#tool-step-2 button');
    await page.until(`!!document.querySelector('#typed-${n}') || document.body.innerText.includes('Sent for approval')`, `the run of ${n}`);
    const typeable = await page.eval<boolean>(`!!document.querySelector('#typed-${n}')`);
    check(`${area} tool ${n}: Not connected, with a way to type the result`, typeable);
    if (!typeable) return '';
    const text = `Typed by hand for ${area} (${Date.now()})`;
    await page.fill('Type the result yourself', text);
    await page.until(
      "[...document.querySelectorAll('#tool-step-2 button')].some((b) => b.textContent.includes('Keep it for review') && !b.disabled)",
      'the keep button',
    );
    await page.click('Keep it for review');
    try {
      await page.until("/Accepted|Waiting for a check/.test(document.querySelector('#tool-step-3').innerText)", `the kept result of ${n}`);
    } catch {
      check(
        `tool ${n}: the typed result is kept`,
        false,
        await page.eval<string>("document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300)"),
      );
      return '';
    }
    done.push({ n, file, text });
    // the newest result is listed first
    return page.eval<string>("/Accepted/.test(document.querySelector('#tool-step-3 li')?.innerText ?? '') ? 'accepted' : 'draft'");
  };
  for (const f of FLOW) {
    if (f.kind && !pick(f.kind)) {
      console.log(`NOTE  ${f.area} tool ${f.n}: this space has no ${f.kind} file to run it on, so it is skipped`);
      continue;
    }
    const state = await typeOne(f.n, pick(f.kind), f.area);
    if (state) check(`${f.area} tool ${f.n}: the typed result is kept (${state})`, true);
    if (f.n === 37) await t.shot(`${who}-03-tool-flow.png`);
  }
  await signIn(ORG.operator);
  const opState = await typeOne(37, pick('paper'), 'documents by an Operator');
  // whether it waits depends on the Operator's role in this space (the server decides); either way it is kept
  check(`an Operator's typed result is kept (${opState || 'not kept'})`, opState !== '');

  // 5. The checker accepts what waits, in the Review queue.
  await signIn(ORG.checker);
  await t.open('/studio/review', 1440, 900, "document.querySelector('h1')");
  check(
    'the review queue has no underlined link among its row buttons',
    await page.eval<boolean>("![...document.querySelectorAll('td a')].some(a => a.textContent.trim() === 'Correct')"),
  );
  let accepted = 0;
  for (let i = 0; i < 40; i++) {
    const row = await page.eval<boolean>(
      `(() => { const b = [...document.querySelectorAll('main button')].find(x => x.textContent.trim() === 'Accept' && !x.disabled); if (!b) return false; b.click(); return true; })()`,
    );
    if (!row) break;
    accepted++;
    await wait(900);
  }
  check('the checker accepts the waiting results from the Review queue', accepted >= 1, `${accepted} accepted`);
  await t.shot(`${who}-04-review.png`);

  // 6. Back as the Admin: each accepted result shows on its file, with a link back to the tool.
  await signIn(ORG.admin);
  for (const d of done.filter((x) => x.file)) {
    const kind = all.find((f) => f.id === d.file)?.kind;
    const homePage = kind === 'tape' ? `/studio/audio/${d.file}` : `/studio/files/${d.file}/read`;
    await t.open(homePage, 1440, 900, "document.body.innerText.includes('Found by tools')");
    await page.until(`document.body.innerText.includes(${JSON.stringify(d.text)})`, `result ${d.n} on its file`).catch(() => undefined);
    check(`tool ${d.n}: the checked result shows on the file`, (await has(d.text)) && (await has('Checked')));
  }
  await t.open('/studio/tools/152', 1440, 900, "document.querySelector('nav[aria-label=Steps]')");
  check('a whole-workspace tool keeps its checked result', await has('checked result'));

  // 7. Where things lead: Connections says what works without an engine; Review and Reports open.
  await t.open('/studio/connections', 1440, 900, "document.querySelector('h1')");
  check(
    'Connections says the reading engine is not connected and what works now',
    (await has('What works now')) && (await has('Ask them to connect it')),
  );
  await t.shot(`${who}-05-connections.png`);
  if (who === 'helen') {
    await t.open('/studio/reports', 1440, 900, "document.querySelector('h1')");
    check('Reports open', await studioFrame());
    await t.open(`/studio/projects/${home?.id ?? ''}/exports`, 1440, 900, "document.querySelector('h1')");
    check('the project offers its exports', await has('Export'));
  } else {
    await t.open('/studio/reading-room', 1440, 900, "document.querySelector('h1')");
    await page.click('Access requests');
    await page.until("location.pathname === '/admin/requests'", 'access requests');
    check('the Reading room leads to Access requests', true);
  }

  // 8. Every one of the 161 tools: Tools on the rail, then the tool. Each shows the step bar (or its own working screen).
  const OWN = [6, 7, 11, 143, 157, 158, 160, 161];
  await t.open('/studio/projects', 1440, 900, "document.querySelector('h1')");
  await page.eval(
    "[...document.querySelectorAll('nav[aria-label=Studio] a')].find(a => a.getAttribute('href') === '/studio/tools').click()",
  );
  await page.until("document.querySelectorAll('a[data-tool]').length > 100", 'the tool list');
  const nos = await page.eval<number[]>("[...document.querySelectorAll('a[data-tool]')].map(a => Number(a.dataset.tool))");
  const want = 161 - FAMILY_FEATURES.size;
  check(`all ${want} tools for an organisation are listed under Tools`, new Set(nos).size === want, `${new Set(nos).size} listed`);
  check(
    'no family feature is listed while they are switched off',
    !nos.some((n) => FAMILY_FEATURES.has(n)),
    nos.filter((n) => FAMILY_FEATURES.has(n)).join(','),
  );
  const before = page.seen.console.length;
  const broken: number[] = [];
  for (const n of [...new Set(nos)].sort((a, b) => a - b)) {
    await page.eval(`document.querySelector('a[data-tool="${n}"]').click()`);
    try {
      await page.until(
        OWN.includes(n)
          ? "location.pathname.startsWith('/studio/tools/') && document.querySelector('h1')"
          : "document.querySelector('nav[aria-label=Steps]')",
        `tool ${n}`,
      );
    } catch {
      broken.push(n);
    }
    await t.open('/studio/tools', 1440, 900, "document.querySelectorAll('a[data-tool]').length > 100");
  }
  check('every tool opens in two clicks from the rail with its step bar', broken.length === 0, broken.join(','));
  check(
    'no console errors while opening every tool',
    page.seen.console.length === before,
    page.seen.console.slice(before, before + 3).join(' | '),
  );

  // 9. Sizes: the Files page and a tool page fit at 1024 and 390.
  for (const w of [1024, 390]) {
    await t.open('/studio/files', w, 900, "document.querySelector('h1')");
    check(`Files fits at ${w}`, await t.fits());
    await t.open('/studio/tools/16', w, 900, "document.querySelector('nav[aria-label=Steps]')");
    check(`a tool page fits at ${w}`, await t.fits());
    await t.shot(`${who}-06-tool-${w}.png`);
  }

  // 10. The account rules still hold: an Operator has no Admin or Connections.
  await signIn(ORG.operator);
  await t.open('/studio/files', 1440, 900, "document.querySelector('h1')");
  const quiet = page.seen.console.length;
  check(
    'the server refuses an Operator who tries to change the role rules',
    (await page.eval<number>(
      "fetch('/api/session').then((r) => r.json()).then((me) => fetch('/api/admin/roles/cell', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-csrf-token': me.csrf }, body: JSON.stringify({ role: 'viewer', classKey: 'read', level: 'Full' }) })).then((r) => r.status)",
    )) === 403,
  );
  page.seen.console.length = quiet; // the refusal above was asked for
  await t.open('/studio/connections', 1440, 900, "document.querySelector('h1')");
  check('an Operator is told Connections is for the Admin', !(await has('What works now')));

  // 11. An archive Viewer asks for a tool; the request reaches the Admin's Access requests.
  const viewer = 'viewer' in ORG ? ORG.viewer : '';
  if (viewer) {
    await signIn(viewer);
    const asked = page.seen.console.length;
    const ask = await page.eval<number>(`(async () => {
      for (let n = 1; n <= 161; n++) { const r = await fetch('/api/features/' + n); if (r.status === 403) { const b = await r.json(); if (b.can_request) return n; } }
      return 0; })()`);
    if (ask) {
      await t.open(`/studio/tools/${ask}`, 1440, 900, "document.querySelector('h1')");
      check('a closed tool lets the Viewer ask instead of a dead end', await has('Send my request'));
      await page.fill('Why do you need it', 'To check the parish registers for a visitor.');
      await page.click('Send my request');
      await wait(800);
      await signIn(ORG.admin);
      await t.open('/admin/requests', 1440, 900, "document.querySelector('h1')");
      check("the Viewer's request appears in Access requests", await has('Grace Whitlock'));
      // the Viewer's closed tools answer 403 on purpose; keep any other message
      page.seen.console.splice(asked, Infinity, ...page.seen.console.slice(asked).filter((m) => !/status of 403/.test(m)));
      await t.shot(`${who}-07-requests.png`);
    } else check('the Viewer has a tool to ask for', false, 'none requestable');
  }

  const noise = t.noise('/decision', 'favicon', 'can_request', '/api/features/', '/api/admin/roles/cell');
  check('no console errors or unexpected refusals', noise.length === 0, noise.slice(0, 4).join(' | '));
});
export type { Run };
