// The record screen (/app/files/:id for an Individual account) in a real browser: the sample postcard with its prepared example and every tab, real saved words
// with a correction, history and a check, the AI lab on a real picture, the export dialog and its four formats, Copy source note, the roles (Owner, Member, Viewer),
// a file the person added themselves (which must say Not connected, never show a made-up reading), dark theme, 1440 and 390. Pictures go to evidence/screens/record.
// It starts its own copy of the app on its own port (8130) with a fresh sample database.
// Run:  SAMPLE_ASSETS=<actigen-screens/assets> E2E_PORT=8130 ACTIGEN_SHOTS=<evidence folder> node --env-file=.local/env e2e/record.ts        (the app must be built first: npm run build)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encode } from './png.ts';
import { scenario, wait, type Run } from './harness.ts';

const BANNED = /\b(Gemini|GPT|ChatGPT|OpenAI|Anthropic|Claude|Hedra|D-ID|Runway|Kling|Veo|Wan|LLM|Qwen|Surya|Tesseract|model)\b/;
const READY = "document.querySelector('h1') && document.querySelector('[role=tablist]')";

/** Handwriting-like thin dark lines on uneven paper, 360 by 240, so the lab has something real to find. */
function paper(dir: string): string {
  const w = 360;
  const h = 240;
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const base = 222 - Math.round((x / w) * 40); // the paper darkens towards the right, like a badly lit scan
      const stroke = y % 20 < 3 && x > 20 && x < w - 20 && (x + y * 3) % 37 > 5;
      const v = stroke ? base - 90 : base;
      px.set([v, v - 4, v - 14, 255], (y * w + x) * 4);
    }
  const file = join(dir, 'lab-test-page.png');
  writeFileSync(file, encode({ w, h, px }));
  return file;
}
function note(dir: string): string {
  const file = join(dir, 'record-test-note.txt');
  writeFileSync(file, 'A short note for the record test.\n');
  return file;
}

const faint = (t: Run): Promise<string[]> =>
  t.page.eval<string[]>(`(() => {
    const num = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const lum = (c) => { const k = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
    const bgOf = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = num(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) b = over(c, b); return b; };
    const out = [];
    for (const el of document.querySelectorAll('#main *, dialog *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (el.closest('[aria-hidden=true], [disabled], svg') || el.offsetParent === null) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || Number(s.opacity) < 1) continue;
      const bg = bgOf(el); const fg = num(s.color); if (!bg || !fg) continue;
      const f = over(fg, bg); const a = lum(f) + 0.05; const b = lum(bg) + 0.05; const ratio = Math.max(a, b) / Math.min(a, b);
      const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (big ? 3 : 4.5)) out.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' "' + el.textContent.trim().slice(0, 24) + '" ' + ratio.toFixed(2));
    }
    return [...new Set(out)].slice(0, 8);
  })()`);

/** Sets a field's value the way a person typing would (React sees a real input event). */
const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
const key = async (t: Run, k: string, vk: number): Promise<void> => {
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: vk });
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: vk });
};
const count = (t: Run, sel: string): Promise<number> => t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const main = (t: Run): Promise<string> => t.text('#main');
const valueNow = (t: Run): Promise<number> =>
  t.page.eval<number>("Number(document.querySelector('[role=slider]').getAttribute('aria-valuenow'))");
const inside = (t: Run): Promise<boolean> =>
  t.page.eval<boolean>(
    "[...document.querySelectorAll('#main h1, #main section, #main h2, #main img, #main [role=slider]')].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1)",
  );
const as = async (t: Run, email: string): Promise<void> => {
  const { page } = t;
  await page.clearSite();
  await page.viewport(1440, 900);
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await type(t, 'input[type=email]', email);
  await type(t, 'input[type=password]', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
};
const fileId = (t: Run, q: string): Promise<string> =>
  t.page.eval<string>(
    `fetch('/api/files?q=' + encodeURIComponent(${JSON.stringify(q)}), { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.files[0]?.id ?? '')`,
  );

await scenario({ name: 'record', port: 8130, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await page
    .send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, false)
    .catch(() => undefined);
  // The page is scrolled to the top (or to the tabs, with `tabs`) so the picture shows what a person would see first.
  const shot = async (name: string, tabs = false): Promise<void> => {
    await page.eval(
      tabs
        ? "document.querySelector('[role=tablist]')?.scrollIntoView()"
        : 'window.scrollTo(0, 0); document.querySelector("#main")?.scrollTo?.(0, 0); document.querySelector(".shell main, main")?.scrollTo?.(0, 0)',
    );
    await wait(200);
    await t.shot(name);
  };

  // ---- The sample postcard, as the Owner
  const pc = await fileId(t, 'Postcard to Mil');
  check('the sample postcard is in the library', pc.length > 10);
  await t.open(`/app/files/${pc}`, 1440, 900, READY);
  await wait(800);
  check(
    'one heading, the file name without its ending',
    (await t.text('h1')) === 'Postcard to Mil' && (await count(t, 'h1')) === 1,
    await t.text('h1'),
  );
  let body = await main(t);
  check(
    'the header has the breadcrumb and the chips of the demonstration',
    ['Papers', 'Handwritten · English', 'Read · 96% agree', 'Sample', 'AI draft · you decide'].every((w) => body.includes(w)) &&
      (await count(t, 'nav[aria-label="You are here"]')) === 1,
  );
  check('Copy source note and Export are there', body.includes('Copy source note') && body.includes('Export'));
  const tabs = await page.eval<string[]>("[...document.querySelectorAll('[role=tab]')].map((x) => x.innerText.trim())");
  check(
    'the five tabs of the demonstration',
    JSON.stringify(tabs) === JSON.stringify(['Words', 'Facts', 'How it was read', 'Restore', 'Explain']),
    tabs.join(','),
  );
  check('the comparison hint is shown', body.includes('Drag the handle to compare the original card with the cleaned copy'));

  // comparison handle by keyboard
  await page.eval("document.querySelector('[role=slider]').focus()");
  const v0 = await valueNow(t);
  await key(t, 'ArrowRight', 39);
  await key(t, 'ArrowRight', 39);
  const v1 = await valueNow(t);
  await key(t, 'ArrowLeft', 37);
  check('the comparison handle moves with the arrow keys', v1 === v0 + 10 && (await valueNow(t)) === v1 - 5, `${v0} ${v1}`);
  await key(t, 'Home', 36);
  check('Home puts the handle at the original', (await valueNow(t)) === 0);
  await key(t, 'End', 35);
  check('End puts it at the cleaned copy', (await valueNow(t)) === 100);
  await page.eval("document.querySelector('[role=slider]').setAttribute('data-x','1')");

  // Words
  check(
    'words: the sample reading says it is a prepared example',
    body.includes('This is a prepared example reading of the sample postcard'),
  );
  check(
    'words: sixteen example lines and the person chips',
    body.includes('Dear Mil.') && body.includes('Hello to everybody.') && body.includes('Ed (E. R. Dependahl)'),
  );
  check('words: two unsure marks are drawn on the picture', (await count(t, '[data-tone=unsure]')) === 2);
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'diss-').click()");
  await wait(300);
  check('words: an unsure word opens its choices', (await main(t)).includes('Keep as written') && (await main(t)).includes('Show as'));
  await page.eval("[...document.querySelectorAll('#main [role=group] button')].find((b) => b.innerText.includes('Show as')).click()");
  await wait(300);
  check('words: the pick is shown in the line', (await main(t)).includes('disappointed'));
  await shot('R4-words-1440.png');

  // real saved words: the sample file's own stub, then a correction
  check(
    'words: the real saved words are listed apart, with a stub from the sample',
    (await main(t)).includes('Words saved for this file') && (await main(t)).includes('Dear'),
  );
  const saved = await page.eval<boolean>(
    "(() => { const ol = document.querySelector('ol[aria-label^=\"The words on page\"]'); const li = ol && ol.querySelector('li'); if (!li) return false; li.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return true; })()",
  );
  check('words: double-clicking a saved line opens it for correction', saved && (await count(t, 'ol li input')) === 1);
  await type(t, 'ol li input', 'Dear Mil, I am well.');
  await page.eval("[...document.querySelectorAll('ol li button')].find((b) => b.innerText.trim() === 'Save').click()");
  await page.until(
    "document.querySelector('ol[aria-label^=\"The words on page\"]')?.innerText.includes('I am well')",
    'the corrected line',
    8000,
  );
  check('words: the correction is saved and shown', true);
  await page.click('Edit all the words');
  await type(t, '#rec-all', 'Dear Mil, I am well and happy.');
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'Save').click()");
  await page.until(
    "document.querySelector('ol[aria-label^=\"The words on page\"]')?.innerText.includes('well and happy')",
    'the second correction',
    8000,
  );
  await page.eval("document.querySelector('details summary').click()");
  await page.until("document.querySelectorAll('details ul li').length >= 2", 'two versions', 8000);
  check(
    'words: every earlier version is kept, and can be put back',
    (await main(t)).includes('I am well.') && (await main(t)).includes('Use this version'),
  );
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Mark as checked')).click()");
  await wait(800);
  check('words: the person who saved cannot also check', (await t.text('body')).includes('second person'));

  // Facts, How it was read, Restore, Explain
  await page.click('Facts');
  await wait(500);
  body = await main(t);
  check(
    'facts: Sample, the six facts and the summary',
    body.includes('Sample') &&
      ['From', 'To', 'Written', 'Address', 'Postmark', 'Also on the card', 'Dodier'].every((w) => body.includes(w)) &&
      body.includes('two weeks before the Armistice'),
  );
  check('facts: pins are drawn on the picture', (await count(t, '[data-tone=pin]')) === 4);
  await shot('R4-facts-1440.png');
  await page.click('How it was read');
  await wait(400);
  body = await main(t);
  check(
    'how it was read: the four rows, plus the real counts',
    ['Stains and fading reduced', '96% agree', 'Checked by you', 'Original kept unchanged', 'Your work on this file', 'Real counts'].every(
      (w) => body.includes(w),
    ),
  );
  await page.click('Restore');
  await wait(500);
  body = await main(t);
  check(
    'restore: six pages to choose and the six requests',
    [
      'Postcard',
      'Faded note',
      'Book shot on a phone',
      'Microfilm',
      'Small print',
      'Torn edge',
      'Clean the stains',
      'Make faded ink readable',
      'Flatten this page',
      'Sharpen small print',
      'Change a word',
      'Undo',
    ].every((w) => body.includes(w)),
  );
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'Clean the stains').click()");
  await wait(300);
  body = await main(t);
  check(
    'restore: a result log, the reading check and the original kept',
    body.includes('Reading check: words before and after: 0 changed') &&
      body.includes('Original kept: Yes') &&
      body.includes('Stains and yellowing removed'),
  );
  await type(t, '#rec-ask', 'change the word Mil');
  await page.eval("document.querySelector('#rec-ask').form.requestSubmit()");
  await wait(300);
  check('restore: a request to change a word is turned down, pointing to Words', (await main(t)).includes('not changed here'));
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Microfilm')).click()");
  await wait(300);
  await shot('R4-restore-1440.png');
  await page.click('Explain');
  await wait(400);
  body = await main(t);
  check(
    'explain: the four old phrases and three cards',
    ['Mil', 'Carte postale · Correspondance', 'Censor stamp', 'Place time machine', 'Corrections detector', 'Will explainer'].every((w) =>
      body.includes(w),
    ),
  );
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Show printed')).click()");
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Make a letter film')).click()");
  await wait(300);
  check(
    'explain: printed vs handwritten boxes, and the letter film says nothing was made',
    (await count(t, '[data-tone=ink]')) === 3 && (await main(t)).includes('no film was made'),
  );
  await shot('R4-explain-1440.png');

  // AI lab on the real picture
  await page.click('Words');
  await wait(300);
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'Ink only').click()");
  await page.until("document.querySelector('#main')?.innerText.includes('Ink found')", 'the ink result', 20000);
  body = await main(t);
  const share = Number(/Ink found\s*([\d.]+)%/.exec(body)?.[1] ?? 'NaN');
  check('lab: ink only finds a believable share of ink, from the real picture', share > 1 && share < 60, String(share));
  check(
    'lab: it says where it was computed and that the original is untouched',
    body.includes('Computed in your browser') && body.includes('Never changed') && body.includes('Nothing was sent anywhere'),
  );
  // the labels sit under the picture now, and the slider says the same in its name
  check(
    'lab: the cleaned copy is in the comparison, labelled',
    (await t.text('figure:has([role=slider]) figcaption')).includes('Ink only') &&
      (await page.eval<string>("document.querySelector('[role=slider]').getAttribute('aria-label')")).toLowerCase().includes('ink only'),
  );
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.includes('Make faint ink readable')).click()");
  await page.until("document.querySelector('#main')?.innerText.includes('Light and dark spread')", 'the contrast result', 20000);
  check('lab: faint ink gives its own facts', (await main(t)).includes('Raised locally, not everywhere'));
  const spread = /(\d+) before, (\d+) after/.exec(await main(t));
  check(
    'lab: the spread of light and dark really rises on the real picture',
    Number(spread?.[2]) > Number(spread?.[1]) && Number(spread?.[1]) > 5,
    spread?.[0],
  );
  await shot('R4-lab-1440.png');
  const sent = await page.eval<number>(
    "performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'fetch' && /POST|PUT/.test(r.name)).length",
  );
  check('lab: nothing was uploaded', sent === 0);

  // Copy source note
  await page.click('Copy source note');
  await wait(600);
  const clip = await page.eval<string>("navigator.clipboard.readText().catch(() => '')");
  check(
    'copy source note: a citation of the real file, in the clipboard',
    clip.includes('Postcard to Mil') && clip.includes('The original file is kept unchanged'),
    clip.slice(0, 80),
  );

  // Listen: offered where the browser has speech; whether anything is audible is not checked here
  const hasSpeech = await page.eval<boolean>("'speechSynthesis' in window");
  const hasListen = await page.eval<boolean>("[...document.querySelectorAll('#main button')].some((b) => b.innerText.trim() === 'Listen')");
  check('listen: the button is there exactly when the browser has speech', hasSpeech === hasListen, `${hasSpeech} ${hasListen}`);
  if (hasListen) {
    await page.click('Listen');
    await wait(400);
    const label = await page.eval<string>(
      "[...document.querySelectorAll('#main header button')].map((b) => b.innerText.trim()).find((x) => x === 'Stop' || x === 'Listen')",
    );
    check(
      'listen: pressing it either starts reading (Stop) or, with no voice installed, goes back to Listen',
      label === 'Stop' || label === 'Listen',
      label,
    );
    if (label === 'Stop') await page.click('Stop');
  }

  // Export
  await page.click('Export');
  await page.until("document.querySelector('dialog[open]')", 'the export dialog');
  await wait(900);
  let dlg = await t.text('dialog[open]');
  check(
    'export: four formats, source notes, preview, Cancel, Copy, Download',
    ['Spreadsheet', 'Word document', 'PDF', 'Family tree file', 'Include source notes', 'Preview', 'Cancel', 'Copy', 'Download'].every(
      (w) => dlg.toLowerCase().includes(w.toLowerCase()),
    ),
    dlg.replace(/\n+/g, ' | ').slice(0, 500),
  );
  check('export: the preview holds the saved words and the source note', dlg.includes('I am well') && dlg.includes('Postcard to Mil'));
  await page.eval(
    "[...document.querySelectorAll('dialog label')].find((l) => l.innerText.includes('Family tree')).querySelector('input').click()",
  );
  await wait(900);
  dlg = await t.text('dialog[open]');
  check('export: the tree file shows how many people, and who is left out', /\d+ (people|person) included/.test(dlg), dlg.slice(-160));
  await shot('R4-export-1440.png');
  await key(t, 'Escape', 27);
  await wait(300);
  check('export: Escape closes the dialog', (await count(t, 'dialog[open]')) === 0);
  const made = await page.eval<string[]>(
    `Promise.all(['csv', 'docx', 'pdf', 'ged'].map((f) => fetch('/api/files/${pc}/export?format=' + f, { credentials: 'same-origin' }).then(async (r) => { const b = new Uint8Array(await r.arrayBuffer()); return f + ':' + r.status + ':' + String.fromCharCode(...b.slice(0, 4)).replace(/[^\\x20-\\x7e]/g, '?'); })))`,
  );
  check(
    'export: all four files come from the server',
    made.join('|').startsWith('csv:200') &&
      made[1]?.startsWith('docx:200:PK') === true &&
      made[2]?.startsWith('pdf:200:%PDF') === true &&
      made[3]?.startsWith('ged:200') === true,
    made.join('|'),
  );
  await page.eval(
    "fetch('/api/files/" + pc + "/export?format=exe', { credentials: 'same-origin' }).then((r) => (window.__bad = r.status))",
  );
  await wait(300);
  check('export: a made-up format is refused', (await page.eval<number>('window.__bad')) === 400);

  // Reduced motion: the handle stops growing
  await page.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  });
  await t.open(`/app/files/${pc}`, 1440, 900, READY);
  const tr = await page.eval<string>("getComputedStyle(document.querySelector('[role=slider] > span > span')).transitionDuration");
  check('reduced motion: the handle has no transition', /^0s/.test(tr), tr);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  // Checks that hold for every tab
  for (const tab of ['Words', 'Facts', 'How it was read', 'Restore', 'Explain']) {
    await t.open(`/app/files/${pc}`, 1440, 900, READY);
    await page.click(tab);
    await wait(500);
    check(`${tab}: nothing runs off the side at 1440`, await t.fits());
    const bad = await t.a11y();
    check(`${tab}: every control and picture has a name, no duplicate ids`, bad.length === 0, bad.slice(0, 4).join('; '));
    const text = await main(t);
    check(`${tab}: no model or provider name`, !BANNED.test(text), text.match(BANNED)?.[0]);
    const low = await faint(t);
    check(`${tab}: no text under 4.5 to 1 in light`, low.length === 0, low.join('; '));
  }

  // The phone
  for (const [tab, name] of [
    ['Words', 'words'],
    ['Facts', 'facts'],
    ['Restore', 'restore'],
    ['Explain', 'explain'],
  ] as const) {
    await t.open(`/app/files/${pc}`, 390, 844, READY);
    await page.click(tab);
    await wait(500);
    check(`phone ${tab}: nothing runs off the side at 390`, (await t.fits()) && (await inside(t)));
    await shot(`R4-${name}-390.png`, true);
    if (name === 'words') await shot('R4-top-390.png');
  }
  await t.open(`/app/files/${pc}`, 390, 844, READY);
  await page.click('Export');
  await page.until("document.querySelector('dialog[open]')", 'the export dialog');
  await wait(800);
  check(
    'phone: the export dialog fits at 390',
    await page.eval<boolean>(
      "(() => { const r = document.querySelector('dialog[open]').getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.left >= -1; })()",
    ),
  );
  await shot('R4-export-390.png');
  await key(t, 'Escape', 27);

  // Dark
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  for (const tab of ['Words', 'Restore', 'Explain']) {
    await t.open(`/app/files/${pc}`, 1440, 900, READY);
    await page.click(tab);
    await wait(500);
    const low = await faint(t);
    check(`dark ${tab}: no text under 4.5 to 1`, low.length === 0, low.join('; '));
    if (tab === 'Words') await shot('R4-words-dark-1440.png');
  }
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  // ---- The other kinds in the sample space: a tape, a film and a photo
  const kinds: [string, string, string, string[], string][] = [
    ['Aunt Peg', 'audio', 'Sound lab', ['Transcript', 'Sound lab', 'Insights', 'Share and keep'], 'tape'],
    ['Home movie: the party', 'img', 'Understand', ['Notes', 'Key scenes', 'Restore', 'Understand', 'Living portraits'], 'film'],
    ['Wedding day', 'img', 'Who’s here', ['Notes', 'Who’s here', 'Date and clues', 'Repair', 'People insights', 'Linked records'], 'photo'],
  ];
  for (const [name, el, tabName, want, kind] of kinds) {
    const id = await fileId(t, name);
    await t.open(`/app/files/${id}`, 1440, 900, READY);
    const got = await page.eval<string[]>("[...document.querySelectorAll('[role=tab]')].map((x) => x.innerText.trim())");
    check(`${kind}: the tabs of the demonstration screen`, JSON.stringify(got) === JSON.stringify(want), got.join(','));
    check(`${kind}: the file itself is shown (${el}), one heading`, (await count(t, `#main ${el}`)) >= 1 && (await count(t, 'h1')) === 1);
    await page.click(tabName);
    await wait(700);
    const text = await main(t);
    check(
      `${kind}: ${tabName} says Sample and that it is a prepared example`,
      text.includes('Sample') && text.includes('prepared example'),
    );
    check(`${kind}: no model or provider name`, !BANNED.test(text), text.match(BANNED)?.[0]);
    check(`${kind}: nothing runs off the side`, await t.fits());
    const low = await faint(t);
    check(`${kind}: no text under 4.5 to 1 in light`, low.length === 0, low.join('; '));
    await shot(`R4-${kind}-1440.png`);
    await t.open(`/app/files/${id}`, 390, 844, READY);
    check(`${kind}: nothing runs off the side at 390`, (await t.fits()) && (await inside(t)));
    await shot(`R4-${kind}-390.png`);
  }

  // ---- A file the person added themselves: nothing was read, so nothing is made up
  await t.open(
    '/app/add',
    1440,
    900,
    "document.querySelector('#page-title') && document.querySelector('section[aria-label=\"Add files\"]')",
  );
  await page.setFiles('input[type=file][aria-label="Choose files"]', [paper(t.dir), note(t.dir)]);
  await page.until(
    'document.querySelectorAll(\'section[aria-labelledby=files-title] a[href^="/app/files/"]\').length === 2',
    'two saved files',
    15000,
  );
  const mine = await fileId(t, 'lab-test-page');
  const txt = await fileId(t, 'record-test-note');
  check('two files of my own were added', mine.length > 10 && txt.length > 10);

  await t.open(`/app/files/${mine}`, 1440, 900, READY);
  body = await main(t);
  check(
    'own picture: no Sample tag, no reading claims',
    !body.includes('prepared example') && !body.includes('96% agree') && !body.includes('AI draft') && !body.includes('Read ·'),
  );
  check(
    // Module 3: the clean-up panel and the AI lab both sit under the picture; nothing is cleaned until asked.
    'own picture: the AI lab is offered, with no cleaned copy to compare yet',
    // the panel titles are drawn in capitals, so the panels are found by their names rather than by the visible words
    (await count(t, 'section[aria-label="AI lab"]')) === 1 &&
      (await count(t, 'section[aria-label="Clean up this picture"]')) === 1 &&
      body.includes('Clean up this picture') &&
      !body.includes('A cleaned copy sits beside your original'),
  );
  const own = await page.eval<string[]>("[...document.querySelectorAll('[role=tab]')].map((x) => x.innerText.trim())");
  const second = own[1] ?? '';
  await page.click(second);
  await wait(400);
  body = await main(t);
  check(
    'own picture: a tab that needs a reading engine says Not connected and what to do instead',
    body.includes('Not connected: no reading engine is switched on') &&
      body.includes('Nothing is shown here, because nothing has read this file'),
    `${own.join(',')} / ${body.slice(0, 160)}`,
  );
  await shot('R4-own-notconnected-1440.png');
  await page.click(own[0] ?? 'Words');
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'Ink only').click()");
  await page.until("document.querySelector('#main')?.innerText.includes('Ink found')", 'the ink result on my picture', 20000);
  const mineShare = Number(/Ink found\s*([\d.]+)%/.exec(await main(t))?.[1] ?? 'NaN');
  check('own picture: the lab finds the lines I drew (about one pixel row in seven)', mineShare > 5 && mineShare < 25, String(mineShare));

  await t.open(`/app/files/${txt}`, 1440, 900, READY);
  body = await main(t);
  check('own text file: no picture lab, the file opens in its own tab', !body.includes('AI lab') && body.includes('Open the original'));
  await page.click('Type the');
  await type(t, '#rec-all', 'First line of my note.\nSecond line with a [?doubtful?] word.');
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.innerText.trim() === 'Save').click()");
  await page.until('document.querySelector(\'ol[aria-label^="The words on page"]\')', 'the saved lines', 8000);
  body = await main(t);
  check(
    'own text file: my typed words are saved as numbered lines, the doubtful one marked',
    body.includes('First line of my note.') && (await count(t, 'ol li button[title^="Not sure"]')) === 1,
  );
  await page.click('How it was read');
  await wait(300);
  body = await main(t);
  check(
    'own text file: How it was read gives the real counts and says what is not connected',
    body.includes('Pages with words typed') &&
      body.includes('1 of 1') &&
      body.includes('Words marked as unsure') &&
      body.includes('Not connected'),
  );
  await page.click('Export');
  await page.until("document.querySelector('dialog[open]')", 'the export dialog');
  await wait(900);
  dlg = await t.text('dialog[open]');
  check(
    'own text file: it might show someone alive, so the dialog says so and Download waits',
    dlg.includes('might show someone who is alive') &&
      (await page.eval<boolean>(
        "[...document.querySelectorAll('dialog[open] button')].find((b) => b.innerText.trim() === 'Download').disabled",
      )),
  );
  await page.eval(
    "[...document.querySelectorAll('dialog[open] label')].find((l) => l.innerText.includes('I know who is in it')).querySelector('input').click()",
  );
  await wait(900);
  dlg = await t.text('dialog[open]');
  check(
    'own text file: the Owner can include it, and the preview holds my words and my source note',
    dlg.includes('First line of my note.') && dlg.includes('record-test-note'),
    dlg.replace(/\n+/g, ' | ').slice(0, 600),
  );
  await key(t, 'Escape', 27);
  await shot('R4-own-words-1440.png');

  // ---- Other roles
  await as(t, 'liam.walsh@walsh.example.test');
  await t.open(`/app/files/${pc}`, 1440, 900, READY);
  await wait(500);
  body = await main(t);
  check('member: can edit the words and sees Export', body.includes('Edit all the words') && body.includes('Export'));
  await page.click('Export');
  await page.until("document.querySelector('dialog[open]')", 'the export dialog');
  await wait(900);
  check('member: the preview works and the button asks first', (await t.text('dialog[open]')).includes('Ask to download'));
  await page.eval("[...document.querySelectorAll('dialog button')].find((b) => b.innerText.includes('Ask to download')).click()");
  await page.until("document.querySelector('dialog[open]')?.innerText.includes('sent to the Owner')", 'the approval note', 8000);
  check('member: a request goes to the Owner, nothing is downloaded', true);
  await key(t, 'Escape', 27);

  await as(t, 'nora.walsh@walsh.example.test');
  await t.open(`/app/files/${pc}`, 1440, 900, READY);
  await wait(500);
  body = await main(t);
  check(
    'viewer: can read the words, cannot change them, has no Export button',
    body.includes('You can read these words but not change them') &&
      !body.includes('Edit all the words') &&
      !(await page.eval<boolean>("[...document.querySelectorAll('#main button')].some((b) => b.innerText.trim() === 'Export')")),
  );
  const no = await page.eval<number>(`fetch('/api/files/${pc}/export?format=csv', { credentials: 'same-origin' }).then((r) => r.status)`);
  check('viewer: the server refuses the export even when asked directly', no === 403, String(no));

  check(
    'no errors in the console and no refused calls other than the ones asked for',
    t.noise('403', '400', '202', 'Failed to load resource').length === 0,
    JSON.stringify(t.noise('403', '400', '202', 'Failed to load resource')).slice(0, 400),
  );
});
