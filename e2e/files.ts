// Documents, Photos, Videos and Audio (S4-03, S4-09, S4-05, S4-06 list screens) in a real browser: the counts, the three ways to look at them, search,
// opening a file, the phone. Saves pictures to evidence/screens/individual.
// It starts its own copy of the app on port 8101 with a fresh sample database.
// Run:  node --env-file=.local/env e2e/files.ts        (the app must be built first: npm run build)
import { scenario, wait } from './harness.ts';

const READY =
  "document.querySelector('#page-title') && document.querySelector('[role=group][aria-label=\"Show as\"]') && !document.querySelector('[aria-busy=true]')";
const pressed =
  "[...document.querySelectorAll('[role=group][aria-label=\"Show as\"] button')].find((b) => b.getAttribute('aria-pressed') === 'true')?.innerText.trim() ?? ''";

await scenario({ name: 'files', port: 8101, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');
  const AREAS = [
    ['/app/library', 'Documents', '12 documents', 'Grid', 'S4-03'],
    ['/app/photos', 'Photos & albums', '48 photos', 'Thumbnails', 'S4-09'],
    ['/app/videos', 'Videos', '3 films', 'Grid', 'S4-05'],
    ['/app/audio', 'Audio', '5 recordings', 'Grid', 'S4-06'],
    ['/app/tree?view=list', 'Family tree', '23 people', 'Grid', 'S4-07'],
  ] as const;
  for (const [path, title, count, first, board] of AREAS) {
    await t.open(path, 1440, 900, READY);
    check(
      `${title}: one heading`,
      (await t.text('h1')) === title && (await page.eval<number>("document.querySelectorAll('h1').length")) === 1,
      await t.text('h1'),
    );
    check(`${title}: says "${count}"`, (await page.text()).includes(count));
    check(`${title}: opens as ${first}`, (await page.eval<string>(pressed)) === first);
    const n = await page.eval<number>("document.querySelectorAll('main ul[aria-label] li, #root ul[aria-label] li').length");
    check(`${title}: one tile for each`, n === Number(count.split(' ')[0]), String(n));
    const bad = await t.a11y();
    check(`${title}: every control and picture has a name`, bad.length === 0, bad.slice(0, 3).join('; '));
    check(`${title}: nothing runs off the side at 1440`, await t.fits());
    await wait(900);
    await t.shot(`${board}-list-1440.png`);
  }

  // Photos: the table, sorting, search, open
  await t.open('/app/photos?view=table', 1440, 900, READY);
  check('Photos: the table lists every photo', (await page.eval<number>('document.querySelectorAll("tbody tr").length')) === 48);
  await page.click('Name');
  const first = await t.text('tbody tr td:not([class*=tick])');
  await page.click('Name');
  const last = await t.text('tbody tr td:not([class*=tick])');
  check('Photos: Name sorts both ways', first !== last && first.length > 0, `${first} / ${last}`);
  await t.shot('S4-09-table-1440.png');
  const word = first.trim();
  await page.eval(
    `(() => { const i = document.querySelector('input[aria-label^="Search photos"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(word)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
  await wait(400);
  const left = await page.eval<number>('document.querySelectorAll("tbody tr").length');
  check('Photos: the search keeps only the matches', left >= 1 && left < 48, String(left));
  await page.eval("document.querySelector('tbody tr button[aria-label^=Open]').click()");
  await page.until("location.pathname.startsWith('/app/files/')", 'the file page', 6000);
  check("Photos: Open goes to the photo's own page", /^\/app\/files\/[\w-]+$/.test(await page.eval<string>('location.pathname')));

  // Documents in the other views
  await t.open('/app/library?view=thumbs', 1440, 900, READY);
  check(
    'Documents: Thumbnails shows 12 tiles',
    (await page.eval<number>("document.querySelectorAll('ul[aria-label=Documents] li').length")) === 12,
  );
  await t.shot('S4-03-thumbs-1440.png');

  // Timelines: a table by default, oldest first, opens the person
  await t.open('/app/history', 1440, 900, READY);
  check('Timelines: one heading, opens as a table', (await t.text('h1')) === 'Timelines' && (await page.eval<string>(pressed)) === 'Table');
  const rows = await page.eval<number>('document.querySelectorAll("tbody tr").length');
  check(
    'Timelines: every event is a row and the heading counts them',
    rows > 0 && (await page.text()).includes(`${rows} events`),
    String(rows),
  );
  const years = await page.eval<number[]>('[...document.querySelectorAll("tbody tr")].map((r) => Number(r.children[0].innerText))');
  check(
    'Timelines: oldest first',
    years.every((y, i) => i === 0 || (years[i - 1] ?? 0) <= y),
    years.join(','),
  );
  await page.click('Grid');
  await page.until("document.querySelectorAll('ul[aria-label=Events] li').length > 0", 'event cards', 3000);
  check(
    'Timelines: Grid shows a card for each',
    (await page.eval<number>("document.querySelectorAll('ul[aria-label=Events] li').length")) === rows,
  );
  await wait(900);
  await t.shot('S4-10-list-1440.png');
  await page.eval("document.querySelector('ul[aria-label=Events] li button[aria-label^=Open]').click()");
  await page.until("location.pathname.startsWith('/app/people/')", 'the person page', 6000);
  check('Timelines: Open goes to the person', true);

  // the phone
  // a list look in the address (?view=grid) also opens the Family tree on its list
  for (const path of [...AREAS.map((a) => a[0].split('?')[0] ?? a[0]), '/app/history']) {
    for (const v of ['grid', 'thumbs', 'table']) {
      await t.open(`${path}?view=${v}`, 390, 844, READY);
      check(`${path} at 390 in ${v}: nothing runs off the side`, await t.fits());
    }
  }
  await t.open('/app/photos?view=thumbs', 390, 844, READY);
  await t.shot('S4-09-list-390.png');
  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 300));
});
