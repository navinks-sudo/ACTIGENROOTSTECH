// The Studio pages the browser run opens: one row per board. `roles` are who walks to it; `deniedFor` are roles for which the page must say no plainly.
import { ROLE_VIEWS } from '../web/src/features/studio/feature/roleViews.ts';
import { S12 } from '../web/src/features/studio/feature/samples12.ts';
import { join, resolve } from 'node:path';
import type { Browser } from './cdp.ts';

export type StudioRole = 'Admin' | 'Operator' | 'Checker' | 'Viewer';
export interface StudioCase {
  board: string;
  path: string;
  roles: StudioRole[];
  deniedFor?: StudioRole[];
  /** A feature page: the run adds the roles the server hides this feature from to `deniedFor`. */
  feature?: number;
  /** Extra things to check on this page. */
  check?: (b: Browser, role: StudioRole, report: (name: string, ok: boolean, detail?: string) => void) => Promise<void>;
}
const ALL: StudioRole[] = ['Admin', 'Operator', 'Checker', 'Viewer'];

const pad = (n: number): string => String(n).padStart(3, '0');
const AS: Record<string, StudioRole> = { member: 'Operator', checker: 'Checker', viewer: 'Viewer' };

const SHOTS = resolve(import.meta.dirname, '..', '..', '..', 'evidence', 'screens', 'studio');
type Report = (name: string, ok: boolean, detail?: string) => void;
const pressed =
  "[...document.querySelectorAll('[role=group][aria-label=\"Show as\"] button')].find((x) => x.getAttribute('aria-pressed') === 'true')?.innerText.trim() ?? ''";

/** The three views of a list: Table first (the home-v2 design), Grid and Thumbnails show the same items, the choice goes in the address and is remembered. */
async function viewsFlow(
  b: Browser,
  role: StudioRole,
  report: Report,
  board: string,
  id: string,
  label: string,
  first: 'Table' | 'Thumbnails' = 'Table',
): Promise<void> {
  const at = await b.eval<string>('location.pathname');
  await b.eval(`localStorage.removeItem('actigen.view.${id}')`);
  await b.goto(`${await b.eval<string>('location.origin')}${at}`);
  await b.until('document.querySelector(\'[role=group][aria-label="Show as"]\')', 'the view buttons');
  const names = await b.eval<string[]>(
    '[...document.querySelectorAll(\'[role=group][aria-label="Show as"] button\')].map((x) => x.innerText.trim())',
  );
  report('has the three views', names.join(',') === 'Grid,Thumbnails,Table', names.join(','));
  report(`shows ${first} first`, (await b.eval<string>(pressed)) === first);
  if (first !== 'Table') await b.click('Table');
  await b.until("document.querySelector('tbody tr') || document.querySelector('[role=status]')", 'the table or its empty message');
  const rows = await b.eval<number>("document.querySelectorAll('tbody tr').length");
  if (rows === 0) {
    report('says plainly that there is nothing to list', /no |nothing/i.test(await b.eval<string>('document.body.innerText')));
    return;
  }
  for (const [view, key] of [
    ['Grid', 'grid'],
    ['Thumbnails', 'thumbs'],
  ] as const) {
    await b.click(view);
    await b.until(`document.querySelectorAll('ul[aria-label="${label}"] li').length === ${rows}`, `${view} to show every item`);
    report(`${view} shows the same ${rows} items`, (await b.eval<string>('location.search')).includes(`view=${key}`));
    if (role === 'Admin') {
      await b.eval('window.scrollTo(0, 0)');
      await new Promise((r) => setTimeout(r, 1500)); // let the counts, bars and arriving cards settle
      await b.shot(join(SHOTS, `${board}-${key}-1440.png`));
      // the same view on a phone
      await b.viewport(390, 844);
      await new Promise((r) => setTimeout(r, 900));
      await b.shot(join(SHOTS, `${board}-${key}-390.png`));
      await b.viewport(1440, 900);
    }
  }
  await b.click('Table');
  await b.until("document.querySelector('tbody tr')", 'the table again');
  report('remembers the choice per screen', (await b.eval<string | null>(`localStorage.getItem('actigen.view.${id}')`)) === 'table');
}

/** The reading-engines flow on a project: switch it on, pick an engine, try it, compare, and choose. */
/** The engine settings sit inside the page (not behind a tab): a Viewer never sees them, an Admin gets the switch. */
async function enginesInline(b: Browser, role: StudioRole, report: Report, mayBeMany = false): Promise<void> {
  const text = await b.eval<string>('document.body.innerText');
  const sw = await b.eval<boolean>("!!document.querySelector('input[role=switch]')");
  report('Viewer never sees the engine settings', role !== 'Viewer' || (!sw && !/Compare engines/.test(text)));
  // a batch whose files sit in several projects points to the project settings instead
  if (role === 'Admin')
    report(
      'Admin sees the Compare engines switch',
      (sw && /Compare engines/.test(text)) || (mayBeMany && /more than one project/.test(text)),
    );
}

async function enginesFlow(b: Browser, role: StudioRole, report: Report): Promise<void> {
  const tab = await b.eval<boolean>("[...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Configuration')");
  report('Viewer never sees the engine settings', role !== 'Viewer' || !tab);
  if (role !== 'Admin') return;
  await b.click('Configuration');
  await b.until("document.querySelector('input[role=switch]')", 'the Compare engines switch');
  await b.eval("document.querySelector('input[role=switch]').click()");
  await b.until("document.querySelector('fieldset input[type=checkbox]')", 'the extra engines');
  for (const i of [0, 1]) {
    await b.eval(`document.querySelectorAll('fieldset input[type=checkbox]')[${i}].click()`);
    await b.until(`document.querySelectorAll('fieldset input[type=checkbox]')[${i}].checked`, 'the engine to be picked');
  }
  await b.until("document.body.innerText.includes('Extra credits')", 'the extra credits and time');
  const text = await b.eval<string>('document.body.innerText');
  report(
    'shows the extra credits, extra time and where it runs',
    /Extra credits/.test(text) && /Extra time/.test(text) && /(Stays in your country|Sent to an outside provider)/.test(text),
  );
  report('says the readings are samples', /SAMPLE/.test(text));
  await b.until(
    "[...document.querySelectorAll('button')].some((x) => x.textContent.trim().startsWith('Try on') && !x.disabled)",
    'the trial button to be ready',
  );
  await b.click('Try on 20 pages first');
  await b.until("document.body.innerText.includes('Sample only')", 'the trial answer');
  await b.click('See the comparison');
  await b.until("document.querySelector('table')", 'the comparison table');
  await b.click('Use this one');
  await b.until("document.body.innerText.includes('Chosen:')", 'a recorded choice');
  report('a choice is recorded with the engine and who chose it', /Chosen: .*by /.test(await b.eval<string>('document.body.innerText')));
  // go back to the settings so the picture shows them
  await b.eval('history.back()');
  await b.until("document.querySelector('[role=tab]')", 'the project page');
  await b.click('Configuration');
  await b.until("document.querySelector('input[role=switch]')", 'the settings again');
}

export const STUDIO_CASES: StudioCase[] = [
  {
    board: 'S5-01',
    path: '/studio/projects',
    roles: ALL,
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-01', 'studio-projects', 'Projects in this workspace'),
  },
  {
    board: 'S5-02',
    path: '/studio/projects/{project}',
    roles: ALL,
    check: async (b, role, report) => {
      await viewsFlow(
        b,
        role,
        report,
        'S5-02',
        'studio-project-files',
        `Files in ${await b.eval<string>("document.querySelector('h1').innerText")}`,
      );
      await enginesFlow(b, role, report);
    },
  },
  {
    board: 'S5-02-compare',
    path: '/studio/projects/{project}/compare',
    roles: ALL,
    deniedFor: ['Viewer'],
    check: async (b, role, report) => {
      if (role === 'Viewer') return;
      report('shows how much the engines agree', /fields agreed/.test(await b.eval<string>('document.body.innerText')));
      report('marks every reading as a sample', /SAMPLE/.test(await b.eval<string>('document.body.innerText')));
    },
  },
  { board: 'S5-08', path: '/studio/files/{file}/read', roles: ALL },
  {
    board: 'S5-10',
    path: '/studio/review',
    roles: ['Admin', 'Operator', 'Checker'],
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-10', 'studio-review', 'Things waiting for a person'),
  },
  { board: 'S5-11', path: '/studio/workflows', roles: ['Admin'] },
  {
    board: 'S5-02-members',
    path: '/studio/projects/{project}/members',
    roles: ALL,
    check: async (b, role, report) =>
      viewsFlow(
        b,
        role,
        report,
        'S5-02-members',
        'studio-project-members',
        `People who work with ${await b.eval<string>("document.querySelector('h1').innerText")}`,
      ),
  },
  {
    board: 'S5-09',
    path: '/studio/projects/{project}/exports',
    roles: ['Admin', 'Operator'],
    feature: 151,
    check: async (b, role, report) => {
      await b.click('New export');
      await b.until("document.querySelector('dialog[open]')", 'the export window');
      await b.until("/\\d+ typed pages/.test(document.querySelector('dialog[open]').innerText)", 'the count of what would be exported');
      const text = await b.eval<string>("document.querySelector('dialog[open]').innerText");
      report('the window says what works and what is not connected', /Everything in one zip/.test(text) && /Not connected/.test(text));
      report('the window counts what would be exported', /files, \d+ typed pages/.test(text));
      if (role !== 'Admin') {
        await b.eval("document.querySelector('dialog[open] button[aria-label=Close]').click()");
        await b.until("!document.querySelector('dialog[open]')", 'the window to close');
      }
    },
  },
  {
    board: 'S5-03',
    path: '/studio/batches/{batch}',
    roles: ['Admin', 'Operator', 'Checker', 'Viewer'],
    feature: 156,
    check: async (b, role, report) => {
      await viewsFlow(b, role, report, 'S5-03', 'studio-batch-steps', 'Files in the batch of Handwriting reader', 'Table');
      await enginesInline(b, role, report, true);
      report('says plainly that worker lanes need a reading engine', /Worker lanes: not connected/.test(await b.text()));
    },
  },
  {
    board: 'S5-33',
    path: '/studio/files/{file}/checks',
    roles: ALL,
    check: async (b, role, report) => {
      await b.until("document.body.innerText.includes('Checked twice')", 'the rule list');
      report(
        'lists the reading checks with their state',
        /Unsure words/.test(await b.text()) && /(Working|Preview|Not connected)/.test(await b.text()),
      );
      await enginesInline(b, role, report);
    },
  },
  {
    board: 'S5-07',
    path: '/studio/batches/{batch}/files',
    roles: ['Admin', 'Operator', 'Checker', 'Viewer'],
    feature: 156,
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-07', 'studio-batch-files', 'Files in Handwriting reader', 'Thumbnails'),
  },
  {
    board: 'S5-13',
    path: '/studio/people',
    roles: ALL,
    feature: 76,
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-13', 'studio-people', 'People in this workspace'),
  },
  {
    board: 'S5-14',
    path: '/studio/reports',
    roles: ALL,
    feature: 156,
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-14', 'studio-reports-people', 'People and what they did'),
  },
  { board: 'S5-27', path: '/studio/connections', roles: ['Admin', 'Operator'], deniedFor: ['Operator'] },
  {
    board: 'S5-32',
    path: '/studio/intake',
    roles: ALL,
    feature: 156,
    check: (b, role, report) => viewsFlow(b, role, report, 'S5-32', 'studio-intake', 'Ways files come in'),
  },
  // every "-studio" page (S12), then each role view (S13) walked by the Admin and by the role it shows
  ...Object.keys(S12).map((n): StudioCase => ({
    board: `S12-${pad(Number(n))}`,
    path: `/studio/tools/${n}`,
    roles: ALL,
    feature: Number(n),
  })),
  ...Object.entries(ROLE_VIEWS).map(([n, role]): StudioCase => ({
    board: `S13-${pad(Number(n))}`,
    path: `/studio/tools/${n}/as/${role}`,
    roles: ['Admin', AS[role] ?? 'Viewer'],
    feature: Number(n),
  })),
];
