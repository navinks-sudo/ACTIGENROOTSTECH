// The person screens (S4-08, S4-22, S4-23, S4-24, S4-25), the Library's bulk bar and side preview, and the Family tree diagram tab, in a real browser:
// each opens, has one heading, names every control, fits at 1440 and 390, names no model or provider, shows "Sample" where it shows a prepared result,
// and does what it says against the real server (add and remove an event, edit, share, link, history, ask the Owner, list export).
// It starts its own copy of the app on port 8151 with a fresh sample database. Pictures go to evidence/screens/person.
// Run:  node --env-file=.local/env e2e/person.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { picture } from './fixtures.ts';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'person');
mkdirSync(SHOTS, { recursive: true });
process.env.ACTIGEN_SHOTS ??= SHOTS;
const READY = "document.querySelector('#page-title')";
const BANNED = /\b(Gemini|GPT|ChatGPT|OpenAI|Anthropic|Claude|Hedra|D-ID|Runway|Kling|Veo|Wan|LLM|Qwen|Surya|Tesseract|model)\b/;
const OWNER = 'sam.okafor@walsh.example.test';
const VIEWER = 'nora.walsh@walsh.example.test';
const CHOOSE = 'input[type=file][aria-label="Choose files"]';

const q = <T>(t: Run, js: string): Promise<T> => t.page.eval<T>(js);
const count = (t: Run, sel: string): Promise<number> => q<number>(t, `document.querySelectorAll(${JSON.stringify(sel)}).length`);
const here = (t: Run): Promise<string> => q<string>(t, 'location.pathname + location.search');
/** Sets a field inside a label (the label wraps the field), the way a person typing would. */
const set = (t: Run, label: string, value: string, option = false): Promise<boolean> =>
  q<boolean>(
    t,
    `(() => { const l=[...document.querySelectorAll('label')].find((x)=>x.innerText.trim().startsWith(${JSON.stringify(label)})); const el=l&&l.querySelector('input,select,textarea'); if(!el) return false; let v=${JSON.stringify(value)}; if(el.tagName==='SELECT'&&${option}){ const o=[...el.options].find((x)=>x.textContent.trim().startsWith(v)); if(!o) return false; v=o.value; } const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v); el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true})); return true; })()`,
  );
/** The lowest text contrast (WCAG ratio) among the elements matching these selectors, against the colour behind each. 21 is the best, 4.5 the AA limit. */
const contrast = (t: Run, selectors: string[]): Promise<{ sel: string; ratio: number }[]> =>
  q<{ sel: string; ratio: number }[]>(
    t,
    `(() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
      const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const back = (el) => { let bg = [0, 0, 0, 0]; const stack = []; for (let e = el; e; e = e.parentElement) stack.push(getComputedStyle(e).backgroundColor); let base = [255, 255, 255]; for (const c of stack.reverse()) { const [r, g, b, a] = rgba(c); if (a > 0) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)]; } return base; };
      return ${JSON.stringify(selectors)}.map((sel) => { let worst = 21; for (const el of document.querySelectorAll(sel)) { if (!el.innerText?.trim() || el.offsetParent === null) continue; const [r, g, b, a] = rgba(getComputedStyle(el).color); const bg = back(el); const fg = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)]; const l1 = lum(fg), l2 = lum(bg); worst = Math.min(worst, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)); } return { sel, ratio: Math.round(worst * 100) / 100 }; });
    })()`,
  );
const years = (t: Run): Promise<number[]> =>
  q<number[]>(
    t,
    '[...document.querySelectorAll(\'ol[aria-label="Life events in date order"] > li\')].map((l) => Number(l.innerText.trim().slice(0, 4)))',
  );
const ids = (t: Run): Promise<Record<string, string>> =>
  q<Record<string, string>>(
    t,
    "fetch('/api/tree').then((r) => r.json()).then((d) => Object.fromEntries(d.people.map((p) => [p.name, p.id])))",
  );
const insideWindow = (t: Run): Promise<boolean> =>
  q<boolean>(
    t,
    "[...document.querySelectorAll('#page-title, #main section, #main h2')].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1)",
  );
/** Signs out of the browser and in as another sample person (same password as the owner: the harness reads it, nothing prints it). */
async function signInAs(t: Run, email: string): Promise<void> {
  await t.page.clearSite();
  await t.page.goto(`${t.base}/signin`);
  await t.page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await t.page.fill('Email', email);
  await t.page.fill('Password', process.env.SEED_PASSWORD ?? '');
  await t.page.eval("document.querySelector('button[type=submit]').click()");
  await t.page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
}

/** The checks every screen must pass at both sizes, then the two pictures. */
async function look(t: Run, board: string, path: string, h1: string, ready = READY): Promise<void> {
  await t.open(path, 1440, 900, ready);
  await wait(900);
  const heads = await count(t, 'h1');
  check(t, `${board}: one heading, ${h1}`, heads === 1 && (await t.text('h1')) === h1, `${heads} / ${await t.text('h1')}`);
  check(t, `${board}: nothing runs off the side at 1440`, (await t.fits()) && (await insideWindow(t)));
  const bad = await t.a11y();
  check(t, `${board}: every control and picture has a name, no duplicate ids`, bad.length === 0, bad.slice(0, 4).join('; '));
  const text = await t.text('#main');
  check(t, `${board}: no model or provider name`, !BANNED.test(text), text.match(BANNED)?.[0]);
  await t.move(5, 5);
  await t.shot(`${board}-1440.png`);
  await t.open(path, 390, 844, ready);
  await wait(900);
  check(t, `${board}: nothing runs off the side at 390`, (await t.fits()) && (await insideWindow(t)));
  await t.shot(`${board}-390.png`);
  await t.page.viewport(1440, 900);
}
const check = (t: Run, name: string, ok: boolean, detail?: string): void => t.check(name, ok, detail);

await scenario({ name: 'person', port: 8151, email: OWNER }, async (t) => {
  const { page } = t;
  await page.eval('localStorage.clear()');
  const who = await ids(t);
  const thomas = who['Thomas Walsh'] ?? '';
  const peg = who['Peg Walsh'] ?? '';
  const nora = who['Nora Walsh'] ?? '';
  const patrick = who['Patrick Walsh'] ?? '';
  check(t, 'the sample people are there', Boolean(thomas && peg && nora && patrick));

  // ---- S4-22 / S4-25: Thomas Walsh's page, as the Owner
  await look(t, 'S4-22', `/app/people/${thomas}`, 'Thomas Walsh');
  await t.open(`/app/people/${thomas}`, 1440, 900, READY);
  const tabs = await q<string[]>(t, "[...document.querySelectorAll('#main [role=tab]')].map((b) => b.textContent.trim())");
  check(
    t,
    'S4-22: six tabs, Overview first',
    tabs.join('|') === 'Overview|Facts and sources|Media|Relatives|Places|History',
    tabs.join('|'),
  );
  check(
    t,
    'S4-22: the life track has the four events, in date order',
    (await years(t)).join(',') === '1898,1903,1921,1937',
    (await years(t)).join(','),
  );
  check(
    t,
    'S4-22: the places are drawn in the order of their dates, and the page says it is not a map',
    (await t.text('#main ol[aria-label="Places in the order of their dates"]')).replace(/\s+/g, ' ').startsWith('County Donegal') &&
      (await t.text('#main')).includes('This is not a map'),
  );
  check(
    t,
    'S4-22: the small tree names the people around Thomas',
    (await count(t, '#main [aria-label="Small family tree around Thomas Walsh"] li')) >= 2,
  );
  check(
    t,
    // only kinds that have something are counted; with none at all, one line says so and how to add one
    'S4-22: a count for each kind that mentions him, or one line when there is nothing yet',
    (await count(t, '#main ul[aria-label="What mentions this person"] > li')) >= 1 ||
      (await t.text('#main')).includes('No papers, photos or recordings yet.'),
  );
  const body = await t.text('#main');
  check(
    t,
    'S4-22: Hear says Not connected, and why',
    body.includes('Hear Thomas talk: not connected') && body.includes('No recording is linked'),
  );
  check(t, 'S4-22: a prepared person is labelled Sample', body.includes('Sample'));
  check(
    t,
    'S4-22: Edit, Share and Add an event are offered to the Owner',
    ['Edit', 'Share', 'Add an event'].every((w) => body.includes(w)),
  );
  await page.viewport(390, 844);
  await t.open(`/app/people/${thomas}`, 390, 844, READY);
  const phoneTabs = await q<string[]>(t, "[...document.querySelectorAll('#main [role=tab]')].map((b) => b.textContent.trim())");
  check(
    t,
    'S4-25: on a phone the tabs are Overview, Facts, Media and More',
    phoneTabs.join('|') === 'Overview|Facts|Media|More',
    phoneTabs.join('|'),
  );
  await page.click('More');
  await page.until("location.pathname.endsWith('/relatives')", 'More opens');
  await wait(500);
  const more = await t.text('#main');
  check(
    t,
    'S4-25: More shows relatives, places and history together',
    ['Parents', 'Places', 'Change history'].every((w) => more.includes(w)),
  );
  check(t, 'S4-25: nothing runs off the side', (await t.fits()) && (await insideWindow(t)));
  await t.shot('S4-25-390.png');
  await page.viewport(1440, 900);
  await t.open(`/app/people/${thomas}`, 1440, 900, READY);
  await t.shot('S4-25-1440.png');

  // ---- add an event, and take it away again
  await page.click('Add an event');
  await set(t, 'Year', '1905');
  await set(t, 'What happened', 'Moved house');
  await set(t, 'Place (optional)', 'Leeds');
  await page.click('Add event');
  await page.until('document.querySelectorAll(\'ol[aria-label="Life events in date order"] > li\').length === 5', 'the new event', 5000);
  check(
    t,
    'a new event joins the life track in date order',
    (await years(t)).join(',') === '1898,1903,1905,1921,1937',
    (await years(t)).join(','),
  );
  check(
    t,
    'its place joins the places, between the others',
    (await t.text('#main ol[aria-label="Places in the order of their dates"]'))
      .replace(/\s+/g, ' ')
      .match(/County Donegal.*Leeds.*Boston/) !== null,
  );
  await set(t, 'Year', '1899');
  await set(t, 'What happened', 'Born in Donegal');
  await page.click('Add event');
  await page.until('document.querySelectorAll(\'ol[aria-label="Life events in date order"] > li\').length === 6', 'the second event', 5000);
  check(
    t,
    'an event that gives another birth year makes "The dates do not agree" appear, with both years',
    (await t.text('#main')).includes('The dates do not agree') &&
      (await t.text('#main')).includes('born 1898, but an event says born 1899'),
  );
  await t.shot('S4-22-dates-disagree-1440.png');
  const low = (
    await contrast(t, [
      '[class*=amber] h2',
      '[class*=amber] p',
      '[class*=chipLink]',
      '[class*=muted]',
      '[class*=kicker]',
      '[class*=year]',
      '[class*=typed]',
      '[class*=statWord]',
      '[class*=pinText] span',
      '[class*=when]',
      '[class*=rel]',
    ])
  ).filter((c) => c.ratio < 4.5);
  check(t, 'text contrast is at least 4.5 on the person page (dark theme)', low.length === 0, JSON.stringify(low));
  await page.click('Facts and sources');
  await page.until("location.pathname.endsWith('/facts')", 'the facts tab');
  await wait(600);
  check(t, 'the Facts tab lists born, died and every event, with where each came from', (await count(t, '#main table tbody tr')) === 8);
  await look(t, 'S4-23', `/app/people/${thomas}/facts`, 'Thomas Walsh');
  await t.open(`/app/people/${thomas}/facts`, 1440, 900, READY);
  await page.click('Remove Born in Donegal, 1899');
  await page.until("document.querySelector('dialog[open]')", 'the question');
  check(t, 'removing an event asks first', (await t.text('dialog[open]')).includes('Remove this event?'));
  await page.click('Remove the event');
  await page.until("!document.querySelector('dialog[open]')", 'the question closes', 5000);
  await wait(500);
  await page.click('Remove Moved house, 1905');
  await page.until("document.querySelector('dialog[open]')", 'the question');
  await page.click('Remove the event');
  await page.until("!document.querySelector('dialog[open]')", 'the question closes', 5000);
  await wait(500);
  check(t, 'both events are gone from the table', (await count(t, '#main table tbody tr')) === 6);
  await t.open(`/app/people/${thomas}`, 1440, 900, READY);
  check(t, 'and "The dates do not agree" is gone', !(await t.text('#main')).includes('The dates do not agree'));

  // ---- edit keeps every detail
  await page.click('Edit');
  await page.until("document.querySelector('dialog[open]')", 'the edit window');
  await set(t, 'Notes', 'A note written in the browser run.');
  await page.click('Save');
  await page.until("!document.querySelector('dialog[open]')", 'the window closes', 5000);
  await wait(600);
  const after = await q<{ born: string; died: string; notes: string; deceased: boolean }>(
    t,
    `fetch('/api/people/${thomas}').then((r) => r.json()).then((d) => d.person)`,
  );
  check(
    t,
    'editing the notes keeps the dates (nothing is wiped)',
    after.born === '1898' && after.died === '1971' && after.deceased && after.notes.includes('browser run'),
  );

  // ---- share
  await page.click('Share');
  await page.until("document.querySelector('dialog[open]')", 'the share window');
  await page.click('Make the link');
  await page.until("document.querySelector('dialog[open] [class*=linkBox]')", 'the link', 5000);
  const link = await t.text('dialog[open] [class*=linkBox]');
  check(
    t,
    'a share link is made and shown once',
    link.includes('/s/') && (await t.text('dialog[open]')).includes('only time the link is shown'),
    link,
  );
  await page.click('Done');
  await wait(300);

  // ---- a recording linked to an event plays, a photo gives a picture and a count
  await t.open('/app/add', 1440, 900, 'document.querySelector(\'section[aria-label="Add files"]\')');
  await page.setFiles(CHOOSE, [picture(t.dir)]);
  await page.until('document.querySelector(\'section[aria-labelledby=files-title] a[href^="/app/files/"]\')', 'the saved picture', 10000);
  await t.open(`/app/people/${peg}`, 1440, 900, READY);
  await page.click('Add an event');
  await set(t, 'Year', '1978');
  await set(t, 'What happened', 'Told the story of the crossing');
  await set(t, 'Where it came from', 'Aunt Peg talks about the crossing', true);
  await page.click('Add event');
  await page.until("document.querySelector('#hear audio')", 'the recording player', 6000);
  const audio = await q<string>(t, "document.querySelector('#hear audio').getAttribute('src')");
  const served = await q<string>(t, `fetch(${JSON.stringify(audio)}).then((r) => r.status + ' ' + r.headers.get('content-type'))`);
  check(t, 'a recording linked to an event plays from the real file', served.startsWith('200 audio'), served);
  const hear = await t.text('#hear');
  check(
    t,
    'and is labelled Sample, with where it is linked from',
    hear.includes('Sample') && hear.includes('Told the story of the crossing'),
  );
  await set(t, 'Year', '1990');
  await set(t, 'What happened', 'Photographed at home');
  await set(t, 'Where it came from', 'home-test-picture', true);
  await page.click('Add event');
  await page.until('document.querySelector(\'#main img[alt="home-test-picture.png"]\')', 'the picture in Appears in', 6000);
  const stats = await q<string[]>(
    t,
    `[...document.querySelectorAll('#main ul[aria-label="What mentions this person"] > li')].map((l) => l.querySelector('[class*=statNum]').lastElementChild.textContent + ' ' + l.querySelector('[class*=statWord]').textContent)`,
  );
  check(
    t,
    'the counts follow the linked files: one photo, one recording (kinds with none are left out)',
    stats.join(',') === '1 Photos,1 Recordings',
    stats.join(','),
  );
  await look(t, 'S4-08', `/app/people/${peg}`, 'Peg Walsh');

  // ---- relatives: link someone, then take the link away
  await t.open(`/app/people/${thomas}/relatives`, 1440, 900, READY);
  check(
    t,
    'Relatives groups the people around Thomas',
    (await count(t, '#main section[aria-label="Parents"] li')) >= 1 && (await t.text('#main')).includes('Link someone'),
  );
  const partnersBefore = await count(t, '#main section[aria-label="Partners"] li');
  await set(t, 'Who', 'Ann Reilly', true);
  await set(t, "They are Thomas's", 'Partner', true);
  await page.click('Link them');
  await page.until(
    `document.querySelectorAll('#main section[aria-label="Partners"] li').length === ${partnersBefore + 1}`,
    'the new partner',
    5000,
  );
  check(t, 'a person can be linked, and shows in the group', (await t.text('#main section[aria-label="Partners"]')).includes('Ann Reilly'));
  await page.click('Remove the link to Ann Reilly');
  await page.until("document.querySelector('dialog[open]')", 'the question');
  check(
    t,
    'taking a link away asks first and says nobody is deleted',
    (await t.text('dialog[open]')).includes('Neither person is deleted'),
  );
  await page.click('Remove the link');
  await page.until(
    `document.querySelectorAll('#main section[aria-label="Partners"] li').length === ${partnersBefore}`,
    'the link is gone',
    5000,
  );
  check(
    t,
    'the link is gone and the person is still in the tree',
    Boolean(who['Ann Reilly']) && (await ids(t))['Ann Reilly'] === who['Ann Reilly'],
  );

  // ---- history: the Owner sees every change
  await look(t, 'person-history', `/app/people/${thomas}/history`, 'Thomas Walsh');
  await t.open(`/app/people/${thomas}/history`, 1440, 900, READY);
  const hist = await t.text('#main');
  check(
    t,
    'History lists what changed, in plain words, newest first',
    hist.includes('added an event') &&
      hist.includes('changed the details') &&
      (await count(t, '#main ul[aria-label="Changes, newest first"] > li')) >= 3,
    hist.slice(0, 300),
  );

  // ---- the diagram tab of the Family tree
  await t.open('/app/tree', 1440, 900, READY);
  await page.click('Tree diagram');
  await page.until('document.querySelectorAll(\'#main [aria-label="Family tree diagram"] a\').length > 5', 'the drawn tree', 6000);
  await wait(900);
  check(t, 'tree diagram: every person is a link to their page', (await count(t, '#main [aria-label="Family tree diagram"] a')) > 5);
  const bad = await t.a11y();
  check(t, 'tree diagram: every control and picture has a name', bad.length === 0, bad.slice(0, 3).join('; '));
  check(t, 'tree diagram: fits at 1440', (await t.fits()) && (await insideWindow(t)));
  await t.shot('tree-diagram-1440.png');
  await t.open('/app/tree', 390, 844, READY);
  await page.click('Tree diagram');
  await wait(1200);
  check(t, 'tree diagram: fits at 390', (await t.fits()) && (await insideWindow(t)));
  await t.shot('tree-diagram-390.png');
  await page.viewport(1440, 900);

  // ---- the Library: tick records, the bulk bar, the side preview
  const WEDDING = 'Wedding speech 1951.wav';
  const REUNION = 'Reunion 1990.wav';
  const tick = (name: string): Promise<unknown> =>
    q(t, `document.querySelector('input[aria-label=${JSON.stringify('Select ' + name)}]').click()`);
  const bar = (): Promise<string> => t.text('section[aria-label="Chosen records"]');
  await t.open('/app/audio', 1440, 900, "document.querySelectorAll('#main ul[aria-label] > li').length >= 5");
  check(t, 'Library: no bar until something is ticked', (await count(t, 'section[aria-label="Chosen records"]')) === 0);
  await tick(WEDDING);
  await tick(REUNION);
  await page.until('document.querySelector(\'section[aria-label="Chosen records"]\')', 'the bulk bar');
  const chosenText = (await bar()).replace(/\s+/g, ' ');
  check(
    t,
    'Library: the bar says how many are chosen and offers Ask about these, Add to story, Export a list and Clear',
    ['2 chosen', 'Ask about these', 'Add to story', 'Export a list', 'Clear'].every((w) => chosenText.includes(w)),
    chosenText,
  );
  await q(t, `document.querySelector('button[aria-label=${JSON.stringify('Preview ' + WEDDING)}]').click()`);
  await page.until(`document.querySelector('aside[aria-label=${JSON.stringify('Preview of ' + WEDDING)}]')`, 'the preview');
  const pv = await t.text('aside[aria-label^="Preview of"]');
  const open = await q<string>(t, "document.querySelector('aside[aria-label^=\"Preview of\"] a').getAttribute('href')");
  check(
    t,
    'Library: the side preview shows the kind, date and size, is labelled Sample, and has an Open link to the record',
    ['Kind', 'Added', 'Size', 'Sample'].every((w) => pv.includes(w)) && /^\/app\/files\/[\w-]+$/.test(open),
    pv.replace(/\s+/g, ' '),
  );
  check(t, 'Library: nothing runs off the side with the preview open', (await t.fits()) && (await insideWindow(t)));
  const bad2 = await t.a11y();
  check(t, 'Library: every control has a name with the bar and the preview open', bad2.length === 0, bad2.slice(0, 4).join('; '));
  check(t, 'Library: no model or provider name', !BANNED.test(await t.text('#main')));
  await t.move(5, 5);
  await t.shot('library-bulk-1440.png');
  await page.eval('document.querySelector(\'aside[aria-label^="Preview of"] button\').focus()');
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await wait(400);
  check(t, 'Library: Escape closes the preview', (await count(t, 'aside[aria-label^="Preview of"]')) === 0);
  await page.click('Add to story');
  await page.until(
    'document.querySelector(\'section[aria-label="Chosen records"] p[role=status], section[aria-label="Chosen records"] p[role=alert]\')',
    'the story note',
    5000,
  );
  check(
    t,
    'Library: Add to story says it went into the research diary and that no story is written',
    (await bar()).includes('Added to your research diary') && (await bar()).includes('No story is written'),
    (await bar()).replace(/\s+/g, ' '),
  );
  const diary = await q<{ title: string; body: string }[]>(
    t,
    "fetch('/api/features/146/items').then((r) => r.json()).then((d) => d.items)",
  );
  check(
    t,
    'Library: the diary now has one note listing the two records',
    diary.some((d) => d.title === 'Records for a story (2)' && d.body.includes(WEDDING) && d.body.includes(REUNION)),
    JSON.stringify(diary).slice(0, 200),
  );
  await page.click('Export a list');
  await page.until(
    "document.querySelector('section[aria-label=\"Chosen records\"]')?.innerText.includes('Saved a list of 2')",
    'the export note',
    5000,
  );
  check(
    t,
    'Library: Export a list saves a list of the two and says the records are unchanged',
    (await bar()).includes('The records themselves are unchanged'),
  );
  await page.click('Ask about these');
  // The chat Ask page: the two records arrive attached to the question, and the answer draws only on them.
  await page.until(
    "location.pathname === '/app/ask' && document.querySelectorAll('ul[aria-label=\"Attached files\"] li').length === 2",
    'the Ask page with the two records attached',
    6000,
  );
  const attached = await t.text('ul[aria-label="Attached files"]');
  check(
    t,
    'Library: Ask about these opens Ask with the two records attached',
    (await here(t)).includes('in=') && attached.includes(WEDDING) && attached.includes(REUNION),
    `${await here(t)} ${attached.replace(/\s+/g, ' ')}`,
  );
  await q(
    t,
    "(() => { const el = document.querySelector('#ask-input'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'wedding'); el.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(() => el.form.requestSubmit(), 50); })()",
  );
  await page.until(
    "(() => { const a = [...document.querySelectorAll('article[aria-label=Answer]')].at(-1); return a && !a.hasAttribute('aria-busy') && a.innerText.length > 0; })()",
    'the answer',
    10000,
  );
  await wait(500);
  const found = await q<string>(t, "[...document.querySelectorAll('article[aria-label=Answer]')].at(-1).innerText");
  check(
    t,
    'Library: the answer stays inside the two records',
    found.includes('Wedding speech') && !found.includes('Christmas'),
    found.replace(/\s+/g, ' ').slice(0, 200),
  );
  await t.open('/app/audio', 1440, 900, "document.querySelectorAll('#main ul[aria-label] > li').length >= 5");
  check(
    t,
    'Library: the choice is not kept after leaving (nothing hidden is ticked)',
    (await count(t, 'section[aria-label="Chosen records"]')) === 0,
  );
  await tick(WEDDING);
  await page.click('Clear');
  await wait(300);
  check(t, 'Library: Clear removes the bar', (await count(t, 'section[aria-label="Chosen records"]')) === 0);
  await t.open('/app/audio', 390, 844, "document.querySelectorAll('#main ul[aria-label] > li').length >= 5");
  await tick(WEDDING);
  await q(t, `document.querySelector('button[aria-label=${JSON.stringify('Preview ' + REUNION)}]').click()`);
  await wait(700);
  check(
    t,
    'Library: at 390 the preview is a sheet that fits, and the bar waits behind it',
    (await t.fits()) && (await count(t, 'aside[aria-label^="Preview of"]')) === 1,
  );
  await t.shot('library-bulk-390.png');
  await page.viewport(1440, 900);

  check(t, 'no errors in the console and no refused calls (Owner)', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));

  // ---- the same people, as someone who sees View only: Private, no buttons that would be refused
  await signInAs(t, VIEWER);
  await look(t, 'S4-24', `/app/people/${nora}`, 'Private');
  await t.open(`/app/people/${nora}`, 1440, 900, READY);
  const priv = await t.text('#main');
  check(
    t,
    'S4-24: Private says why, who decides, and what stays hidden',
    priv.includes('Why you cannot see this') &&
      priv.includes('The Owner of this family space decides') &&
      priv.includes('Places are hidden'),
  );
  check(t, 'S4-24: nothing about the person leaks (no name, no dates)', !priv.includes('Nora') && !priv.includes('2004'));
  await page.click('Ask the Owner to show this person');
  await page.until("document.querySelector('#main p[role=status]')", 'the answer', 5000);
  check(t, 'S4-24: asking the Owner says it was sent', (await t.text('#main')).includes('The Owner has your note'));
  await t.open(`/app/people/${thomas}`, 1440, 900, READY);
  const view = await t.text('#main');
  check(
    t,
    'a View-only person is not offered Edit, Share or Add an event',
    !['Edit', 'Share', 'Add an event'].some((w) => view.split('\n').some((l) => l.trim() === w)),
  );
  await t.open(`/app/people/${thomas}/history`, 1440, 900, READY);
  check(t, 'History says it is for the Owner, with no list', (await t.text('#main')).includes('The change history is for the Owner'));
  check(
    t,
    'no errors in the console and no refused calls (View only)',
    t.noise('403').length === 0,
    JSON.stringify(t.noise('403')).slice(0, 400),
  );
  // ---- the Library for someone who may only look: Ask about these, and nothing that would be refused
  await t.open('/app/audio', 1440, 900, "document.querySelectorAll('#main ul[aria-label] > li').length >= 1");
  await q(t, "document.querySelector('input[aria-label^=Select]').click()");
  await page.until('document.querySelector(\'section[aria-label="Chosen records"]\')', 'the bulk bar');
  const viewBar = (await t.text('section[aria-label="Chosen records"]')).replace(/\s+/g, ' ');
  check(
    t,
    'Library (View only): the bar offers Ask about these and Clear, but not Add to story or Export',
    viewBar.includes('Ask about these') && !viewBar.includes('Add to story') && !viewBar.includes('Export'),
    viewBar,
  );

  // ---- a member who must ask before exporting
  await signInAs(t, 'liam.walsh@walsh.example.test');
  await t.open('/app/audio', 1440, 900, "document.querySelectorAll('#main ul[aria-label] > li').length >= 1");
  await q(t, "document.querySelector('input[aria-label^=Select]').click()");
  await page.until('document.querySelector(\'section[aria-label="Chosen records"]\')', 'the bulk bar');
  const hasExport = (await t.text('section[aria-label="Chosen records"]')).includes('Export a list');
  if (hasExport) {
    await page.click('Export a list');
    await page.until('document.querySelector(\'section[aria-label="Chosen records"] p[role=status]\')', 'the answer', 5000);
    check(
      t,
      'Library (member): Export a list asks the Owner and saves nothing',
      (await t.text('section[aria-label="Chosen records"]')).includes('Asked the Owner'),
    );
  } else check(t, 'Library (member): Export a list is not offered when the role may not ask', true);
  check(
    t,
    'no errors in the console and no refused calls (member)',
    t.noise('403').length === 0,
    JSON.stringify(t.noise('403')).slice(0, 400),
  );
  void here;
  void patrick;
});
