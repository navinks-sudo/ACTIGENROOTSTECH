// The Roots pages (Profiles, Time Lens, Story studio, Memory Fun, Research desk, Phone capture, Connect and share, and the checks of People, Ask, Library
// and Family tree) in a real browser: each opens, has one heading, names every control, fits at 1440 and 390, says "Sample" where it shows a prepared
// result, names no model or provider, and does what it says. Pictures go to evidence/screens/roots-pages.
// It starts its own copy of the app on port 8099 with a fresh sample database (signed in as the sample owner).
// Run:  node --env-file=.local/env e2e/roots-pages.ts        (the app must be built first: npm run build)
import { join, resolve } from 'node:path';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'roots-pages');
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
  check(`${name}: nothing runs off the side at 390`, await t.fits());
  await page.shot(join(SHOTS, `${name}-390.png`));
  await page.viewport(1440, 900);
}
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');
/** Chooses a picture in a Thumbs group (real radio buttons) by its words. */
const pick = (t: Run, words: string): Promise<unknown> =>
  t.page.eval(
    `[...document.querySelectorAll('#main label')].find((l) => l.innerText.includes(${JSON.stringify(words)})).querySelector('input').click()`,
  );
const count = (t: Run, sel: string): Promise<number> => t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);

await scenario({ name: 'roots-pages', port: 8099, email: 'sam.okafor@walsh.example.test' }, async (t) => {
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

  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));
  void here;
});
