// The Individual screens built in the second pass (search, ask, sharing, all tools, notifications and the screens that follow), in a real browser:
// each opens, has one heading, names every control, fits at 1440 and 390, and does what it says. Pictures go to evidence/screens/individual.
// It starts its own copy of the app on port 8095 with a fresh sample database (signed in as the sample owner, who has notifications).
// Run:  node --env-file=.local/env e2e/individual2.ts        (the app must be built first: npm run build)
import { join, resolve } from 'node:path';
import { picture } from './fixtures.ts';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'individual');
const READY = "document.querySelector('#page-title')";

/** Opens a screen at 1440 and 390, checks the things every screen must do, and saves both pictures under the board's number. */
async function look(t: Run, board: string, path: string, title: string, ready = READY, settle = 900): Promise<void> {
  const { check, page } = t;
  await t.open(path, 1440, 900, ready);
  await wait(settle);
  check(
    `${board}: one heading, ${title}`,
    (await t.text('h1')) === title && (await page.eval<number>("document.querySelectorAll('h1').length")) === 1,
  );
  check(`${board}: nothing runs off the side at 1440`, await t.fits());
  const bad = await t.a11y();
  check(`${board}: every control and picture has a name, no duplicate ids`, bad.length === 0, bad.join('; '));
  await t.move(5, 5);
  await page.shot(join(SHOTS, `${board}-1440.png`));
  await t.open(path, 390, 844, ready);
  await wait(settle);
  check(`${board}: nothing runs off the side at 390`, await t.fits());
  await page.shot(join(SHOTS, `${board}-390.png`));
  await page.viewport(1440, 900);
}
const rows = (t: Run, sel = '#main tbody tr'): Promise<number> =>
  t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
/** Types into the box with this name (an aria-label), the way a person would: React sees a real input event. */
const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');

await scenario({ name: 'individual2', port: 8095, email: 'sam.okafor@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');

  // ---- S4-33 Search
  await look(t, 'S4-33', '/app/search?q=walsh&view=table', 'Search', "document.querySelector('#main table')");
  await t.open('/app/search?q=walsh', 1440, 900, "document.querySelector('#main table')");
  const heads = await page.eval<string[]>(
    "[...document.querySelectorAll('#main thead th')].map((h) => h.innerText.trim()).filter(Boolean)",
  );
  check(
    'S4-33: the results table has Name, Kind and Why it matched',
    ['Name', 'Kind', 'Why it matched'].every((h) => heads.includes(h)),
    heads.join(','),
  );
  check('S4-33: it begins as a table with real people in it', (await rows(t)) >= 5 && (await t.text('#main tbody')).includes('Walsh'));
  check('S4-33: a line says how many results', /\d+ results? for/.test(await t.text('#main [role=status]')));
  await page.eval("document.querySelectorAll('#main tbody tr')[0].querySelector('button[aria-label^=Open]').click()");
  await page.until("location.pathname.startsWith('/app/people/')", 'the person page', 4000);
  check('S4-33: opening a result goes to the person', (await here(t)).startsWith('/app/people/'));
  await t.open('/app/search', 1440, 900, READY);
  check('S4-33: with nothing typed it says what to do', (await t.text('#main')).includes('Type at least two letters'));
  await page.click('Face');
  check('S4-33: Face says Not connected', (await t.text('#main')).includes('not connected'));
  await page.click('Voice');
  check('S4-33: Voice says Not connected', (await t.text('#main')).includes('not connected'));
  await t.open('/app/search?q=zzqqxx', 1440, 900, READY);
  await wait(500);
  check('S4-33: a search with no result says so', (await t.text('#main')).includes('Nothing found'));
  await t.open('/app/search?q=walsh&view=thumbs', 1440, 900, "document.querySelector('#main ul[aria-label]')");
  check('S4-33: Thumbnails show the same results', (await rows(t, '#main ul[aria-label] li')) >= 5);

  // ---- S4-11 Ask
  await t.open('/app/ask', 1440, 900, READY);
  await type(t, '[aria-label="Your question"]', 'Where did Mary live in 1900?');
  await page.eval("document.querySelector('#main form button[type=submit]').click()");
  await page.until("document.querySelector('#main table')", 'the matches', 5000);
  const ask = await t.text('#main');
  check(
    'S4-11: it says answers are Not connected and writes none',
    /Answers written by AI: not connected/.test(ask) && !/lived in/.test(ask.replace(/Where did Mary live in 1900\?/g, '')),
  );
  check('S4-11: it shows what the words match in the files', ask.includes('Found in your files') && (await rows(t)) >= 1);
  await page.click('wedding');
  await wait(600);
  check('S4-11: an example runs a word search', (await t.text('#main')).includes('Found in your files'));
  await look(t, 'S4-11', '/app/ask', 'Ask about your family');
  await t.open('/app/ask', 1440, 900, READY);
  await type(t, '[aria-label="Your question"]', 'Where did Mary live in 1900?');
  await page.eval("document.querySelector('#main form button[type=submit]').click()");
  await page.until("document.querySelector('#main table')", 'the matches', 5000);
  await page.shot(join(SHOTS, 'S4-11-1440.png'));

  // ---- S4-12 Sharing
  await t.open('/app/share', 1440, 900, READY);
  await wait(500);
  check('S4-12: with nothing shared it says so', (await t.text('#main')).includes('You have not shared anything yet'));
  await page.click('Share something');
  await page.until('document.querySelector(\'form[aria-label="Make a link"]\')', 'the form', 3000);
  await page.click('Make the link');
  await page.until("document.querySelector('#main [role=status] code')", 'the new link', 5000);
  const link = await t.text('#main [role=status] code');
  check('S4-12: a link is made and shown once', /\/s\/[\w-]{20,}/.test(link));
  await page.until("document.querySelector('#main tbody tr')", 'the row', 4000);
  const row = await t.text('#main tbody tr');
  check(
    'S4-12: the new link is in the list as Active, for the family tree',
    row.includes('The family tree') && row.includes('Active') && row.includes('Family link'),
    row.replace(/\n/g, ' '),
  );
  await look(t, 'S4-12', '/app/share', 'Sharing');
  await page.click('Stop sharing');
  await page.until(
    "document.querySelector('#main tbody td [class*=chip]') && /Stopped/.test(document.querySelector('#main tbody tr').innerText)",
    'stopped',
    5000,
  );
  check('S4-12: stopping a link shows Stopped and removes the Stop button', !(await t.text('#main tbody tr')).includes('Stop sharing'));

  // ---- S4-26 All tools
  await look(t, 'S4-26', '/app/tools', 'All tools', "document.querySelector('#main ul[aria-label=Tools] li')", 1400);
  await t.open('/app/tools', 1440, 900, "document.querySelector('#main ul[aria-label=Tools] li')");
  const all = await t.text('#main [role=group][aria-label="Show only"]');
  check('S4-26: the first heading counts the tools the role may open', /All \(1\d\d\)/.test(all), all.slice(0, 40));
  await page.click('Read and listen');
  await wait(400);
  const some = await rows(t, '#main ul[aria-label=Tools] li');
  check('S4-26: a heading shows fewer tools', some > 0 && some < 100, String(some));
  await page.click('Read and listen');
  await type(t, '[aria-label="Find a tool"]', 'zzzz');
  await wait(300);
  check('S4-26: a search with no match says so', (await t.text('#main')).includes('No tool matches'));
  await type(t, '[aria-label="Find a tool"]', 'shoebox');
  await wait(300);
  await page.eval("document.querySelector('#main ul[aria-label=Tools] li button[aria-label^=Open]').click()");
  await page.until("location.pathname.startsWith('/app/tools/')", 'the tool page', 4000);
  check('S4-26: opening a tool goes to its page', (await here(t)) === '/app/tools/10', await here(t));

  // ---- S4-15 Notifications
  await look(t, 'S4-15', '/app/notifications', 'Notifications', "document.querySelector('#main table, #main ul[aria-label]')", 1000);
  await t.open('/app/notifications', 1440, 900, "document.querySelector('#main table')");
  check('S4-15: the real notifications are listed, with New marked', (await rows(t)) >= 3 && (await t.text('#main tbody')).includes('New'));
  await page.click('Mark all as read');
  await wait(700);
  check('S4-15: Mark all as read clears the New marks', !(await t.text('#main tbody')).includes('New'));
  check('S4-15: and the dot on the bell', (await page.eval<number>("document.querySelectorAll('header.topbar .icon-btn i').length")) === 0);
  await page.eval(
    "[...document.querySelectorAll('#main tbody tr')].find((r) => r.innerText.includes('Restoration finished')).querySelector('button[aria-label^=Open]').click()",
  );
  await page.until("location.pathname.startsWith('/app/tools/')", 'the page the notice is about', 4000);
  check('S4-15: opening a notification goes to the thing it is about', (await here(t)).startsWith('/app/tools/'), await here(t));

  // ---- the screens made of tools
  const NOTE = 'No reading engine is switched on';
  await look(t, 'S4-30', '/app/stories', 'Make a story', "document.querySelector('#main table')");
  check(
    'S4-30: the story tools are listed with their state, and the engine is said to be off',
    (await rows(t)) >= 6 && (await t.text('#main')).includes(NOTE),
  );
  await t.open('/app/shoebox', 1440, 900, "document.querySelector('#main table')");
  check(
    'S4-38: it says reading is not connected and lists the sorter',
    (await t.text('#main')).includes(NOTE) && (await t.text('#main')).includes('Shoebox sorter'),
  );
  await t.open('/app/add', 1440, 900, 'document.querySelector(\'input[type=file][aria-label="Choose files"]\')');
  await page.setFiles('input[type=file][aria-label="Choose files"]', [picture(t.dir)]);
  await page.until(`document.querySelector('section[aria-labelledby=files-title] a[href^="/app/files/"]')`, 'the saved picture', 10000);
  await look(t, 'S4-38', '/app/shoebox', 'Sort a shoebox', "document.querySelectorAll('#main table').length === 2");
  check(
    "S4-38: the picture just added is in the list of the person's own files",
    (await t.text('#main')).includes('home-test-picture.png'),
  );
  await look(t, 'S4-39', '/app/albums/split', 'Album pages and photo backs', "document.querySelectorAll('#main table').length === 2");
  check(
    'S4-39: the same picture is listed among photos, with both tools',
    (await t.text('#main')).includes('home-test-picture.png') && (await t.text('#main')).includes('Front and back pairing'),
  );
  await look(t, 'S4-54', '/app/faces', 'Faces in your photos and films', "document.querySelectorAll('#main table').length === 2");
  check('S4-54: it says finding a face is not connected', (await t.text('#main')).includes('Finding the same face: not connected'));
  const sw = "document.querySelector('#main table:last-of-type tbody tr button[aria-pressed]')";
  const was = await page.eval<string>(`${sw}.innerText`);
  await page.eval(`${sw}.click()`);
  await page.until(`${sw}.innerText !== ${JSON.stringify(was)}`, 'the permission changing', 4000);
  check('S4-54: switching a person on or off is saved and changes the words', (await page.eval<string>(`${sw}.innerText`)) !== was, was);
  await look(t, 'S4-55', '/app/tree/hints', 'Your family tree', "document.querySelector('#main dl')");
  check(
    'S4-55: the real number of people is shown',
    /People in this tree\s*\n?\s*\d+/.test(await t.text('#main dl')),
    await t.text('#main dl'),
  );
  await look(t, 'S4-28', '/app/places', 'Places', "document.querySelectorAll('#main table').length === 2");
  check('S4-28: places come from the dated events', (await t.text('#main')).includes('Places in your records'));
  await t.open('/app/research', 1440, 900, "document.querySelector('#diary-title')");
  await page.click('Add a note');
  await type(t, 'form[aria-label="Add a note"] input', 'Check the 1901 census for Mary');
  await page.click('Save the note');
  await page.until("[...document.querySelectorAll('#main tbody tr')].some((r) => r.innerText.includes('1901 census'))", 'the note', 5000);
  check('S4-29: a research note is saved and listed', true);
  await page.click('Mark done');
  await page.until("[...document.querySelectorAll('#main tbody tr')].some((r) => r.innerText.includes('Done'))", 'done', 4000);
  check('S4-29: a note can be marked done', true);
  await look(t, 'S4-29', '/app/research', 'Research board', "document.querySelector('#diary-title')");

  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));
});
