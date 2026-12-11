// The Individual screens built in the second pass (search, ask, sharing, all tools, notifications and the screens that follow), in a real browser:
// each opens, has one heading, names every control, fits at 1440 and 390, and does what it says. Pictures go to evidence/screens/individual.
// It starts its own copy of the app on port 8104 with a fresh sample database (signed in as the sample owner, who has notifications).
// Run:  node --env-file=.local/env e2e/individual2.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BOARD_ROUTES } from '../web/src/boardRoutes.ts';
import { TOOL_BOARDS } from '../web/src/features/toolboards/boards.ts';
import { picture } from './fixtures.ts';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'individual');
mkdirSync(SHOTS, { recursive: true });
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
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');

await scenario({ name: 'individual2', port: 8104, email: 'sam.okafor@walsh.example.test' }, async (t) => {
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

  // ---- S4-11 Ask: a chat now; written answers are not connected, so it answers with what the files say and links each source
  const ASK = "document.querySelector('#page-title') && document.querySelector('#ask-input')";
  const answered =
    "(() => { const a = [...document.querySelectorAll('article[aria-label=Answer]')].at(-1); return a && !a.hasAttribute('aria-busy') && a.innerText.length > 0; })()";
  const lastAnswer = (): Promise<string> =>
    page.eval<string>("[...document.querySelectorAll('article[aria-label=Answer]')].at(-1)?.innerText ?? ''");
  await t.open('/app/ask', 1440, 900, ASK);
  check('S4-11: it says written answers are Not connected', (await t.text('#main')).includes('Written answers: Not connected'));
  await type(t, '#ask-input', 'Where did Mary live in 1900?');
  await wait(150);
  await page.eval("document.querySelector('#main form button[type=submit]').click()");
  await page.until(answered, 'the answer', 15000);
  const ask = await lastAnswer();
  check(
    'S4-11: the answer is what the files say, to be checked, and writes no story of its own',
    ask.includes('check before you rely on it') && !/lived in/.test(ask),
    ask.slice(0, 300),
  );
  const sources = await page.eval<string[]>(
    "[...document.querySelectorAll('article[aria-label=Answer] a[aria-label^=\"Source\"]')].map((a) => a.getAttribute('href'))",
  );
  check(
    'S4-11: it shows where in the files the words were found',
    sources.length >= 1 && sources.every((h) => /^\/app\/(people|files)\//.test(h)),
    sources.join(' '),
  );
  await t.open('/app/ask', 1440, 900, ASK);
  await page.eval('document.querySelector(\'ul[aria-label="Questions to start with"] button\').click()');
  await page.until(answered, 'the answer to a suggestion', 15000);
  check('S4-11: a suggested question is asked and answered', (await lastAnswer()).length > 0);
  await page.shot(join(SHOTS, 'S4-11-1440.png'));
  await look(t, 'S4-11', '/app/ask', 'Ask about your family', ASK);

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
  // S4-30 (/app/stories) and S4-29 (/app/research) are the Roots pages now; e2e/roots-pages.ts checks them.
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
  // S4-39 is now the album-page picker (Module 2): every photo as a contact sheet, each opening the page cutter.
  await look(
    t,
    'S4-39',
    '/app/albums/split',
    'Album pages',
    'document.querySelector(\'#main ul[aria-label="Your photos"] a[href^="/app/albums/"]\')',
  );
  check(
    'S4-39: the same picture is on the contact sheet and opens the album page cutter',
    await page.eval<boolean>(
      "[...document.querySelectorAll('#main ul[aria-label=\"Your photos\"] a')].some((a) => a.innerText.includes('home-test-picture.png') && /^\\/app\\/albums\\/[^/]+$/.test(a.getAttribute('href')))",
    ),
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
  // ---- S4-13 credits and plan
  await look(t, 'S4-13', '/app/credits', 'Credits & plan', "document.querySelector('#have-title')");
  check(
    'S4-13: the real balance is shown, and buying is said to be not connected',
    /\d+\s*credits left/.test(await t.text('#main')) && (await t.text('#main')).includes('Buying credits and changing plan: not connected'),
  );
  check('S4-13: what a credit buys is listed', (await rows(t, '#main dl div')) >= 3);

  // ---- S4-14 settings and privacy
  await look(t, 'S4-14', '/app/settings', 'Settings & privacy', "document.querySelector('[role=tablist]')");
  check(
    'S4-14: the privacy tab has the switch for living people',
    await page.eval<boolean>("!!document.querySelector('#main input[role=switch]')"),
  );
  await page.click('Sign-in and security');
  // the password form is named by its heading, Password
  await page.until("document.querySelector('form[aria-labelledby=pw-title]')", 'the sign-in tab', 4000);
  await page.until("document.body.innerText.includes('signed in')", 'the sessions list', 5000);
  const signin = await t.text('#main');
  check(
    'S4-14: the sign-in tab has the password form, the two-step status, passkeys and where you are signed in',
    // passkeys are real now: the card lists this person's passkeys (none in the sample) instead of saying not connected
    ['Two-step code', 'signed in', 'Passkeys', 'You have no passkeys yet.'].every((w) => signin.includes(w)),
  );
  await type(t, 'form[aria-labelledby=pw-title] input[autocomplete=current-password]', 'not-my-password-1');
  await type(t, 'form[aria-labelledby=pw-title] input[autocomplete=new-password]', 'another-new-password-2');
  await page.click('Change password');
  await page.until("document.querySelector('#main [role=alert]')", 'the refusal', 5000);
  check('S4-14: a wrong current password is refused in plain words', (await t.text('#main [role=alert]')).length > 5);
  await wait(300);
  await page.shot(join(SHOTS, 'S4-14-signin-1440.png'));

  // ---- the other tool screens: each opens, names its tools, says what is not connected, and fits at both sizes
  for (const id of Object.keys(TOOL_BOARDS)) {
    const spec = TOOL_BOARDS[id];
    const route = BOARD_ROUTES.find(([, b, shell]) => b === id && shell === 'side')?.[0];
    // a family account gets its own pages at these addresses (Memory Fun etc. are checked in roots-pages.ts); the boards are for other accounts
    const own = ['S4-38', 'S4-39', 'S4-54', 'S4-55', 'S4-28', 'S4-29', 'S4-30', 'S4-31', 'S4-17', 'S4-18'];
    if (!spec || !route || own.includes(id)) continue;
    await look(t, id, route.replace(':id', 'sample'), spec.title, "document.querySelector('#main table')", 600);
    check(
      id + ': it lists its tools',
      (await rows(t, '#main section:first-of-type tbody tr')) >= 1 || (await t.text('#main')).includes('does not open any tool'),
    );
  }

  // ---- S3-02 first run
  await look(t, 'S3-02', '/welcome', 'Your first ten minutes', "document.querySelector('#main h1')");
  check(
    'S3-02: three steps, and what is already set',
    (await t.text('#main')).includes('Choose your privacy') && (await t.text('#main')).includes('Originals kept'),
  );
  await page.click('Continue to Home');
  await page.until("location.pathname === '/app/home'", 'Home', 4000);
  check('S3-02: Continue goes to Home', true);

  // ---- S10-14 Who can look (the owner)
  await look(t, 'S10-14', '/app/space/who-can-look', 'Who can look', "document.querySelector('#main table')");
  check(
    'S10-14: the people with access are listed and the owner is marked You',
    (await rows(t)) >= 4 && (await t.text('#main tbody')).includes('You'),
  );
  check('S10-14: the kinds of person are described', (await t.text('#main')).includes('What each kind of person can do'));
  await page.click('Invite someone');
  await type(t, 'form[aria-label="Invite someone"] input[type=email]', 'cousin.test@example.test');
  await page.click('Make the invitation');
  await page.until("document.body.innerText.includes('/invite/')", 'the invitation link', 6000);
  check('S10-14: an invitation gives a link to hand over', true);
  await page.until(
    "[...document.querySelectorAll('#main tbody tr')].some((r) => r.innerText.includes('Invited'))",
    'the invited row',
    5000,
  );
  check('S10-14: the invited person is listed as invited', true);
  const priv = "document.querySelector('#privacy-title').parentElement.querySelector('input[role=switch]')";
  const privWas = await page.eval<boolean>(`${priv}.checked`);
  await page.eval(`${priv}.click()`);
  await page.until(`${priv}.checked !== ${privWas}`, 'the privacy switch', 4000);
  check('S10-14: the privacy switch saves', (await page.eval<boolean>(`${priv}.checked`)) !== privWas);
  await page.eval(`${priv}.click()`);

  // Signing out and in again, and asking the server what a viewer may not open, make 401 and 403 answers on purpose: everything before this point must be clean.
  // The wrong-password check on Settings makes one 401 on purpose.
  check(
    'no errors in the console and no refused calls up to here',
    t.noise('401 (Unauthorized)').length === 0,
    JSON.stringify(t.noise('401 (Unauthorized)')).slice(0, 400),
  );

  // ---- S10-15 asking for access (a viewer), answered by the owner
  await as(t, 'nora.walsh@walsh.example.test');
  const item = await page.eval<number>(`(async () => {
    const list = await (await fetch('/api/features')).json();
    for (const f of list.features.filter((x) => x.level === 'Hidden')) {
      const r = await fetch('/api/features/' + f.no);
      if (r.status === 403 && (await r.json()).can_request) return f.no;
    }
    return 0;
  })()`);
  check('S10-15: a viewer has something that is not open but can be asked for', item > 0, String(item));
  await look(
    t,
    'S10-15',
    `/app/request-access/${item}`,
    'When something is not open to you',
    'document.querySelector(\'form[aria-label="Ask for access"]\')',
  );
  check(
    'S10-15: it says who decides and what would be given',
    (await t.text('#main')).includes('decides who can open this') && (await t.text('#main')).includes('View only'),
  );
  await type(t, 'form[aria-label="Ask for access"] textarea', 'I am helping to check the tapes.');
  await page.eval('document.querySelector(\'form[aria-label="Ask for access"] button[type=submit]\').click()');
  await page.until("document.body.innerText.includes('Waiting for')", 'the waiting state', 6000);
  check('S10-15: after asking it says it is waiting, and offers Cancel', (await t.text('#main')).includes('Cancel my request'));
  await wait(500);
  await page.shot(join(SHOTS, 'S10-15-sent-1440.png'));
  await as(t, 'sam.okafor@walsh.example.test');
  await t.open('/app/space/who-can-look', 1440, 900, "document.querySelector('#main table')");
  await page.until("document.body.innerText.includes('Nora Walsh asked to open')", 'the request card', 5000);
  check('S10-15: the owner sees who asked, and for what', true);
  await page.click('Let them look');
  await page.until("!document.body.innerText.includes('Nora Walsh asked to open')", 'the answer', 5000);
  check('S10-15: the owner can say yes, and the card goes', true);
  await as(t, 'nora.walsh@walsh.example.test');
  await t.open(`/app/request-access/${item}`, 1440, 900, "document.querySelector('#main h2')");
  check(
    'S10-15: after the yes the viewer is told it is open to them',
    (await t.text('#main')).includes('is open to you'),
    (await t.text('#main')).slice(0, 200),
  );

  check(
    'no other errors in the console or refused calls after that',
    t.noise('401 (Unauthorized)', '403 (Forbidden)', '403 /api/features/').length === 0,
    JSON.stringify(t.noise('401 (Unauthorized)', '403 (Forbidden)', '403 /api/features/')).slice(0, 400),
  );
});
