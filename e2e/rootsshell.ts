// The Roots look for the Individual shell and the Features and Plan pages, in a real browser: each opens, has one heading, names every control, fits at 1440 and 390
// and does what it says. Pictures go to evidence/screens/roots-shell.
// It starts its own copy of the app on port 8098 with a fresh sample database (signed in as the sample owner).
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
const here = (t: Run): Promise<string> => t.page.eval<string>('location.pathname + location.search');
const bodyHas = async (t: Run, sel: string, text: string): Promise<boolean> => (await t.text(sel)).includes(text);

await scenario({ name: 'rootsshell', port: 8098, email: 'sam.okafor@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');

  // ---- Features
  await look(t, 'R1-features', '/app/features', 'Features', "document.querySelector('#main table tbody tr')");
  await t.open('/app/features', 1440, 900, "document.querySelector('#main table tbody tr')");
  const sub = await t.text('header p');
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
    "document.querySelector('header p')?.innerText.startsWith('" + String(before + 1) + " of')",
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
  const noise = t.noise('favicon');
  check('no console or network errors on these screens', noise.length === 0, noise.slice(0, 3).join(' | '));
});
