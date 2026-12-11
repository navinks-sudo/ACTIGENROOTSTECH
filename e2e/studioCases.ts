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
  const SHORT = "[...document.querySelectorAll('[role=status]')].map((x) => x.textContent).find((x) => /^[01] items?, shown as/.test(x))";
  await b.until(`document.querySelector('[role=group][aria-label="Show as"]') || ${SHORT}`, 'the view buttons or a short list');
  // A list of none or one has nothing to switch between, so it shows no view buttons (the list component's rule).
  const short = await b.eval<string | null>(`(${SHORT}) ?? null`);
  if (short && !(await b.eval<boolean>('!!document.querySelector(\'[role=group][aria-label="Show as"]\')'))) {
    report(`a short list (${short}) shows no view buttons`, true);
    if (short.startsWith('0'))
      report('says plainly that there is nothing to list', /no |nothing/i.test(await b.eval<string>('document.body.innerText')));
    return;
  }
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
  const tab = await b.eval<boolean>("[...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Reading engines')");
  report('Viewer never sees the engine settings', role !== 'Viewer' || !tab);
  if (role !== 'Admin') return;
  await b.click('Reading engines');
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
  await b.click('Reading engines');
  await b.until("document.querySelector('input[role=switch]')", 'the settings again');
}

/** The page editor: the three views are one screen, nothing is faked while no engine is connected, and a re-run is recorded as a request. */
async function editorFlow(b: Browser, role: StudioRole, report: Report, view: number): Promise<void> {
  const text = await b.text();
  if (/not open to you/.test(text)) return;
  const names = await b.eval<string[]>("[...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim())");
  report('has Slider, Side by side and History', names.join(',') === 'Slider,Side by side,History', names.join(','));
  // Only the picture stage is dark now; the page, top bar and rail stay light.
  report(
    view === 0 ? 'the picture sits on a dark stage, the page itself stays light' : 'the page itself stays light',
    await b.eval<boolean>(
      `document.querySelector('main').closest('.dark') === null && (${view} !== 0 || document.querySelector('main .dark') !== null)`,
    ),
  );
  report('says the enhanced copy is not connected', /not connected/i.test(text) || /Sample/.test(text));
  if (view === 0) {
    const zoom = await b.eval<boolean>("[...document.querySelectorAll('[role=group][aria-label=Zoom] button')].length === 3");
    report('has Fit, 100% and 200%', zoom);
    report(
      'Accept and Reject are off while there is nothing to accept',
      await b.eval<boolean>(
        "[...document.querySelectorAll('button')].filter((x) => ['Accept', 'Reject'].includes(x.textContent.trim())).every((x) => x.disabled)",
      ),
    );
  }
  if (view === 2 && role === 'Admin') {
    const before = await b.eval<number>("document.querySelectorAll('ol li').length");
    await b.click('Re-run with new settings');
    await b.until("document.querySelector('[role=status]')?.textContent.includes('request') ?? false", 'the request to be saved');
    await b.until(`document.querySelectorAll('ol li').length > ${before}`, 'the request to appear in the versions');
    report('a re-run is saved as a request and listed in the versions', true);
  }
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
      report(
        'the window offers the zip, the tags spreadsheet and the searchable PDF',
        /This project in one zip/.test(text) && /Tags as a spreadsheet/.test(text) && /Searchable PDF/.test(text),
      );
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
  ...(['S5-04', 'S5-05', 'S5-06'] as const).map((board, i): StudioCase => ({
    board,
    path: `/studio/files/{file}/edit${['', '/side-by-side', '/history'][i] ?? ''}`,
    roles: ALL,
    feature: 14,
    check: (b, role, report) => editorFlow(b, role, report, i),
  })),
  {
    board: 'S5-34',
    path: '/studio/claims',
    roles: ALL,
    feature: 156,
    check: async (b, role, report) => {
      await viewsFlow(b, role, report, 'S5-34', 'studio-claims', 'Claims by feature');
      report(
        'says no claim exists without an engine, or labels the samples',
        /(Claims: not connected|All numbers are samples)/.test(await b.text()),
      );
    },
  },
  {
    board: 'S5-35',
    path: '/studio/rules',
    roles: ['Admin', 'Operator'],
    deniedFor: ['Operator'],
    check: async (b, role, report) => {
      if (role !== 'Admin') return;
      const sw = await b.eval<number>("document.querySelectorAll('button[role=switch]').length");
      report('has the switches', sw >= 10, String(sw));
      report(
        'locked rows cannot be moved',
        await b.eval<boolean>("[...document.querySelectorAll('button[role=switch]')].some((x) => x.disabled)"),
      );
      await b.eval("[...document.querySelectorAll('button[role=switch]:not(:disabled)')][0].click()");
      await b.until(
        "[...document.querySelectorAll('button')].some((x) => x.textContent.startsWith('Save rules (1)') && !x.disabled)",
        'the Save rules button to count one change',
      );
      await b.eval("[...document.querySelectorAll('button')].find((x) => x.textContent.startsWith('Save rules (1)')).click()");
      await b.until(
        "[...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Save rules' && x.disabled)",
        'the rule to be saved',
      );
      report('a changed switch is saved', true);
    },
  },
  {
    board: 'S5-30',
    path: '/studio/files/{file}/restoration',
    roles: ALL,
    feature: 14,
    check: async (b, role, report) => {
      const text = await b.text();
      if (/not open to you/.test(text)) return;
      // a Viewer gets the simple view: which copy is shown, and no scores or steps at all
      report(
        'says plainly what is sample or not connected',
        role === 'Viewer'
          ? /(The original is shown\. No cleaned copy has been kept|A cleaned copy is shown)/.test(text) &&
              !/Scores|Auto-tune log/.test(text)
          : /(Scores: not connected|Auto-tune: not connected)/.test(text),
      );
      report(
        'lists the restoration tools with their state',
        /Stain and yellowing removal/.test(text) && /(Ready|Preview|Later)/.test(text),
      );
      if (role === 'Admin') {
        const on = await b.eval<boolean>(
          "[...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Run' && !x.disabled)",
        );
        report('a tool that is built has a Run button', on);
      }
    },
  },
  {
    board: 'S5-31',
    path: '/studio/files/{tape}/measurements',
    roles: ALL,
    feature: 21,
    check: async (b, _role, report) => {
      const text = await b.text();
      if (/not open to you/.test(text)) return;
      report(
        'shows the four repair tools',
        /Speed & pitch fix/.test(text) && /Damage map/.test(text) && /Crackle & dropout repair/.test(text) && /Sharper film/.test(text),
      );
    },
  },
  {
    board: 'S5-12',
    path: '/studio/audio/{tape}',
    roles: ALL,
    feature: 18,
    check: async (b, role, report) => {
      // the recording's words load after the page: wait for the start card or the transcript before reading what it says
      await b
        .until(
          "/not open to you/.test(document.body.innerText) || !!document.querySelector('section[aria-label=Transcript]') || /Nobody has written|Transcribe this recording/.test(document.body.innerText)",
          'the words of the recording',
        )
        .catch(() => undefined);
      const text = await b.text();
      if (/not open to you/.test(text)) return;
      report('has a real audio player', await b.eval<boolean>("!!document.querySelector('audio[src]')"));
      report(
        'draws the waveform from the file',
        await b
          .until(
            '!!document.querySelector(\'[role=slider][aria-label="Where you are in the recording"][data-drawn]\')',
            'the waveform to be drawn',
          )
          .then(
            () => true,
            () => false,
          ),
      );
      report(
        'says plainly what is sample or not connected',
        /(Speech to words[^.]*not connected|Writing the words down by itself: not connected)/.test(text),
        text.slice(0, 300),
      );
      report(
        'has no enhanced copy to accept',
        await b.eval<boolean>(
          "[...document.querySelectorAll('button')].filter((x) => ['Accept', 'Reject'].includes(x.textContent.trim())).every((x) => x.disabled)",
        ),
      );
      if (role === 'Admin') {
        // No words exist yet: start the job (the server measures and cuts the sound), then type a line as a person would.
        await b.eval("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Start').click()");
        await b.until('!!document.querySelector(\'form[aria-label="Add the words said"] textarea\')', 'the form to type the words', 30000);
        await b.eval(
          "(() => { const t = document.querySelector('form[aria-label=\"Add the words said\"] textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, 'Recorded in the kitchen, summer 1971.'); t.dispatchEvent(new Event('input', { bubbles: true })); })()",
        );
        await b.eval("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Save and go on').click()");
        await b.until(
          "[...document.querySelectorAll('section[aria-label=Transcript] ol li')].some((x) => x.textContent.includes('Recorded in the kitchen, summer 1971.'))",
          'the words to be saved',
        );
        report('typed words are saved', true);
      }
    },
  },
  {
    board: 'S5-24',
    path: '/studio/video/{film}',
    roles: ALL,
    feature: 19,
    check: async (b, _role, report) => {
      const text = await b.text();
      if (/not open to you/.test(text)) return;
      report('shows the film or a still of it', await b.eval<boolean>('!!document.querySelector(\'video, img[alt*="still frame"]\')'));
      report(
        'says plainly what is sample or not connected',
        /(Subtitle \(AI, may be wrong\)|Chapters, speech, scenes and signs)/.test(text),
      );
      report('has film settings', /Film settings/.test(text));
    },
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
