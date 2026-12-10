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
async function viewsFlow(b: Browser, role: StudioRole, report: Report, board: string, id: string, label: string): Promise<void> {
  const at = await b.eval<string>('location.pathname');
  await b.eval(`localStorage.removeItem('actigen.view.${id}')`);
  await b.goto(`${await b.eval<string>('location.origin')}${at}`);
  await b.until('document.querySelector(\'[role=group][aria-label="Show as"]\')', 'the view buttons');
  const names = await b.eval<string[]>(
    '[...document.querySelectorAll(\'[role=group][aria-label="Show as"] button\')].map((x) => x.innerText.trim())',
  );
  report('has the three views', names.join(',') === 'Grid,Thumbnails,Table', names.join(','));
  report('shows the Table first', (await b.eval<string>(pressed)) === 'Table');
  const rows = await b.eval<number>("document.querySelectorAll('tbody tr').length");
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
    }
  }
  await b.click('Table');
  await b.until("document.querySelector('tbody tr')", 'the table again');
  report('remembers the choice per screen', (await b.eval<string | null>(`localStorage.getItem('actigen.view.${id}')`)) === 'table');
}

/** The reading-engines flow on a project: switch it on, pick an engine, try it, compare, and choose. */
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
