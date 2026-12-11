// The Roots look for the Individual shell and the Features and Plan pages, in a real browser: each opens, has one heading, names every control, fits at 1440 and 390
// and does what it says. Pictures go to evidence/screens/roots-shell.
// It starts its own copy of the app on port 8102 with a fresh sample database (signed in as the sample owner).
// Run:  node --env-file=.local/env e2e/rootsshell.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, '..', '..', 'evidence', 'screens', 'roots-shell');
mkdirSync(SHOTS, { recursive: true });
const READY = "document.querySelector('#page-title')";

/** Opens a screen at 1440 and 390, checks the things every screen must do, and saves both pictures. */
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
const count = (t: Run, sel: string): Promise<number> => t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
/** Types into the box with this name (an aria-label), the way a person would: React sees a real input event. */
const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
/** Presses a key the way the keyboard does (the browser sees a real key event, so dialogs and shortcuts react). */
async function press(t: Run, key: string, mods = 0): Promise<void> {
  const code = key.length === 1 ? `Key${key.toUpperCase()}` : key;
  const vk =
    key === 'Escape'
      ? 27
      : key === 'Enter'
        ? 13
        : key === 'ArrowDown'
          ? 40
          : key === 'ArrowUp'
            ? 38
            : key === 'Tab'
              ? 9
              : key.toUpperCase().charCodeAt(0);
  const e = { key, code, windowsVirtualKeyCode: vk, modifiers: mods };
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...e, text: key.length === 1 && !mods ? key : undefined });
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...e });
  await wait(250);
}

/** Text that is too faint for its background (4.5 to 1, or 3 to 1 for large text), read from what the browser really draws. Empty when all is well. */
const faint = (t: Run): Promise<string[]> =>
  t.page.eval<string[]>(`(() => {
    const num = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const lum = (c) => { const k = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
    const bgOf = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = num(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) b = over(c, b); return b; };
    const out = [];
    for (const el of document.querySelectorAll('#main *, .side *, .topbar *, dialog *')) {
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
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');
const bodyHas = async (t: Run, sel: string, text: string): Promise<boolean> => (await t.text(sel)).includes(text);

await scenario({ name: 'rootsshell', port: 8102, email: 'sam.okafor@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');
  // The device is set to light for this run, so "light" below means light; one check at the end turns it dark to see the shell follow it.
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  // ---- Features
  await look(t, 'R1-features', '/app/features', 'Features', "document.querySelector('#main table tbody tr')");
  await t.open('/app/features', 1440, 900, "document.querySelector('#main table tbody tr')");
  const sub = await t.text('#page-title + div');
  check('features: the header counts what the sample plan has on', /^\d+ of 161 on in .+ \u00b7 Family plan \(sample\)$/.test(sub), sub);
  const heads = await page.eval<string[]>(
    "[...document.querySelectorAll('#main thead th')].map((h) => h.innerText.trim()).filter(Boolean)",
  );
  check(
    'features: the table has Feature, Works with, Included from, Status and Action',
    ['Feature', 'Works with', 'Included from', 'Status', 'Action'].every((h) => heads.includes(h)),
    heads.join(','),
  );
  check('features: it begins as a table of all 161', (await count(t, '#main tbody tr')) === 161);
  check(
    'features: prices are called Sample prices, and it says nothing is charged',
    (await bodyHas(t, '#main', 'Sample prices')) && (await bodyHas(t, '#main', 'Nothing is charged')),
  );
  const before = Number(/^(\d+) of/.exec(sub)?.[1]);
  await t.page.click('Not on yet');
  const off = await count(t, '#main tbody tr');
  check('features: Not on yet shows only what is not on', off === 161 - before, `${off} vs ${161 - before}`);
  await t.page.click('All');
  await type(t, "input[aria-label='Find a feature']", 'tree');
  await wait(300);
  const found = await count(t, '#main tbody tr');
  check('features: the search narrows the list', found > 0 && found < 161, String(found));
  await type(t, "input[aria-label='Find a feature']", '');
  await t.page.click('Films');
  const films = await count(t, '#main tbody tr');
  check('features: a Works with chip narrows the list', films > 0 && films < 161, String(films));
  await t.page.click('Films');
  // Turn on: a sample add-on, nothing charged
  await t.page.click('Not on yet');
  await page.eval("[...document.querySelectorAll('#main tbody tr')][0].querySelector('td:last-child button').click()");
  await page.until("document.querySelector('dialog[open]')", 'the Turn on dialog', 3000);
  const dlg = await t.text('dialog');
  check(
    'features: Turn on explains it is a sample and nothing is charged',
    dlg.includes('Sample price') && dlg.includes('Nothing is charged'),
    dlg.slice(0, 160),
  );
  await press(t, 'Escape');
  check('features: Esc closes the dialog', (await count(t, 'dialog[open]')) === 0);
  await page.eval("[...document.querySelectorAll('#main tbody tr')][0].querySelector('td:last-child button').click()");
  await page.until("document.querySelector('dialog[open]')", 'the Turn on dialog again', 3000);
  await page.eval("[...document.querySelectorAll('dialog button')].find((b) => b.textContent.trim() === 'Turn on').click()");
  await page.until(
    "document.querySelector('#page-title + div')?.innerText.startsWith('" + String(before + 1) + " of')",
    'one more feature on',
    5000,
  );
  check('features: after Turn on the count goes up by one', true);
  await t.page.click('All');
  check('features: the status of an add-on says Add-on on', await bodyHas(t, '#main tbody', 'Add-on on'));
  // Open goes to the tool
  await page.eval(
    "[...document.querySelectorAll('#main tbody tr')].find((r) => r.querySelector('td:last-child button')?.textContent.trim() === 'Open').querySelector('td:last-child button').click()",
  );
  await page.until("location.pathname.startsWith('/app/tools/')", 'the tool page', 4000);
  check('features: Open goes to the tool', (await here(t)).startsWith('/app/tools/'));
  // ---- Sidebar meter
  await t.open('/app/home', 1440, 900, "document.querySelector('.side')");
  const side = await t.text('.side');
  check(
    'meter: the sidebar says Trial, days left, and Sample',
    side.includes('Trial \u00b7 12 days left') && side.includes('Sample'),
    side.slice(-200),
  );
  check('meter: it counts pages this month', side.includes('1,240 of 2,000 pages this month'));
  await page.shot(join(SHOTS, 'R1-meter-1440.png'));

  // ---- Plan & billing
  await look(t, 'R1-plan', '/app/plan', 'Plan & billing', "document.querySelector('#main [role=tabpanel]')");
  await t.open('/app/plan', 1440, 900, "document.querySelector('#main [role=tabpanel]')");
  const ov = await t.text('#main');
  check(
    'plan: Overview shows the Family plan, the trial and Sample prices',
    ov.includes('Family plan') && ov.includes('Trial \u00b7 12 days left') && ov.includes('Sample prices'),
  );
  check(
    'plan: it lists the add-on that was turned on',
    ov.includes('Add-ons') && ov.includes('/mo') && (await count(t, "#main button[aria-label='Close']")) === 0,
  );
  check('plan: usage is called Sample numbers', ov.includes('Sample numbers') && ov.includes('1,240 of 2,000 pages'));
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.textContent.trim() === 'Manage plan').click()");
  await page.until("document.querySelector('dialog[open]')", 'the Manage plan dialog', 3000);
  check('plan: Manage plan says billing is not connected', (await t.text('dialog')).includes('Billing is not connected'));
  await press(t, 'Escape');
  check('plan: Esc closes it', (await count(t, 'dialog[open]')) === 0);
  await page.eval("[...document.querySelectorAll('#main button')].find((b) => b.textContent.startsWith('Remove ')).click()");
  await page.until("document.querySelector('#main')?.innerText.includes('No add-ons')", 'the add-on removed', 4000);
  check('plan: Remove takes the add-on off', true);
  await t.page.click('Plans');
  await page.until("document.querySelectorAll('#main article').length === 4", 'four plan cards', 3000);
  const cards = await page.eval<string[]>("[...document.querySelectorAll('#main article h3')].map((h) => h.innerText)");
  check('plan: the Plans tab shows Free, Family, Researcher and Archive', cards.join() === 'Free,Family,Researcher,Archive', cards.join());
  const monthly = await t.text('#main');
  await t.page.click('Yearly');
  const yearly = await t.text('#main');
  check(
    'plan: Yearly lowers the monthly price (12 becomes 10)',
    monthly.includes('$12/mo') && yearly.includes('$10/mo'),
    yearly.slice(0, 120),
  );
  await t.page.click('Invoices');
  check('plan: Invoices says Not connected', (await t.text('#main')).includes('no invoices'));
  await t.open('/app/features', 1440, 900, "document.querySelector('#main table tbody tr')");
  await t.page.click('Review plan');
  await page.until("location.pathname === '/app/plan'", 'the plan page', 3000);
  check('features: Review plan opens Plan & billing', true);
  // ---- Top bar: search and commands, space, New, Help
  await t.open('/app/home', 1440, 900, "document.querySelector('.topbar')");
  const bar = await t.text('.topbar');
  check(
    'bar: it shows the space with its plan chip',
    bar.includes('Walsh family') && bar.includes('Family \u00b7 sample'),
    bar.slice(0, 160),
  );
  await press(t, 'k', 2);
  await page.until("document.querySelector('dialog[open] [role=combobox]')", 'the palette', 3000);
  check(
    'palette: Ctrl K opens it with the cursor in the search box',
    await page.eval<boolean>("document.activeElement?.getAttribute('role') === 'combobox'"),
  );
  const cmds = await t.text('dialog');
  check(
    'palette: the owner sees Add records, Open Features, Take everything out and Switch theme',
    ['Add records', 'Open Features', 'Take everything out', 'Switch to the dark theme'].every((w) => cmds.includes(w)),
    cmds.slice(0, 200),
  );
  await type(t, 'dialog input[role=combobox]', 'walsh');
  await page.until(
    "document.querySelectorAll('dialog [role=option]').length > 2 && /people/i.test(document.querySelector('dialog')?.innerText)",
    'people in the results',
    4000,
  );
  check('palette: typing a name finds people from the real search', /people/i.test(await t.text('dialog')));
  check('palette: the results are announced', /\d+ results/.test(await t.text('dialog [role=status]')));
  await page.shot(join(SHOTS, 'R1-palette-1440.png'));
  for (let i = 0; i < 12; i++) await press(t, 'Tab');
  check('palette: the keyboard stays inside the dialog', await page.eval<boolean>("!!document.activeElement?.closest('dialog')"));
  await press(t, 'Escape');
  check('palette: Esc closes it', (await count(t, 'dialog[open]')) === 0);
  await press(t, 'k', 2);
  await page.until("document.querySelector('dialog[open] [role=combobox]')", 'the palette again', 3000);
  await type(t, 'dialog input[role=combobox]', 'features');
  await wait(300);
  await press(t, 'Enter');
  await page.until("location.pathname === '/app/features'", 'Enter opens the first result', 4000);
  check('palette: Enter opens the first result (Open Features)', true);
  await t.open('/app/home', 1440, 900, "document.querySelector('.topbar')");
  // the space button is named by what it shows (the space, its kind) and ", switch space"
  await page.eval(
    "[...document.querySelectorAll('.topbar button')].find((b) => (b.getAttribute('aria-label') ?? b.innerText).includes('switch space')).click()",
  );
  await page.until("document.querySelector('[role=menu]')", 'the space menu', 2000);
  const spaces = await t.text('[role=menu]');
  check(
    'space: one space is listed and adding another says not connected',
    /your spaces/i.test(spaces) && spaces.includes('Add another space (not connected)'),
    spaces,
  );
  await page.eval("[...document.querySelectorAll('[role=menuitem]')].find((b) => b.textContent.includes('Add another space')).click()");
  await page.until("document.querySelector('dialog[open]')", 'the Add another space dialog', 2000);
  check('space: the dialog says why', (await t.text('dialog')).includes('Adding a space is not connected'));
  await press(t, 'Escape');
  await page.eval(
    "[...document.querySelectorAll('.topbar button')].find((b) => (b.getAttribute('aria-label') ?? b.innerText.trim()) === 'New').click()",
  );
  await page.until("document.querySelector('[role=menu]')", 'the New menu', 2000);
  const nw = await t.text('[role=menu]');
  check('new: Add records and New story are offered', nw.includes('Add records') && nw.includes('New story'), nw);
  await press(t, 'Escape');
  check(
    'new: Esc closes the menu and puts focus back on its button',
    (await count(t, '[role=menu]')) === 0 &&
      (await page.eval<string>("document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.innerText.trim() ?? ''")) ===
        'New',
  );
  await page.eval(
    "[...document.querySelectorAll('.topbar button')].find((b) => (b.getAttribute('aria-label') ?? b.innerText.trim()) === 'Help').click()",
  );
  await page.until("document.querySelector('[role=menu]')", 'the Help menu', 2000);
  await page.eval("[...document.querySelectorAll('[role=menuitem]')].find((b) => b.textContent.includes('How reading works')).click()");
  await page.until("document.querySelector('dialog[open]')", 'How reading works', 2000);
  const how = await t.text('dialog');
  check(
    'help: How reading works names no AI company or model, and says Sample is not a reading',
    !/ChatGPT|Claude|Gemini|OpenAI|Anthropic|GPT|Gemma|Surya|Qwen/i.test(how) && how.includes('not a reading of your file'),
    how.slice(0, 200),
  );
  await press(t, 'Escape');
  await press(t, '?');
  await page.until("document.querySelector('dialog[open]')", 'the shortcuts list', 2000);
  check('help: ? opens the keyboard shortcuts', (await t.text('dialog')).includes('Ctrl K'));
  await press(t, 'Escape');

  // ---- Light and dark
  const pages: [string, string, string][] = [
    ['features', '/app/features', "document.querySelector('#main table tbody tr')"],
    ['plan', '/app/plan', "document.querySelector('#main [role=tabpanel]')"],
    ['home', '/app/home', "document.querySelector('#main h1')"],
  ];
  for (const [name, path, ready] of pages) {
    await page.eval('localStorage.clear()');
    await t.open(path, 1440, 900, ready);
    const light = await faint(t);
    check(`theme: ${name} in light has no text under 4.5 to 1`, light.length === 0, light.join('; '));
    await page.eval("localStorage.setItem('actigen.theme', 'dark')");
    await t.open(path, 1440, 900, ready);
    check(
      `theme: ${name} is dark when chosen, and the choice is kept on this device`,
      await page.eval<boolean>("document.querySelector('.fr.app.shell')?.classList.contains('dark') === true"),
    );
    const dark = await faint(t);
    check(`theme: ${name} in dark has no text under 4.5 to 1`, dark.length === 0, dark.join('; '));
    await page.shot(join(SHOTS, `R1-${name}-dark-1440.png`));
  }
  await t.open('/app/features', 390, 844, "document.querySelector('#main table tbody tr')");
  check('theme: dark fits at 390', await t.fits());
  await page.shot(join(SHOTS, 'R1-features-dark-390.png'));
  await t.open('/app/home', 1440, 900, "document.querySelector('#main h1')");
  await page.eval("document.querySelector('.avatar').click()");
  await wait(200);
  const acct = await t.text('.menu');
  check(
    'theme: the account menu offers the light theme and says pictures stay light',
    acct.includes('Use the light theme') && acct.includes('stay light'),
    acct,
  );
  await page.eval("[...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes('device setting')).click()");
  await wait(300);
  check(
    'theme: Use the device setting forgets the choice',
    (await page.eval<string>("localStorage.getItem('actigen.theme') ?? ''")) === '',
  );
  await page.eval("localStorage.setItem('actigen.theme', 'dark')");
  // Settings and the tool pages are typed screens for an Individual now; a board page (/boards/<id>) is still drawn from its board
  await t.open('/boards/S4-28', 1440, 900, "document.querySelector('#main h1')");
  check(
    'theme: a screen drawn as a picture stays light inside the dark shell',
    await page.eval<boolean>(
      "(() => { const m = document.querySelector('#main'); return m.classList.contains('actigen') && getComputedStyle(m).backgroundColor === 'rgb(246, 242, 234)'; })()",
    ),
  );
  await page.eval('localStorage.clear()');
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await t.open('/app/home', 1440, 900, "document.querySelector('#main h1')");
  check(
    'theme: with no choice made, the shell follows a dark device',
    await page.eval<boolean>("document.querySelector('.fr.app.shell')?.classList.contains('dark') === true"),
  );
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await wait(300);
  check(
    'theme: and goes back to light when the device does',
    await page.eval<boolean>("document.querySelector('.fr.app.shell')?.classList.contains('dark') === false"),
  );

  const noise = t.noise('favicon');
  check('no console or network errors on these screens', noise.length === 0, noise.slice(0, 3).join(' | '));
});
