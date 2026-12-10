// The three ways to show a list (Grid, Thumbnails, Table) in a real browser, on the kit page: the switch and its keyboard, the choice remembered and put in
// the address, sorting, selection, opening, the hover caption, the empty and loading states, reduced motion and the phone. Saves pictures to evidence/screens/individual.
// It starts its own copy of the app on port 8099 with a fresh sample database.
// Run:  node --env-file=.local/env e2e/views.ts        (the app must be built first: npm run build)
import { scenario, wait, type Run } from './harness.ts';

const READY = "document.querySelector('#views') && document.querySelector('[role=group][aria-label=\"Show as\"]')";
const pressed = (): string =>
  "[...document.querySelectorAll('[role=group][aria-label=\"Show as\"] button')].find((b) => b.getAttribute('aria-pressed') === 'true')?.innerText.trim() ?? ''";

const look = async (t: Run, name: string): Promise<void> => {
  await t.page.eval("document.querySelector('#views').scrollIntoView()");
  await wait(800);
  await t.shot(name);
};

await scenario({ name: 'views', port: 8099, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');
  await t.open('/dev/kit', 1440, 900, READY);
  const names = await page.eval<string[]>(
    '[...document.querySelectorAll(\'[role=group][aria-label="Show as"] button\')].map((b) => b.innerText.trim())',
  );
  check('three buttons: Grid, Thumbnails, Table', names.join(',') === 'Grid,Thumbnails,Table', names.join(','));
  check('Grid is pressed to begin with', (await page.eval<string>(pressed())) === 'Grid');
  check(
    'the grid shows 14 cards, each with a name',
    (await page.eval<number>("document.querySelectorAll('#views ul[aria-label] li').length")) === 14,
  );
  await page.eval("document.querySelector('#views').scrollIntoView()");
  await wait(900);
  await t.shot('views-grid-1440.png');

  // the keyboard
  await page.eval('document.querySelector(\'[role=group][aria-label="Show as"] button\').focus()');
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await wait(400);
  check(
    'the right arrow moves to Thumbnails and focuses it',
    (await page.eval<string>(pressed())) === 'Thumbnails' &&
      (await page.eval<string>('document.activeElement.innerText.trim()')) === 'Thumbnails',
  );
  check('the address now says ?view=thumbs', (await page.eval<string>('location.search')).includes('view=thumbs'));
  const hidden = await page.eval<string>("getComputedStyle(document.querySelector('#views li span:last-child')).transform");
  check(
    'a thumbnail caption waits below the tile until the pointer comes',
    /matrix/.test(hidden) && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(hidden),
    hidden,
  );
  const tile = await t.box('#views ul[aria-label] li', 1);
  await t.move(tile.x + tile.w / 2, tile.y + tile.h / 2);
  await wait(700);
  const shown = await page.eval<string>(
    "getComputedStyle(document.querySelectorAll('#views ul[aria-label] li')[1].querySelector('span:last-child')).transform",
  );
  check('the caption slides up on hover', shown === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(shown), shown);
  await look(t, 'views-thumbs-1440.png');
  await t.move(5, 5);

  // Table
  await page.click('Table');
  await page.until("document.querySelector('#views table')", 'the table', 3000);
  check(
    'the table has a caption, column headers and 14 rows',
    (await page.eval<number>("document.querySelectorAll('#views tbody tr').length")) === 14 &&
      (await t.text('#views caption')) === 'Made-up files',
  );
  await page.click('Name');
  const asc = await t.text('#views tbody tr td:nth-child(2)');
  check(
    'a click on Name sorts it A to Z and says so',
    asc === 'Birthday reel' &&
      (await page.eval<string>("document.querySelector('#views th[aria-sort=ascending]')?.innerText.trim() ?? ''")) === 'Name',
    asc,
  );
  await page.click('Name');
  check('a second click sorts Z to A', (await t.text('#views tbody tr td:nth-child(2)')) === 'Wedding day');
  await page.click('Year');
  const years = await page.eval<string[]>("[...document.querySelectorAll('#views tbody tr')].map((r) => r.children[3].innerText.trim())");
  check('a column with an empty value puts it last', years.at(-1) === 'No date', years.join(','));
  // selection
  await page.eval("document.querySelector('#views thead input[type=checkbox]').click()");
  check('Select all ticks every row and counts them', (await t.text('#views')).includes('14 selected'));
  await page.eval("document.querySelectorAll('#views tbody input[type=checkbox]')[0].click()");
  check('one tick off leaves 13', (await t.text('#views')).includes('13 selected'));
  // open
  await page.eval("document.querySelectorAll('#views tbody tr')[2].querySelector('button[aria-label^=Open]').click()");
  check('Open reports which item', /^Opened /.test(await t.text('#views [role=status]')));
  await look(t, 'views-table-1440.png');

  // remembered
  await t.open('/dev/kit', 1440, 900, READY);
  check('after leaving, the same screen opens as the table (remembered)', (await page.eval<string>(pressed())) === 'Table');
  await t.open('/dev/kit?view=grid', 1440, 900, READY);
  check('the address wins over what is remembered', (await page.eval<string>(pressed())) === 'Grid');
  await page.click('Show the empty state');
  check('the empty state says so in words', (await t.text('#views')).includes('No files match'));
  await page.click('Show items');
  await page.click('Show the loading state');
  check('the loading state is marked busy', await page.eval<boolean>("Boolean(document.querySelector('#views [aria-busy=true]'))"));
  await page.click('Stop loading');

  // names and ids
  const bad = await t.a11y();
  check('every control has a name, no duplicate ids', bad.length === 0, bad.join('; '));

  // reduced motion
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await t.open('/dev/kit?view=grid', 1440, 900, READY);
  const dur = await page.eval<string>("getComputedStyle(document.querySelector('#views ul[aria-label] li')).animationDuration");
  check('with reduced motion the tiles arrive at once', parseFloat(dur) === 0, dur);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // the phone
  for (const v of ['grid', 'thumbs', 'table']) {
    await t.open(`/dev/kit?view=${v}`, 390, 844, READY);
    check(`nothing runs off the side at 390 in ${v}`, await t.fits());
    await page.eval("document.querySelector('#views').scrollIntoView()");
    await wait(700);
    if (v === 'table') await t.shot('views-table-390.png');
  }
  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 300));
});
