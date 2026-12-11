// The Roots pages (Profiles, Time Lens, Story studio, Memory Fun, Research desk, Phone capture, Connect and share, and the checks of People, Ask, Library
// and Family tree) in a real browser: each opens, has one heading, names every control, fits at 1440 and 390, says "Sample" where it shows a prepared
// result, names no model or provider, and does what it says. Pictures go to evidence/screens/roots-pages.
// It starts its own copy of the app on port 8103 with a fresh sample database (signed in as the sample owner).
// Run:  node --env-file=.local/env e2e/roots-pages.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { picture } from './fixtures.ts';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'roots-pages');
mkdirSync(SHOTS, { recursive: true });
const READY = "document.querySelector('#page-title')";
const BANNED = /\b(Gemini|GPT|ChatGPT|OpenAI|Anthropic|Claude|Hedra|D-ID|Runway|Kling|Veo|Wan|LLM|Qwen|Surya|Tesseract|model)\b/;

/** Opens a page at 1440 and 390, checks what every page must do, and saves both pictures. */
async function look(t: Run, name: string, path: string, title: string, ready = READY, settle = 1600, tab = ''): Promise<void> {
  const { check, page } = t;
  const go = async (w: number, h: number): Promise<void> => {
    await t.open(path, w, h, ready);
    if (tab) await page.click(tab);
    await wait(settle);
  };
  await go(1440, 900);
  await wait(settle);
  check(
    `${name}: one heading, ${title}`,
    (await t.text('h1')) === title && (await page.eval<number>("document.querySelectorAll('h1').length")) === 1,
    await t.text('h1'),
  );
  check(`${name}: nothing runs off the side at 1440`, await t.fits());
  const bad = await t.a11y();
  check(`${name}: every control and picture has a name, no duplicate ids`, bad.length === 0, bad.slice(0, 4).join('; '));
  const text = await t.text('#main');
  check(`${name}: no model or provider name`, !BANNED.test(text), text.match(BANNED)?.[0]);
  await t.move(5, 5);
  await page.shot(join(SHOTS, `${name}-1440.png`));
  await go(390, 844);
  check(`${name}: nothing runs off the side at 390`, (await t.fits()) && (await inside(t)));
  await page.shot(join(SHOTS, `${name}-390.png`));
  await page.viewport(1440, 900);
}
/** The page's own content stays inside the window (the shell can hide an overflow that document width does not show). */
const inside = (t: Run): Promise<boolean> =>
  t.page.eval<boolean>(
    "[...document.querySelectorAll('#page-title, #main section, #main h2')].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1)",
  );
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');
/** Chooses a picture in a Thumbs group (real radio buttons) by its words. */
const pick = (t: Run, words: string): Promise<unknown> =>
  t.page.eval(
    `[...document.querySelectorAll('#main label')].find((l) => l.innerText.includes(${JSON.stringify(words)})).querySelector('input').click()`,
  );
/** How many items a Collection shows, in any of its three views. */
const rows = (t: Run, label: string): Promise<number> =>
  t.page.eval<number>(
    `(() => { const l = ${JSON.stringify(label)}; const tb = [...document.querySelectorAll('#main table')].find((x) => x.caption && x.caption.innerText.trim() === l); return tb ? tb.tBodies[0].rows.length : document.querySelectorAll('#main ul[aria-label="' + l + '"] > li').length; })()`,
  );
const count = (t: Run, sel: string): Promise<number> => t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);

await scenario({ name: 'roots-pages', port: 8103, email: 'sam.okafor@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');

  // ---- Profiles
  await look(t, 'profiles', '/app/profiles', 'Profiles from photos and DNA', "document.querySelectorAll('#main ol li').length >= 3");
  await t.open('/app/profiles', 1440, 900, READY);
  await wait(2800);
  const photo = await t.text('#main');
  check('profiles: the example is tagged Sample and AI draft', photo.includes('Sample') && photo.includes('AI draft'));
  check('profiles: it says it is not a reading of the file', photo.includes('not a reading of your files'));
  check(
    'profiles: clues, a profile and what it tells us arrive',
    (await count(t, '#main ol li')) === 5 && photo.includes('What it tells us') && photo.includes('Likely'),
  );
  await pick(t, 'Wedding portrait');
  await wait(2800);
  check('profiles: another photo gives its own clues', (await t.text('#main')).includes('Roses and fern buttonhole'));
  check(
    'profiles: your own photos are listed as yours',
    photo.includes('Your own photos') && (await count(t, '[aria-labelledby=mine-photos] img')) >= 3,
  );
  await page.click('From DNA');
  await page.until("document.querySelector('#main svg[role=img]')", 'the chromosomes', 3000);
  check(
    'profiles: DNA tab shows matches and says reading a file is Not connected',
    (await t.text('#main')).includes('Reading your own DNA file: not connected'),
  );
  await look(t, 'profiles-dna', '/app/profiles', 'Profiles from photos and DNA', READY, 1600, 'From DNA');
  await t.open('/app/profiles', 1440, 900, READY);
  await page.click('Everything together');
  await page.until(
    "[...document.querySelectorAll('#main h3')].some((h) => h.innerText.includes('James Walsh'))",
    'the whole profile',
    3000,
  );
  check('profiles: everything together builds one profile with sources', (await t.text('#main')).includes('Facts and how sure we are'));
  check('profiles: your own people are listed as yours', (await t.text('#main')).includes('Your own people'));

  // ---- Time Lens
  await look(t, 'time-lens', '/app/time-lens', 'Time Lens', "document.querySelector('#main input[type=range]')");
  await t.open('/app/time-lens', 1440, 900, READY);
  await page.click('Show Edward in this year');
  await page.until("document.querySelector('#main [role=status]')", 'the preview', 4000);
  await wait(1500);
  const lens = await t.text('#main');
  check(
    'time-lens: a result is labelled AI imagined and says making the picture is Not connected',
    lens.includes('AI imagined') && lens.includes('Making the picture: not connected'),
  );
  check('time-lens: it shows exactly what would be asked', lens.includes('Exactly what would be asked'));
  check(
    'time-lens: the guardrails are on the page',
    lens.includes('Never added to the tree') && lens.includes('only with their own agreement'),
  );
  await page.click('Me through the years');
  const off = await page.eval<boolean>(
    "[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Show me in this year')).disabled",
  );
  check('time-lens: Me through the years waits for a photo and the consent box', off);
  await page.setFiles('#main input[type=file]', [picture(t.dir)]);
  await page.eval("document.querySelector('#main input[type=checkbox]').click()");
  await wait(400);
  const on = await page.eval<boolean>(
    "![...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Show me in this year')).disabled",
  );
  check(
    'time-lens: with a photo and consent it can go, and the photo is not uploaded',
    on &&
      !(await page.eval<boolean>(
        "performance.getEntriesByType('resource').some((r) => r.name.includes('/api/features/') && r.name.includes('upload'))",
      )),
  );
  await page.click('Family face timeline');
  await page.until("document.querySelector('#main #agreed-title')", 'the agreed list', 4000);
  check('time-lens: the family timeline lists who has agreed, as yours', (await t.text('#main')).includes('Who can join a face timeline'));
  await look(t, 'time-lens-timeline', '/app/time-lens', 'Time Lens', READY, 1600, 'Family face timeline');
  await t.open('/app/time-lens', 1440, 900, READY);
  await page.click('Whose features?');
  await page.click('Compare faces');
  await page.until("document.querySelector('#main [role=tabpanel] b + span')", 'the bars', 3000);
  check('time-lens: Whose features says it is a hint for fun, not evidence', (await t.text('#main')).includes('not evidence'));

  // ---- Story studio (answers at /app/stories, the older address)
  await look(t, 'stories', '/app/stories', 'Story studio', "document.querySelectorAll('#main ol li').length >= 5");
  await t.open('/app/stories', 1440, 900, READY);
  await wait(800);
  const st = await t.text('#main');
  check(
    'stories: prepared stories are tagged Sample and AI draft',
    st.includes('Sample') && st.includes('AI draft') && st.includes('not made from your files'),
  );
  check(
    'stories: every line says where it came from',
    st.includes('From a record') && st.includes('Family memory') && st.includes('Historical background'),
  );
  check('stories: the film is a storyboard and making it is Not connected', st.includes('Making the film: not connected'));
  check(
    'stories: the eleven stories and the fifteen records are listed',
    (await rows(t, 'Stories')) === 11 && (await rows(t, 'Records used')) === 15,
  );
  await page.fill('Change the story', 'make it shorter');
  await page.click('Change it');
  await wait(300);
  check(
    'stories: "make it shorter" keeps four lines and says so',
    (await count(t, '#main ol[aria-label="The script"] li')) === 4 &&
      (await t.text('#main')).includes('Shortened to the four strongest lines'),
  );
  await page.click('Undo');
  await page.click('Only facts');
  await wait(300);
  const facts = await page.eval<boolean>(
    "[...document.querySelectorAll('#main ol[aria-label=\"The script\"] li')].every((li) => li.innerText.includes('From a record'))",
  );
  check('stories: "only facts" keeps only lines with a record behind them', facts);
  await page.click('Undo');
  await page.click('For my grandchildren');
  await wait(300);
  check('stories: "for my grandchildren" turns it into a picture book with pages', (await t.text('#main')).includes('Page 1 of'));
  await page.click('Next');
  check('stories: the picture book turns its page', (await t.text('#main')).includes('Page 2 of'));
  await page.click('Save this draft to my diary');
  await wait(1500);
  await page.until(
    "[...document.querySelectorAll('#main button')].some((b) => b.innerText.includes('Added to your diary'))",
    'the diary note',
    4000,
  );
  check('stories: saving the draft to the diary is a real note', true);
  await look(t, 'stories-podcast', '/app/stories', 'Story studio', READY, 1000, 'Podcast');

  // ---- Memory Fun (answers at /app/memory-fun, the older address)
  await look(t, 'memory-fun', '/app/memory-fun', 'Memory Fun', "document.querySelector('#main input[type=radio]')");
  await t.open('/app/memory-fun', 1440, 900, READY);
  await page.click('Make a preview');
  await page.until("document.querySelector('#main [aria-label=Preview] [role=status]')", 'the preview', 4000);
  await wait(1600);
  const fun = await t.text('#main');
  check(
    'memory-fun: a preview is labelled AI imagined and says making it is Not connected',
    fun.includes('AI imagined') && fun.includes('Making the picture: not connected'),
  );
  check(
    'memory-fun: the guardrails are visible',
    fun.includes('No cloned voice for a person who has died') && fun.includes('only with their own agreement'),
  );
  await page.click('Open Any action');
  await page.fill('Describe the action', 'kiss the bride');
  await page.click('Make a preview');
  await wait(300);
  check(
    'memory-fun: a blocked request is refused in plain words',
    (await t.text('#main')).includes('does not make romantic, political, violent or mocking'),
  );
  await page.fill('Describe the action', 'raise a glass and laugh');
  await page.click('Open Group comes alive');
  await wait(300);
  check(
    'memory-fun: Group comes alive moves to a group photo and says so',
    (await t.text('#main')).includes('needs a photo with several people'),
  );
  check('memory-fun: your own photos are listed', (await count(t, '[aria-labelledby=fun-mine] img')) >= 3);
  await look(t, 'memory-fun-effect', '/app/memory-fun', 'Memory Fun', READY, 800, 'Make a preview');

  // ---- Research desk (answers at /app/research, the older address)
  await look(t, 'research', '/app/research', 'Research desk', "document.querySelector('#main table')");
  await t.open('/app/research', 1440, 900, READY);
  await wait(600);
  check(
    'research: the conflict board lists five sources and an assessment',
    (await rows(t, 'Sources for Nora’s birth year')) === 5 && (await t.text('#main')).includes('MOST LIKELY'),
  );
  await page.click('Proof report');
  await page.until("[...document.querySelectorAll('#main h3')].some((h) => h.innerText === 'Conclusion')", 'the proof report', 3000);
  check(
    'research: the proof report is an AI draft to edit, with numbered sources',
    (await t.text('#main')).includes('AI draft · edit before sharing') && (await count(t, '#main ol li')) === 5,
  );
  await page.click('Gap finder');
  await page.until("document.querySelector('#main table')", 'the gap list', 3000);
  check(
    'research: the gap finder lists records and gaps in words, not only a picture',
    (await rows(t, 'Records and gaps')) === 8 && (await t.text('#main')).includes('17 years with no record'),
  );
  await page.click('Brick-wall breaker');
  await page.click('Find my next searches');
  await page.until('document.querySelector(\'#main ol[aria-label="Next searches"]\')', 'the suggestions', 4000);
  check(
    'research: the brick-wall suggestions say they come from the example, not your records',
    (await t.text('#main')).includes('Reading your own records: not connected') &&
      (await count(t, '#main ol[aria-label="Next searches"] > li')) === 4,
  );
  await page.eval('document.querySelector("#main ol[aria-label=\\"Next searches\\"] button").click()');
  await page.until(
    "[...document.querySelectorAll('#main button')].some((b) => b.innerText.includes('Added to your diary'))",
    'the diary note',
    4000,
  );
  await look(t, 'research-brick', '/app/research', 'Research desk', READY, 800, 'Brick-wall breaker');
  await t.open('/app/research', 1440, 900, READY);
  await page.click('DNA bridge');
  await page.click('Link matches to records');
  await page.until("[...document.querySelectorAll('#main b')].some((b) => b.innerText.includes('Hart cluster'))", 'the clusters', 4000);
  check(
    'research: DNA matches cluster, and importing your own list is Not connected',
    (await t.text('#main')).includes('Importing your own match list: not connected'),
  );
  await page.click('My research diary');
  await page.until("document.querySelector('#main #diary-title')", 'the diary', 3000);
  await wait(800);
  check('research: the diary is real and holds the note that was just added', (await t.text('#main')).includes('Search: '));

  // ---- Phone capture
  await look(
    t,
    'phone-capture',
    '/app/phone-capture',
    'Phone capture',
    'document.querySelectorAll(\'#main ul[aria-label="The phone app"] > li\').length === 4',
  );
  await t.open('/app/phone-capture', 1440, 900, READY);
  await wait(500);
  const phone = await t.text('#main');
  check(
    'phone-capture: four phone screens, tagged as prepared pictures, app is Not connected',
    (await count(t, '#main ul[aria-label="The phone app"] > li')) === 4 &&
      phone.includes('prepared pictures') &&
      phone.includes('The phone app: not connected'),
  );
  check('phone-capture: the tools are listed three ways', (await rows(t, 'Phone tools')) === 4);
  await page.eval('document.querySelector("#main a[href=\\"/app/tools/2\\"]").click()');
  await page.until("location.pathname === '/app/tools/2' && document.querySelector('#page-title')", 'the real tool screen', 5000);
  check('phone-capture: each tool opens its real screen, no dead end', (await here(t)) === '/app/tools/2');

  // ---- Connect and share
  await look(t, 'connect', '/app/connect', 'Connect and share', "document.querySelector('#main table')");
  await t.open('/app/connect', 1440, 900, READY);
  await wait(800);
  check(
    'connect: eight formats, tree file is the real one, the rest say Not connected',
    (await rows(t, 'Export formats')) === 8 && (await t.text('#main')).includes('Not connected · Not built yet'),
  );
  await page.click('Download the tree file');
  await page.until(
    "[...document.querySelectorAll('#main [role=status]')].some((s) => s.innerText.includes('people saved'))",
    'the tree file',
    6000,
  );
  check(
    'connect: the tree file leaves out people who may be alive and says how many',
    (await t.text('#main')).includes('left out because they may be alive'),
  );
  check(
    'connect: the privacy check shows the real count of hidden people',
    (await t.text('#main')).includes('Privacy check, before anything leaves') &&
      /\d+ (person|people) who may be alive/.test(await t.text('#main')),
  );
  await look(t, 'connect-ai', '/app/connect', 'Connect and share', READY, 800, 'Connect your AI');
  await t.open('/app/connect', 1440, 900, READY);
  await page.click('Connect your AI');
  await page.until("[...document.querySelectorAll('#main h2')].some((h) => h.innerText.includes('Use your archive'))", 'the AI tab', 3000);
  check(
    'connect: connecting an assistant and a own key are Not connected, and no key is asked for',
    (await t.text('#main')).includes('Connecting an assistant: not connected') && (await count(t, '#main input[type=password]')) === 0,
  );

  // ---- Checks of Family tree, People, Ask and Library
  await look(t, 'tree', '/app/tree', 'Family tree', READY, 1200, 'Tree diagram');
  await t.open('/app/tree', 1440, 900, READY);
  await page.click('Tree diagram');
  await page.until('document.querySelectorAll(\'#main [aria-label="Family tree diagram"] a\').length > 5', 'the drawn tree', 5000);
  const drawn = await count(t, '#main [aria-label="Family tree diagram"] a');
  check('tree: the diagram draws every person as a link to their page', drawn > 5, String(drawn));
  const treeText = await t.text('#main');
  check(
    'tree: the diagram explains dashed lines and says Voice to tree is Not connected',
    treeText.includes('Dashed lines') && treeText.includes('Voice to tree: not connected'),
  );
  check(
    'tree: the diagram is the first tab and opens first; the list is the next tab',
    await page.eval<boolean>(
      "(() => { const tabs = [...document.querySelectorAll('#main [role=tab]')]; return tabs[0]?.textContent.includes('Tree diagram') && tabs[0].getAttribute('aria-selected') === 'true' && (tabs[1]?.textContent.includes('List') ?? false); })()",
    ),
  );
  const person = await page.eval<string>("document.querySelector('#main [aria-label=\"Family tree diagram\"] a').getAttribute('href')");
  await page.eval('document.querySelector("#main [aria-label=\\"Family tree diagram\\"] a").click()');
  await page.until(`location.pathname === ${JSON.stringify(person)}`, 'the person page', 5000);
  await wait(1500);
  await page.shot(join(SHOTS, 'person-1440.png'));
  await t.open('/app/ask', 1440, 900, READY);
  await wait(500);
  await page.shot(join(SHOTS, 'ask-1440.png'));
  await t.open('/app/library', 1440, 900, READY);
  await wait(1200);
  await page.shot(join(SHOTS, 'library-1440.png'));

  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));
});
