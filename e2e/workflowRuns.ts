// A saved workflow really moves a file, in a real browser: the Admin builds Upload → Reading → Review → Notify, sets it on a project with
// Start by itself, adds a picture, sees the run wait in Review (Reading says Not connected: no engine), approves the page, and sees the run
// done with a notice in the bell. A second sample person types the page first, because a page is approved by someone other than who typed it.
// It starts its own copy of the app on port 8203 with a fresh sample database. Pictures go to evidence/screens/workflow-runs.
// Run:  node --env-file=.local/env e2e/workflowRuns.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { encode } from './png.ts';
import { root, scenario, type Run } from './harness.ts';

process.env.ACTIGEN_API_PER_MINUTE ??= '60000';
const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'workflow-runs');
mkdirSync(SHOTS, { recursive: true });
const ADMIN = 'helen.ashford@harbourlane.example.test';
const TYPIST = 'marcus.bell@harbourlane.example.test';

/** Clicks the first visible, enabled button or link whose text starts with this, inside `within`. */
const press = async (t: Run, text: string, within = 'body'): Promise<void> => {
  const ok = await t.page.eval<boolean>(
    `(() => { const el = [...document.querySelectorAll(${JSON.stringify(`${within} button, ${within} a`)})].find((x) => x.offsetParent !== null && !x.disabled && x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`,
  );
  if (!ok) throw new Error(`No button or link "${text}" in ${within}`);
};
const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
/** Calls the server from the signed-in page, with its CSRF token, and gives back the status and the JSON. */
const api = <T>(shape: z.ZodType<T>, t: Run, method: string, path: string, body: unknown): Promise<{ s: number; j: T }> =>
  t.page
    .eval<{ s: number; j: unknown }>(
      `(async () => { const me = await (await fetch('/api/session')).json(); const r = await fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, credentials: 'same-origin', headers: { 'x-csrf-token': me.csrf, 'content-type': 'application/json' }, body: ${body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))} }); return { s: r.status, j: await r.json().catch(() => null) }; })()`,
    )
    .then((r) => ({ s: r.s, j: shape.parse(r.j) }));
const runsPanel = (t: Run): Promise<string> =>
  t.page.eval<string>(
    "[...document.querySelectorAll('h2')].find((e) => e.textContent.trim() === 'Workflow runs')?.closest('section')?.innerText ?? ''",
  );

await scenario({ name: 'workflowRuns', port: 8203, email: ADMIN }, async (t) => {
  const { page, check } = t;

  // 1. the workflow, built in the builder
  await t.open('/studio/workflows', 1440, 900, "document.querySelector('#studio-main h1')");
  await press(t, 'New workflow', '#studio-main');
  await page.until("document.querySelector('#wf-name')", 'the builder');
  await type(t, '#wf-name', 'Read, check, tell');
  for (const k of ['Reading', 'Review', 'Notify']) await press(t, k, '[aria-label="Add a step"]');
  await press(t, 'Save workflow', '#studio-main');
  await page.until("[...document.querySelectorAll('#studio-main [role=status]')].some((e) => e.innerText.includes('Saved'))", 'the save');
  const wfs = await api(
    z.object({ workflows: z.array(z.object({ id: z.string(), name: z.string(), steps: z.array(z.object({ kind: z.string() })) })) }),
    t,
    'GET',
    '/api/studio/workflows',
    undefined,
  );
  const wf = wfs.j.workflows.find((w) => w.name === 'Read, check, tell');
  check(
    'the workflow is saved as Upload → Reading → Review → Notify',
    wf?.steps.map((s) => s.kind).join(',') === 'upload,read,review,notify',
  );

  // 2. a project with that workflow and Start by itself
  const made = await api(z.object({ project: z.object({ id: z.string() }) }), t, 'POST', '/api/projects', {
    name: 'Run test letters',
    settings: {
      languages: ['en'],
      target_language: 'en',
      doc_types: [],
      tags: [],
      rules: [],
      auto_start: true,
      workflow_id: wf?.id ?? null,
    },
  });
  const project = made.j.project.id;
  check('the project is made with Start by itself and the workflow', made.s === 200 && project.length > 0);

  // 3. a sample picture arrives
  const px = new Uint8Array(160 * 100 * 4).map((_v, i) => (i % 4 === 3 ? 255 : (i >> 6) % 2 === 0 ? 235 : 60));
  const picture = [...encode({ w: 160, h: 100, px })];
  const up = await page.eval<{ s: number; id: string }>(
    `(async () => { const me = await (await fetch('/api/session')).json(); const px = ${JSON.stringify(picture)}; const r = await fetch('/api/features/1/upload', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': me.csrf, 'x-file-name': 'letter-to-mary.png', 'x-collection': ${JSON.stringify(project)}, 'x-living': 'no', 'content-type': 'application/octet-stream' }, body: new Uint8Array(px) }); const j = await r.json(); return { s: r.status, id: j.file?.id ?? '' }; })()`,
  );
  check('the picture is added to the project', up.s === 200 && up.id.length > 0);

  // 4. the run waits in Review: Reading says Not connected
  await t.open(`/studio/projects/${project}`, 1440, 900, "document.querySelector('#studio-main h1')");
  await page.until(
    "[...document.querySelectorAll('#studio-main li')].some((e) => e.innerText.includes('Waiting for a person'))",
    'the run waiting for a person',
    20000,
  );
  let text = await runsPanel(t);
  check(
    'the run started by itself and waits for a person',
    /Started by itself/.test(text) && /Waiting for a person/.test(text),
    text.slice(0, 300),
  );
  check('Reading says Not connected, with the plain reason', /Reading: Not connected/.test(text) && /no engine is switched on/.test(text));
  check('Review links to the Review queue', /Open the Review queue/.test(text));
  check('an Admin sees Stop and Run this workflow now', /Stop/.test(text) && /Run this workflow now/.test(text));
  await page.shot(join(SHOTS, 'run-waiting-1440.png'));

  // 5. a second person types the page (over the API, signed in as them), then the Admin approves it in the Review queue
  const password = process.env.SEED_PASSWORD ?? '';
  const login = await fetch(`${t.base}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: TYPIST, password }),
  });
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const session = (await (await fetch(`${t.base}/api/session`, { headers: { cookie } })).json()) as { csrf?: string };
  const typed = await fetch(`${t.base}/api/files/${up.id}/pages/1`, {
    method: 'PUT',
    headers: { cookie, 'x-csrf-token': session.csrf ?? '', 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'Dear Mary, the harbour is quiet tonight.' }),
  });
  check('the second person typed the page', login.status === 200 && typed.status === 200, `${login.status} ${typed.status}`);
  await press(t, 'Open the Review queue', '#studio-main');
  await page.until("location.pathname === '/studio/review'", 'the Review queue', 12000);
  await page.until("document.querySelector('#studio-main')?.innerText.includes('letter-to-mary.png')", 'the page in the queue', 12000);
  // the Approve button in the row (or card) of this page
  const approved = await page.eval<boolean>(
    "(() => { const b = [...document.querySelectorAll('#studio-main button')].find((x) => x.offsetParent !== null && x.textContent.trim() === 'Approve' && x.closest('tr, li, article')?.innerText.includes('letter-to-mary.png')); if (!b) return false; b.click(); return true; })()",
  );
  check('Approve is pressed on the page in the queue', approved);
  await page.until("!document.querySelector('#studio-main')?.innerText.includes('letter-to-mary.png')", 'the page leaving the queue', 8000);
  check('the page is approved and leaves the queue', true);

  // 6. the run carries on to Notify and is done; the lead gets a notice
  await t.open(`/studio/projects/${project}`, 1440, 900, "document.querySelector('#studio-main h1')");
  await page.until(
    "[...document.querySelectorAll('#studio-main li')].some((e) => /Tell someone: Done/.test(e.innerText))",
    'the run done',
    20000,
  );
  text = await runsPanel(t);
  check(
    'the run is done: Review done, then Tell someone done',
    /Review: Done/.test(text) && /Tell someone: Done/.test(text) && /Told Helen/.test(text),
  );
  check('a done run has no Stop button', !/\bStop\b/.test(text));
  await page.shot(join(SHOTS, 'run-done-1440.png'));
  const notes = await api(z.object({ items: z.array(z.object({ title: z.string() })) }), t, 'GET', '/api/notices', undefined);
  check(
    'the notice is in the bell',
    notes.j.items.some((n) => n.title === 'Workflow "Read, check, tell" reached Tell someone for letter-to-mary.png'),
  );
  await t.open('/app/notifications', 1440, 900, "document.querySelector('h1')");
  check('the Notifications page shows it', /reached Tell someone for letter-to-mary\.png/.test(await t.text('body')));
  await page.shot(join(SHOTS, 'notice-1440.png'));
  const bad = await t.a11y();
  check('the run panel names every control', bad.length === 0, bad.join('; '));
});
