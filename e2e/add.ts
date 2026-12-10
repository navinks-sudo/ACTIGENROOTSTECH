// Add anything (S4-02) in a real browser: the drop area, a real file from the chooser with its own progress and steps, a refused file with its plain
// reason, two files at once, reduced motion and the phone. Saves pictures to evidence/screens/individual.
// It starts its own copy of the app on port 8098 with a fresh sample database.
// Run:  node --env-file=.local/env e2e/add.ts        (the app must be built first: npm run build)
import { picture, refused } from './fixtures.ts';
import { scenario, wait } from './harness.ts';

const READY = "document.querySelector('#page-title') && document.querySelector('section[aria-label=\"Add files\"]')";
const CHOOSE = 'input[type=file][aria-label="Choose files"]';

await scenario({ name: 'add', port: 8098, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await t.open('/app/add', 1440, 900, READY);
  check(
    'one heading, Add anything',
    (await t.text('h1')) === 'Add anything' && (await page.eval<number>("document.querySelectorAll('h1').length")) === 1,
  );
  const body = await page.text();
  check('it says what can be added', body.includes('Photos, letters, tapes, films'));
  check(
    'Drop files here, Choose files and the phone camera are there',
    ['Drop files here', 'Choose files', 'Use my phone camera'].every((w) => body.includes(w)),
  );
  check('the credits are shown', /\d+ credits/.test(body));
  check('the card says what happens to a file', body.includes('Added and saved safely') && body.includes('Reading the writing'));
  check(
    'every step but the first says Not connected',
    ((await t.text('section[aria-labelledby=file-title] ol')).match(/Not connected/g) ?? []).length === 4,
  );
  check('nothing runs off the side at 1440', await t.fits());
  const names = await t.a11y();
  check('every control and picture has a name, no duplicate ids', names.length === 0, names.join('; '));
  await t.move(5, 5);
  await t.shot('S4-02-1440.png');

  // the line draws round the drop area when the pointer is over it
  const drop = await t.box('section[aria-label="Add files"]');
  await t.move(drop.x + drop.w / 2, drop.y + 40);
  await wait(1500);
  const rim = await page.eval<string>(
    'getComputedStyle(document.querySelector(\'section[aria-label="Add files"] rect\')).strokeDashoffset',
  );
  check('the line round the drop area draws itself on hover', parseFloat(rim) === 0, rim);
  await t.move(5, 5);

  // a real picture, and a refused file, chosen together
  await page.setFiles(CHOOSE, [picture(t.dir), refused(t.dir)]);
  await page.until("document.querySelectorAll('section[aria-labelledby=files-title] li').length === 2", 'two rows', 5000);
  check('two files are listed', (await t.text('section[aria-labelledby=files-title] h2')) === '2 files');
  await page.until("document.querySelector('section[aria-labelledby=files-title] [role=alert]')", 'the reason', 8000);
  const why = await t.text('section[aria-labelledby=files-title] [role=alert]');
  check('a refused file says why in plain words', why.length > 25 && !/415|exception/i.test(why), why);
  await page.until('document.querySelector(\'section[aria-labelledby=files-title] a[href^="/app/files/"]\')', 'the saved file', 8000);
  const row = await t.text('section[aria-labelledby=files-title] li');
  check('the picture is saved and says how', row.includes('Added') && /Saved safely/.test(row), row.replace(/\n/g, ' '));
  const link = await page.eval<string>(
    "document.querySelector('section[aria-labelledby=files-title] a[href^=\"/app/files/\"]').getAttribute('href')",
  );
  check('Open goes to the saved file', /^\/app\/files\/[\w-]+$/.test(link), link);
  await page.click('home-test-picture.png');
  check(
    'choosing a file shows the picture the person chose, in the card',
    await page.eval<boolean>("Boolean(document.querySelector('section[aria-labelledby=file-title] img[src^=blob]'))"),
  );
  await t.shot('S4-02-added-1440.png');
  await page.click('not-allowed.exe');
  await wait(300);
  check('choosing the refused file shows its reason in the card', /Stopped/.test(await t.text('section[aria-labelledby=file-title] ol')));
  await page.click('Clear finished');
  await page.until("!document.querySelector('section[aria-labelledby=files-title]')", 'the list to clear', 3000);
  check('Clear finished empties the list', true);

  // reduced motion: the line is drawn without waiting
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await t.open('/app/add', 1440, 900, READY);
  const d2 = await t.box('section[aria-label="Add files"]');
  await t.move(d2.x + d2.w / 2, d2.y + 40);
  await wait(200);
  const rim2 = await page.eval<string>(
    'getComputedStyle(document.querySelector(\'section[aria-label="Add files"] rect\')).strokeDashoffset',
  );
  check('with reduced motion the line is there at once', parseFloat(rim2) === 0, rim2);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // the phone
  await t.open('/app/add', 390, 844, READY);
  check('nothing runs off the side at 390', await t.fits());
  const phone = await page.text();
  check('the phone shows the drop area and the card', phone.includes('Choose files') && phone.includes('Added and saved safely'));
  await page.setFiles(CHOOSE, [picture(t.dir, 'phone-test-picture.png')]);
  await page.until('document.querySelector(\'section[aria-labelledby=files-title] a[href^="/app/files/"]\')', 'the saved file', 8000);
  check('nothing runs off the side at 390 with a file added', await t.fits());
  await t.shot('S4-02-390.png');
  check('no errors in the console and no refused calls', t.noise('415').length === 0, JSON.stringify(t.noise('415')).slice(0, 300));
});
