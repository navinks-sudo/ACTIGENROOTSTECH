// The family app's tools as one journey, for Maeve (Owner) and Nora (Viewer) of the Walsh family:
// every tool she may open is reached from Tools in the menu (two clicks) with its step bar; each kind of file has a Tools button and
// a "Found by tools" panel; one tool per area runs end to end (choose the file -> run -> Not connected -> type it -> check -> it shows
// on the file); Nora sees only her tools and can ask for the others; and the pages fit at 1440, 1024 and 390.
// Run: node --env-file=.local/env e2e/familyTools.ts   (port 8220; E2E_PORT moves it)
import { resolve } from 'node:path';
import { root, scenario, wait } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= resolve(root, '.local', 'shots', 'family-tools');
// opening every tool asks the server far faster than a person does
process.env.ACTIGEN_API_PER_MINUTE ??= '60000';
const OWNER = 'maeve.walsh@walsh.example.test';
const SECOND = 'sam.okafor@walsh.example.test';
const VIEWER = 'nora.walsh@walsh.example.test';
/** The tools that keep a working screen of their own: they show their own header, not the step bar. */
const OWN = [6, 7, 11, 143, 157, 158, 160, 161];
/** One tool per area, run end to end on a file of the right kind. */
const FLOW: { n: number; kind: 'paper' | 'photo' | 'tape'; area: string }[] = [
  { n: 37, kind: 'paper', area: 'documents' },
  { n: 16, kind: 'photo', area: 'repair' },
  { n: 44, kind: 'tape', area: 'audio' },
  { n: 71, kind: 'photo', area: 'photos' },
  { n: 79, kind: 'paper', area: 'tree' },
  { n: 107, kind: 'photo', area: 'stories' },
];
interface Card {
  no: number;
  name: string;
  level: string;
}

await scenario({ name: 'familyTools', port: 8220, email: OWNER }, async (t) => {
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
  const has = (text: string, sel = 'body'): Promise<boolean> =>
    page.eval<boolean>(`(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').includes(${JSON.stringify(text)})`);
  const clickSel = (sel: string): Promise<boolean> =>
    page.eval<boolean>(
      `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`,
    );
  const files = async (): Promise<{ id: string; kind: string; name: string }[]> =>
    (await page.eval<{ files: { id: string; kind: string; name: string }[] }>("fetch('/api/files?limit=200').then(r => r.json())")).files;
  const cards = async (): Promise<Card[]> => (await page.eval<{ features: Card[] }>("fetch('/api/features').then(r => r.json())")).features;
  const steps = "document.querySelector('nav[aria-label=Steps]')";

  // 1. Tools is in the family menu; the tool page is the step-by-step flow in the family's frame, with family words.
  const all = await files();
  const paper = all.find((f) => f.kind === 'paper');
  await t.open('/app/home', 1440, 900, "document.querySelector('h1')");
  check('the family menu has Tools', await page.eval<boolean>('!!document.querySelector(\'nav a[href="/app/tools"]\')'));
  await t.open(`/app/tools/37${paper ? `?file=${paper.id}` : ''}`, 1440, 900, steps);
  const bar = await t.text('nav[aria-label=Steps]');
  check('the step bar reads Choose, Settings, Run, Check, Done', /Choose[\s\S]*Settings[\s\S]*Run[\s\S]*Check[\s\S]*Done/.test(bar), bar);
  check('the step bar offers "Next:"', bar.includes('Next:'));
  check(
    'the tool sits in the family frame, not the Studio',
    !(await page.eval<boolean>("!!document.querySelector('nav[aria-label=Studio]')")),
  );
  check(
    'the file you came from is picked',
    (await page.eval<string>("document.querySelector('#run-file-37')?.value ?? ''")) === (paper?.id ?? ''),
  );
  check(
    'a link goes back to the file',
    await page.eval<boolean>(`!!document.querySelector('#main a[href="/app/files/${paper?.id ?? ''}"]')`),
  );
  const folded = await page.eval<boolean>(
    "!document.querySelector('#main details[open]') && !!document.querySelector('#main details summary')",
  );
  await clickSel('#main details summary');
  await wait(300);
  check(
    '"Who can use this" is folded away and names Owner and Member',
    folded &&
      (await page.eval<boolean>(
        "(() => { const w = document.querySelector('#main details')?.textContent ?? ''; return w.includes('Owner') && w.includes('Member') && !w.includes('Operator'); })()",
      )),
  );
  const main = await t.text('#main');
  check('no feature numbers or module names on the page', !/Module \d|No\. ?\d|Feature \d|#\d{1,3}\b/.test(main), main.slice(0, 200));
  await t.shot('01-tool-37-1440.png');

  // 2. Every tool Maeve may open, from Tools in the menu: two clicks, the step bar (or its own screen), no console errors.
  const visible = (await cards()).filter((c) => c.level !== 'Hidden');
  const mine = visible.map((c) => c.no);
  const names = new Map(visible.map((c) => [c.no, c.name]));
  const family = [90, 107, 121, 131, 143];
  check(
    'family-only tools stay visible to a family',
    family.every((n) => mine.includes(n)),
    family.filter((n) => !mine.includes(n)).join(','),
  );
  const quiet = page.seen.console.length;
  const broken: number[] = [];
  const toTools = async (): Promise<void> => {
    const from = await page.eval<string>('location.pathname');
    await clickSel('nav a[href="/app/tools"]');
    const ready =
      "location.pathname === '/app/tools' && document.querySelectorAll('#main ul[aria-label=Tools] li button[aria-label^=Open]').length > 50";
    await page.until(ready, 'the tools list', 15000).catch(async () => {
      check(
        `the menu's Tools opens the list from ${from}`,
        false,
        await page.eval<string>("(document.querySelector('#main')?.innerText ?? '').slice(0, 200)"),
      );
      await t.open('/app/tools', 1440, 900, ready);
    });
  };
  await t.open('/app/home', 1440, 900, "document.querySelector('h1')");
  await toTools();
  const listed = await page.eval<number>("document.querySelectorAll('#main ul[aria-label=Tools] li').length");
  check(`Tools lists every tool she may open (${mine.length})`, listed === mine.length, `${listed} listed`);
  for (const n of mine) {
    // click 2: the tool's card, by its name; click 1 was Tools in the menu
    const name = names.get(n) ?? '';
    const clicked = await page.eval<boolean>(
      `(() => { const b = document.querySelector(${JSON.stringify(`#main ul[aria-label=Tools] li button[aria-label="Open ${name}"]`)}); if (!b) return false; b.click(); return true; })()`,
    );
    try {
      if (!clicked) throw new Error('not listed');
      await page.until(
        OWN.includes(n)
          ? `location.pathname === '/app/tools/${n}' && document.querySelector('#main h1') && !document.querySelector('[role=status][aria-label=Loading]')`
          : steps,
        `tool ${n}`,
        8000,
      );
    } catch {
      broken.push(n);
    }
    await toTools();
  }
  check(
    'every tool opens in two clicks from Tools in the menu, with its step bar or its own screen',
    broken.length === 0,
    broken.join(','),
  );
  check(
    'no console errors while opening every tool',
    page.seen.console.length === quiet,
    page.seen.console.slice(quiet, quiet + 3).join(' | '),
  );

  // 3. Each kind of file: a Tools button listing its tools in plain groups with search, and "Found by tools".
  for (const kind of ['paper', 'photo', 'tape', 'film']) {
    const f = all.find((x) => x.kind === kind);
    if (!f) {
      console.log(`NOTE  this space has no ${kind} file`);
      continue;
    }
    await t.open(`/app/files/${f.id}`, 1440, 900, "document.querySelector('h1') && document.body.innerText.includes('Found by tools')");
    check(`${kind}: the file shows "Found by tools"`, await has('Found by tools'));
    const opened = await page.eval<boolean>(
      "(() => { const b = [...document.querySelectorAll('#main button')].find((x) => x.textContent.trim() === 'Tools'); if (!b) return false; b.click(); return true; })()",
    );
    check(`${kind}: the file has a Tools button`, opened);
    if (!opened) continue;
    await page.until("document.querySelector('dialog[open] a[data-tool]')", `the tools of the ${kind} file`);
    const groups = await page.eval<string[]>("[...document.querySelectorAll('dialog[open] section h3')].map((h) => h.textContent)");
    check(`${kind}: its tools come in plain groups (${groups.join(', ')})`, groups.length > 0);
    check(
      `${kind}: with a search box`,
      await page.eval<boolean>("!!document.querySelector('dialog[open] input[type=search], dialog[open] [role=searchbox]')"),
    );
    if (kind === 'photo') await t.shot('02-photo-tools.png');
    const first = await page.eval<string>("document.querySelector('dialog[open] a[data-tool]').dataset.tool");
    await clickSel('dialog[open] a[data-tool]');
    await page.until(OWN.includes(Number(first)) ? "document.querySelector('#main h1')" : steps, `tool ${first} from the file`);
    if (!OWN.includes(Number(first))) {
      await page.until(`document.querySelector('#run-file-${first} option[value="${f.id}"]')`, 'the file list').catch(() => undefined);
      check(
        `${kind}: a tool chosen from the file opens with the file picked`,
        (await page.eval<string>(`document.querySelector('#run-file-${first}')?.value ?? ''`)) === f.id,
      );
    }
  }

  // 4. One tool per area, end to end. Maeve's own typed result may count at once; one about a person waits for Sam, the other Owner.
  const done: { n: number; file: string; text: string }[] = [];
  const waiting: number[] = [];
  for (const fl of FLOW) {
    const file = all.find((x) => x.kind === fl.kind);
    if (!file) {
      console.log(`NOTE  ${fl.area} tool ${fl.n}: no ${fl.kind} file, skipped`);
      continue;
    }
    // choose the file in step 1 (no ?file in the address)
    await t.open(`/app/tools/${fl.n}`, 1440, 900, steps);
    await page.until(`document.querySelector('#run-file-${fl.n} option[value="${file.id}"]')`, `the files of ${fl.n}`);
    await page.choose('File', file.name);
    await clickSel('#tool-step-2 button');
    await page.until(
      `!!document.querySelector('#typed-${fl.n}') || document.body.innerText.includes('Sent for approval')`,
      `the run of ${fl.n}`,
    );
    const typeable = await page.eval<boolean>(`!!document.querySelector('#typed-${fl.n}')`);
    check(
      `${fl.area} tool ${fl.n}: Not connected, with "Type the result yourself"`,
      typeable && (await has('not connected', '#tool-step-2')),
    );
    if (!typeable) continue;
    const text = `Typed for ${fl.area} ${Date.now()}`;
    await page.fill('Type the result yourself', text);
    await page.click('Keep it to check');
    await page.until(
      "/Accepted|Waiting for a check/.test(document.querySelector('#tool-step-3')?.innerText ?? '')",
      `the kept result of ${fl.n}`,
    );
    // she may accept it herself when the server lets her
    await page.eval("[...document.querySelectorAll('#tool-step-3 button')].find((b) => b.textContent.trim() === 'Accept')?.click()");
    await wait(800);
    const state = await page.eval<string>(
      "/Accepted/.test(document.querySelector('#tool-step-3 li')?.innerText ?? '') ? 'accepted' : 'waiting'",
    );
    if (state === 'waiting') waiting.push(fl.n);
    done.push({ n: fl.n, file: file.id, text });
    check(`${fl.area} tool ${fl.n}: the typed result is kept (${state})`, true);
    if (fl.n === 37) await t.shot('03-tool-flow-done.png');
  }
  if (waiting.length) {
    await signIn(SECOND);
    for (const n of waiting) {
      const d = done.find((x) => x.n === n);
      await t.open(`/app/tools/${n}?file=${d?.file ?? ''}`, 1440, 900, steps);
      await page.until("document.querySelector('#tool-step-3 li')", `the result of ${n}`).catch(() => undefined);
      await page.eval("[...document.querySelectorAll('#tool-step-3 button')].find((b) => b.textContent.trim() === 'Accept')?.click()");
      await wait(800);
    }
    await signIn(OWNER);
  }
  for (const d of done) {
    await t.open(`/app/files/${d.file}`, 1440, 900, "document.body.innerText.includes('Found by tools')");
    await page.until(`document.body.innerText.includes(${JSON.stringify(d.text)})`, `result ${d.n} on its file`).catch(() => undefined);
    check(`tool ${d.n}: the checked result shows on the file`, (await has(d.text)) && (await has('Checked')));
    check(
      `tool ${d.n}: the file links back to the tool`,
      await page.eval<boolean>(`!!document.querySelector('#main a[href="/app/tools/${d.n}?file=${d.file}"]')`),
    );
  }
  await t.shot('04-file-found-by-tools.png');

  // 5. Sizes: a tool page and a file page fit at 1440, 1024 and 390.
  for (const w of [1440, 1024, 390]) {
    await t.open(`/app/tools/37${paper ? `?file=${paper.id}` : ''}`, w, 900, steps);
    check(`a tool page fits at ${w}`, await t.fits());
    await t.shot(`05-tool-${w}.png`);
    if (paper) {
      await t.open(`/app/files/${paper.id}`, w, 900, "document.body.innerText.includes('Found by tools')");
      check(`a file page with Tools fits at ${w}`, await t.fits());
    }
    await t.open('/app/tools', w, 900, "document.querySelector('#main ul[aria-label=Tools] li')");
    check(`All tools fits at ${w}`, await t.fits());
  }

  // 6. An own screen keeps its UI and gains a way back and a next step.
  const own = OWN.find((n) => mine.includes(n));
  if (own) {
    await t.open(`/app/tools/${own}`, 1440, 900, "document.querySelector('#main h1')");
    check(
      `own screen ${own}: a header, a link back to Tools and a next step`,
      (await page.eval<boolean>('!!document.querySelector(\'#main nav[aria-label=Back] a[href="/app/tools"]\')')) &&
        (await has('Next:', '#main')),
    );
    await t.shot('06-own-screen.png');
  }

  // 7. Nora (Viewer): only her tools are listed; the others can be asked for instead of a dead end.
  await signIn(VIEWER);
  const hers = await cards();
  const shown = new Set(hers.filter((c) => c.level !== 'Hidden').map((c) => c.no));
  const hiddenNos = hers.filter((c) => c.level === 'Hidden').map((c) => c.no);
  check('Nora has tools hidden by her role', hiddenNos.length > 0);
  await t.open('/app/home', 1440, 900, "document.querySelector('h1')");
  check("Nora's menu has Tools", await page.eval<boolean>('!!document.querySelector(\'nav a[href="/app/tools"]\')'));
  const photo = (await files()).find((x) => x.kind === 'photo');
  if (photo) {
    await t.open(`/app/files/${photo.id}`, 1440, 900, "document.body.innerText.includes('Found by tools')");
    await page.eval("[...document.querySelectorAll('#main button')].find((x) => x.textContent.trim() === 'Tools')?.click()");
    await page.until("document.querySelector('dialog[open] section, dialog[open] details')", 'her tools for the photo');
    const listedNos = await page.eval<number[]>(
      "[...document.querySelectorAll('dialog[open] a[data-tool]')].map((a) => Number(a.dataset.tool))",
    );
    check(
      'Nora: no tool her role hides is listed',
      listedNos.every((n) => shown.has(n)),
      listedNos.filter((n) => !shown.has(n)).join(','),
    );
    await clickSel('dialog[open] details summary');
    await wait(300);
    const ask = await page.eval<string[]>("[...document.querySelectorAll('dialog[open] details a')].map((a) => a.getAttribute('href'))");
    check(
      'Nora: the hidden ones can be asked for',
      ask.length > 0 && ask.every((h) => /^\/app\/request-access\/\d+$/.test(h)),
      ask.slice(0, 2).join(','),
    );
    await t.shot('07-viewer-photo-tools.png');
    if (ask[0]) {
      await clickSel('dialog[open] details a');
      await page.until("location.pathname.startsWith('/app/request-access/') && document.querySelector('h1')", 'the request page');
      check('Nora: asking opens the request page, not a dead end', !(await has('Page not found')));
    }
  }
  const closed = hiddenNos[0];
  if (closed !== undefined) {
    const mark = page.seen.console.length;
    await t.open(`/app/tools/${closed}`, 1440, 900, "document.querySelector('#main h1')");
    check(
      'Nora: a hidden tool opened by its address offers a request, not a dead end',
      (await has('Send my request')) || (await has('cannot be asked for here')),
    );
    // that tool answers 403 on purpose
    page.seen.console.splice(mark, Infinity, ...page.seen.console.slice(mark).filter((m) => !/status of 403/.test(m)));
  }

  const noise = t.noise('favicon', '/api/features/', 'can_request', '/decision');
  check('no console errors or unexpected refusals', noise.length === 0, noise.slice(0, 4).join(' | '));
});
