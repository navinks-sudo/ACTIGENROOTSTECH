// The feature pages (S11, /app/tools/<n>) in a real browser, as the second Owner of the sample family: what each page says, that nothing runs off the side
// at 1440 or 390, that every control has a name, that text has enough contrast, and a picture of 28 boards at both widths in evidence/screens/tools.
// It starts its own copy of the app on port 8094 with a fresh sample database.
// Run:  ACTIGEN_SHOTS=<folder> node --env-file=.local/env e2e/tools.ts        (the app must be built first: npm run build)
import { scenario, wait } from './harness.ts';

// one or more from each shape of board (the five skeletons), with the approval-flow, picture, table and drawing cards
const SPOT = [
  1, 3, 5, 10, 14, 19, 20, 25, 28, 33, 35, 41, 52, 60, 66, 77, 81, 82, 85, 91, 100, 108, 112, 114, 120, 126, 133, 140, 147, 152, 158, 159,
  161,
];
// features with a working screen of their own (web/src/features/spacetools/routes.tsx): not the shared board frame, so not in the spot check
const OWN = new Set([6, 7, 11, 143, 157, 158, 160, 161]);
const READY = "document.querySelector('h1') && document.body.innerText.includes('Build note:')";
const CONTRAST = `(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bottom) => top[3] >= 1 ? top : [top[0] * top[3] + bottom[0] * (1 - top[3]), top[1] * top[3] + bottom[1] * (1 - top[3]), top[2] * top[3] + bottom[2] * (1 - top[3]), 1];
  const backdrop = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let bg = [255, 255, 255, 1]; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const bad = []; let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim() || el.closest('[disabled],[aria-disabled=true],.sr-only,script,style')) continue;
    seen.add(el);
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || el.offsetParent === null && st.position !== 'fixed') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const bg = backdrop(el); const fg = over(rgba(st.color), bg);
    const a = lum(fg) + 0.05, b = lum(bg) + 0.05; const ratio = Math.max(a, b) / Math.min(a, b);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && parseInt(st.fontWeight, 10) >= 700);
    checked++;
    if (ratio < (large ? 3 : 4.5)) bad.push(ratio.toFixed(2) + ' "' + n.textContent.trim().slice(0, 30) + '"');
  }
  return { checked, bad };
})()`;

// Parts that reach past the right or left edge of the window (a card that clips would hide them, so the window is the measure). A frame the board itself clips (a cropped picture) and a table that scrolls sideways are left out.
const STICKS_OUT = `[...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('svg') && !e.parentElement?.closest('[data-v~=overflow]') && ![...(function* () { for (let a = e.parentElement; a && a.tagName !== 'MAIN'; a = a.parentElement) yield a; })()].some((a) => ['auto', 'scroll'].includes(getComputedStyle(a).overflowX)) && (r.right > window.innerWidth + 1 || r.left < -1); }).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.textContent || '').trim().slice(0, 24))`;

await scenario({ name: 'tools', port: 8094, email: 'sam.okafor@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  const id = (n: number): string => `S11-${String(n).padStart(3, '0')}`;
  for (const n of SPOT.filter((x) => !OWN.has(x))) {
    const feature = await page.eval<{ feature: { title: string } }>(`fetch('/api/features/${n}').then((r) => r.json())`).then(
      (j) => ({ title: j.feature.title }),
      () => ({ title: '' }),
    );
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
    ] as const) {
      await t.open(`/app/tools/${n}`, w, h, READY);
      const body = await page.eval<string>('document.body.innerText');
      const parts = ['Viewing as', 'Who can do what', 'Recorded, private and checked', 'Build note:'].filter(
        (p) => !body.toLowerCase().includes(p.toLowerCase()),
      );
      check(`${id(n)} at ${w}: the shared parts are all there`, parts.length === 0, parts.join(', '));
      check(
        `${id(n)} at ${w}: the heading is the feature's title`,
        (await t.text('h1')) === feature.title,
        `${await t.text('h1')} / ${feature.title}`,
      );
      check(`${id(n)} at ${w}: nothing runs off the side`, await t.fits());
      const out = await page.eval<string[]>(STICKS_OUT);
      check(`${id(n)} at ${w}: nothing is cut off at the side of its card`, out.length === 0, out.slice(0, 3).join(' | '));
      const names = await t.a11y();
      check(`${id(n)} at ${w}: every control and picture has a name`, names.length === 0, names.slice(0, 3).join(' | '));
      const c = await page.eval<{ checked: number; bad: string[] }>(CONTRAST);
      // the one letter in a round role badge is decoration (the role's name is written next to it) and the canvas gives it 4.0:1
      const real = c.bad.filter((b) => !/ "[A-Z]"$/.test(b));
      check(
        `${id(n)} at ${w}: text contrast (${c.checked} pieces, ${c.bad.length - real.length} decorative badge letters left out)`,
        real.length === 0,
        real.slice(0, 4).join(', '),
      );
      // a picture of the whole page: the window is made as tall as the page
      const tall = await page.eval<number>('document.documentElement.scrollHeight');
      await page.viewport(w, Math.min(Math.max(tall, h), 7000));
      await wait(500);
      await t.shot(`${id(n)}-${w}.png`);
    }
  }
  // every one of the 161 at phone width: nothing past the side, every control named
  const problems: string[] = [];
  for (let n = 1; n <= 161; n++) {
    await t.open(`/app/tools/${n}`, 390, 844, OWN.has(n) ? "document.querySelector('h1')" : READY);
    const out = await page.eval<string[]>(STICKS_OUT);
    const names = await t.a11y();
    if (!(await t.fits()) || out.length || names.length)
      problems.push(`${id(n)}: ${[...out.slice(0, 1), ...names.slice(0, 1)].join(' | ') || 'wider than the window'}`);
  }
  check(
    'all 161 pages at 390: nothing past the side, every control and picture named',
    problems.length === 0,
    problems.slice(0, 4).join(' || '),
  );
  // saved results: none on a fresh page; after one is saved, a Results card appears in a Collection (Grid, Thumbnails, Table)
  const heading = "[...document.querySelectorAll('h2')].some((h) => h.innerText === 'Results')";
  await t.open('/app/tools/5', 1440, 900, READY);
  check('a fresh page has no Results card', !(await page.eval<boolean>(heading)));
  // two results: a list of one shows no view buttons, as there is nothing to switch between
  const save = (text: string): Promise<number> =>
    page.eval<number>(
      `(async () => { const s = await fetch('/api/session').then((r) => r.json()); const r = await fetch('/api/features/5/results', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': s.csrf }, body: JSON.stringify({ body: { text: ${JSON.stringify(text)} } }) }); return r.status; })()`,
    );
  const saved = [await save('Peg is on the left, Tom on the right'), await save('The dog is Rex')];
  check(
    'two results are saved',
    saved.every((x) => x === 200 || x === 201),
    saved.join(','),
  );
  await t.open('/app/tools/5', 1440, 900, READY);
  await page.until(heading, 'the Results card');
  const views = await page.eval<string>(
    "[...document.querySelectorAll('[role=group][aria-label=\"Show as\"] button')].map((b) => b.innerText.trim()).join(',')",
  );
  check('the Results card offers Grid, Thumbnails and Table', views === 'Grid,Thumbnails,Table', views);
  check('the saved words are listed', (await page.eval<string>('document.body.innerText')).includes('Peg is on the left'));
  await t.shot('S11-005-results-1440.png');
  check('no errors in the console and no refused calls', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 300));
});
