// The family tree viewer in a real browser: the Pedigree, Portrait, Family, Descendants and Fan views of the sample Walsh family, moving and
// zooming, the panel for a chosen person, the keyboard, finding a person, making someone the focus and going back, folding a branch, adding a
// father from an empty place, the home person, the picture and PDF, and a Viewer who sees no add buttons. Each view at 1440 and 375.
// It starts its own copy of the app on port 8187 with a fresh sample database. Pictures go to evidence/screens/family-tree.
// Run:  node --env-file=.local/env e2e/tree.ts        (the app must be built first: npm run build)
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { root, scenario, wait, type Run } from './harness.ts';

const SHOTS = resolve(root, 'evidence', 'screens', 'family-tree');
mkdirSync(SHOTS, { recursive: true });
process.env.ACTIGEN_SHOTS ??= SHOTS;
const VIEWER = 'nora.walsh@walsh.example.test';
const READY = "document.querySelector('#page-title, h1')";
const CARDS = '#main [aria-label="Family tree diagram"] button[data-key]';
const VIEWS = ['Pedigree', 'Portrait', 'Family', 'Descendants', 'Fan chart'] as const;
const slug = (v: string): string => v.toLowerCase().replace(/\s+/g, '-');

const q = <T>(t: Run, js: string): Promise<T> => t.page.eval<T>(js);
const count = (t: Run, sel: string): Promise<number> => q<number>(t, `document.querySelectorAll(${JSON.stringify(sel)}).length`);
/** Sets a field inside a label (the label wraps the field), the way a person typing would. */
const set = (t: Run, label: string, value: string, option = false): Promise<boolean> =>
  q<boolean>(
    t,
    `(() => { const l=[...document.querySelectorAll('label')].find((x)=>x.offsetParent!==null&&x.innerText.trim().startsWith(${JSON.stringify(label)})); const el=l&&l.querySelector('input,select,textarea'); if(!el) return false; let v=${JSON.stringify(value)}; if(el.tagName==='SELECT'&&${option}){ const o=[...el.options].find((x)=>x.textContent.trim().startsWith(v)); if(!o) return false; v=o.value; } const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v); el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true})); return true; })()`,
  );
const key = async (t: Run, k: string, code = k): Promise<void> => {
  await t.page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: k,
    code,
    text: k === 'Enter' ? '\r' : k.length === 1 ? k : undefined,
  });
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code });
};
const activeKey = (t: Run): Promise<string> => q<string>(t, "document.activeElement?.getAttribute('data-key') ?? ''");
const panelName = (t: Run): Promise<string> => t.text('#tree-panel-title');
const crumbNow = (t: Run): Promise<string> => t.text('nav[aria-label="How you got here"] [aria-current=true]');
const zoomWord = (t: Run): Promise<string> => t.text('#main [aria-live=polite]');

async function openTree(t: Run, w: number, h: number): Promise<void> {
  await t.open('/app/tree', w, h, READY);
  await t.page.click('Tree diagram');
  await t.page.until(
    `document.querySelectorAll(${JSON.stringify(CARDS)}).length > 2 || document.querySelector('#main svg[aria-label^="Fan chart"]')`,
    'the drawn tree',
    8000,
  );
  await wait(900);
}
async function show(t: Run, view: string): Promise<void> {
  await t.page.eval(
    `[...document.querySelectorAll('[aria-label="Show the tree as"] button')].find((b) => b.title === ${JSON.stringify(view)}).click()`,
  );
  await wait(view === 'Fan chart' ? 900 : 1100);
}
/** Finds a person with the search box and makes them the focus. */
async function focusOn(t: Run, name: string): Promise<void> {
  await t.page.eval(
    `(() => { const el=document.querySelector('input[aria-label="Find a person in the tree"]'); el.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(name)}); el.dispatchEvent(new Event('input',{bubbles:true})); })()`,
  );
  await wait(300);
  await key(t, 'Enter');
  await wait(900);
  await t.page.click('Make focus').catch(() => undefined); // already the focus
  await wait(900);
  await t.page.click('Close the panel');
  await wait(600);
}
async function shotsOfEveryView(t: Run, size: string): Promise<void> {
  for (const v of VIEWS) {
    await show(t, v);
    const drawn = v === 'Fan chart' ? await count(t, '#main svg[aria-label^="Fan chart"] g[role=button]') : await count(t, CARDS);
    t.check(`${size}: ${v} draws people`, drawn >= 3, String(drawn));
    t.check(`${size}: ${v} fits the window`, await t.fits());
    await t.move(2, 2);
    await t.shot(`${slug(v)}-${size}.png`);
  }
}

await scenario({ name: 'tree', port: 8187, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;

  // ---- the tree diagram is the first view, the list is one press away
  await t.open('/app/tree', 1440, 900, READY);
  check(
    'the tree diagram is the first tab and opens first; the list of people is the next tab',
    await q<boolean>(
      t,
      "(() => { const tabs = [...document.querySelectorAll('#main [role=tab]')]; return tabs[0]?.textContent.includes('Tree diagram') && tabs[0].getAttribute('aria-selected') === 'true' && (tabs[1]?.textContent.includes('List') ?? false); })()",
    ),
  );
  await openTree(t, 1440, 900);
  check('one heading: Family tree', (await count(t, 'h1')) === 1 && (await t.text('h1')) === 'Family tree');
  const views = await q<string[]>(t, '[...document.querySelectorAll(\'[aria-label="Show the tree as"] button\')].map((b) => b.title)');
  check(
    'view switch: Pedigree, Portrait, Family, Descendants, Fan chart and List',
    views.join(',') === [...VIEWS, 'List'].join(','),
    views.join(','),
  );
  check(
    'Pedigree is the first view on a computer',
    await q<boolean>(
      t,
      '[...document.querySelectorAll(\'[aria-label="Show the tree as"] button\')].find((b) => b.title === "Pedigree").getAttribute("aria-pressed") === "true"',
    ),
  );
  check(
    'every person is also a link to their page',
    (await count(t, '#main [aria-label="Family tree diagram"] a[href^="/app/people/"]')) > 2,
  );
  const bad = await t.a11y();
  check('every control has a name, no duplicate ids', bad.length === 0, bad.slice(0, 3).join('; '));
  check('the tree starts with Ben (the most generations above him)', (await crumbNow(t)) === 'Ben Walsh', await crumbNow(t));
  check(
    'the sex is drawn as a shape and said in words',
    await q<boolean>(
      t,
      `[...document.querySelectorAll(${JSON.stringify(CARDS)})].some((b) => b.getAttribute('aria-label').includes('sex female')) && document.querySelectorAll('#main [aria-label="Family tree diagram"] svg rect, #main [aria-label="Family tree diagram"] svg circle').length > 2`,
    ),
  );
  check('empty places for the missing parents, for an Admin', (await count(t, '#main button[class*=slot]')) > 0);
  check('a small map of the whole tree', (await count(t, '#main svg[aria-label^="Small map"] rect[data-box]')) > 2);
  check('no invented hints: the sample has no suggestions waiting', (await count(t, '#main [data-tone=hint]')) === 0);

  // ---- generations
  await set(t, 'Generations', '3');
  await wait(700);
  const three = await count(t, CARDS);
  await set(t, 'Generations', '5');
  await wait(700);
  const five = await count(t, CARDS);
  check('more generations draw more people', five > three, `${three} -> ${five}`);

  // ---- zoom buttons and keys
  const z0 = await zoomWord(t);
  await page.click('Zoom in');
  await wait(500);
  const z1 = await zoomWord(t);
  check('Zoom in makes it larger', Number.parseInt(z1, 10) > Number.parseInt(z0, 10), `${z0} -> ${z1}`);
  await page.eval(`document.querySelector(${JSON.stringify(CARDS + '[tabindex="0"]')}).focus()`);
  await key(t, '-', 'Minus');
  await wait(500);
  check('the - key zooms out', Number.parseInt(await zoomWord(t), 10) < Number.parseInt(z1, 10), await zoomWord(t));
  await key(t, '0', 'Digit0');
  await wait(500);
  const first = await activeKey(t);
  await key(t, 'ArrowRight');
  await wait(300);
  const second = await activeKey(t);
  check('the right arrow moves to a parent', !!second && second !== first, `${first} -> ${second}`);
  await key(t, 'Enter');
  await wait(800);
  check('Enter opens the panel for that person', (await panelName(t)).length > 0, await panelName(t));

  // ---- dragging moves the drawing
  const before = await q<string>(t, "getComputedStyle(document.querySelector('#main [data-smooth]')).transform");
  const box = await t.box('#main [aria-roledescription]');
  await page.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: box.x + 200,
    y: box.y + 60,
    button: 'left',
    clickCount: 1,
  });
  for (let i = 1; i <= 6; i++)
    await page.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: box.x + 200 + i * 25,
      y: box.y + 60 + i * 10,
      button: 'left',
      buttons: 1,
    });
  await page.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: box.x + 350,
    y: box.y + 120,
    button: 'left',
    clickCount: 1,
  });
  await wait(300);
  check(
    'dragging moves the drawing',
    (await q<string>(t, "getComputedStyle(document.querySelector('#main [data-smooth]')).transform")) !== before,
  );

  // ---- choose a person: the panel
  await page.eval(
    `[...document.querySelectorAll(${JSON.stringify(CARDS)})].find((b) => b.getAttribute('aria-label').startsWith('Francis Walsh')).click()`,
  );
  await wait(900);
  check('pressing a card opens the panel with their name', (await panelName(t)) === 'Francis Walsh', await panelName(t));
  const panel = await t.text('#main section[aria-labelledby="tree-panel-title"]');
  for (const w of ['View person page', 'Make focus', 'Edit', 'Add spouse', 'Add child', 'Parents', 'Children', 'Sources', 'Sex: Male'])
    check(`the panel offers or shows "${w}"`, panel.toLowerCase().includes(w.toLowerCase()), panel.slice(0, 200));
  await t.shot('pedigree-panel-1440.png');

  // ---- find a person and jump to them
  await page.eval('document.querySelector(\'input[aria-label="Find a person in the tree"]\').focus()');
  await q(
    t,
    `(() => { const el=document.querySelector('input[aria-label="Find a person in the tree"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Patri'); el.dispatchEvent(new Event('input',{bubbles:true})); })()`,
  );
  await wait(300);
  check('typing shows matching people', (await count(t, '[role=listbox] [role=option]')) === 1);
  await t.shot('find-1440.png');
  await key(t, 'Enter');
  await wait(900);
  check('Enter jumps to the person found', (await panelName(t)) === 'Patrick Walsh', await panelName(t));

  // ---- make focus, the trail back
  await page.click('Make focus');
  await wait(1200);
  check('Patrick is now in focus', (await crumbNow(t)) === 'Patrick Walsh', await crumbNow(t));
  check('the trail shows where you came from', (await t.text('nav[aria-label="How you got here"]')).includes('Ben Walsh'));
  await show(t, 'Descendants');
  check(
    'descendants of Patrick reach his great-grandchildren',
    await q<boolean>(
      t,
      `[...document.querySelectorAll(${JSON.stringify(CARDS)})].some((b) => b.getAttribute('aria-label').startsWith('Nora Walsh'))`,
    ),
  );
  await page.click('Ben Walsh');
  await wait(1000);
  check('the trail goes back', (await crumbNow(t)) === 'Ben Walsh');
  await show(t, 'Pedigree');

  // ---- fold a branch away and show it again
  const all = await count(t, CARDS);
  await page.eval('document.querySelector(\'#main button[aria-expanded=true][aria-label^="Fold away the family past Maeve"]\').click()');
  await wait(900);
  const folded = await count(t, CARDS);
  check('folding a branch hides it', folded < all, `${all} -> ${folded}`);
  await page.eval(
    'document.querySelector(\'#main button[aria-expanded=false][aria-label^="Show more of the family past Maeve"]\').click()',
  );
  await wait(900);
  check('the arrow shows it again', (await count(t, CARDS)) >= all);

  // ---- add a father from an empty place
  await page.eval(
    "[...document.querySelectorAll('#main button[class*=slot]')].find((b) => b.textContent.includes('Add father') && b.textContent.includes('Dorothy Keane')).click()",
  );
  await page.until("document.querySelector('dialog[open]')", 'the add dialog');
  check('the dialog says who is added to whom', (await t.text('dialog[open]')).includes("Add Dorothy Keane's father"));
  check(
    'a new father is a male unless you change it',
    await q<boolean>(t, "[...document.querySelectorAll('dialog[open] select')].some((s) => s.value === 'male')"),
  );
  await set(t, 'Name', 'Edward Keane Senior');
  await set(t, 'Born', '1878');
  await set(t, 'Died', '1950');
  await t.shot('add-father-1440.png');
  await page.eval("[...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent.trim() === 'Add').click()");
  await page.until("!document.querySelector('dialog[open]')", 'the dialog to close', 6000);
  await wait(1200);
  check(
    'the new father is on the tree',
    await q<boolean>(
      t,
      `[...document.querySelectorAll(${JSON.stringify(CARDS)})].some((b) => b.getAttribute('aria-label').startsWith('Edward Keane Senior'))`,
    ),
  );

  // ---- the home person is kept for this member
  await set(t, 'Start the tree with', 'Nora Walsh', true);
  await wait(1200);
  await openTree(t, 1440, 900);
  check('the home person is kept: the tree starts with Nora', (await crumbNow(t)) === 'Nora Walsh', await crumbNow(t));
  await set(t, 'Start the tree with', 'The tree', true);
  await wait(800);

  // ---- picture and PDF
  await page.click('Picture');
  await wait(1500);
  await page.click('PDF');
  await wait(2500);
  check('saving the picture and the PDF raised no error', !(await page.text()).includes('could not'), '');
  const pdf = await q<{ status: number; type: string; head: string }>(
    t,
    `(async () => { const cv=document.createElement('canvas'); cv.width=40; cv.height=30; const cx=cv.getContext('2d'); cx.fillStyle='#0e6a62'; cx.fillRect(0,0,40,30); const b=await new Promise((r)=>cv.toBlob(r,'image/jpeg',0.9)); const meta=await fetch('/api/session').then((r)=>r.json()).catch(()=>({})); const r=await fetch('/api/tree/pdf?title=Test',{method:'POST',headers:{'content-type':'image/jpeg','x-csrf-token':meta.csrf ?? ''},body:b}); const buf=new Uint8Array(await r.arrayBuffer()); return { status:r.status, type:r.headers.get('content-type') ?? '', head:String.fromCharCode(...buf.slice(0,5)) }; })()`,
  );
  check(
    'the server turns the drawn picture into a PDF',
    pdf.status === 200 && pdf.type === 'application/pdf' && pdf.head === '%PDF-',
    JSON.stringify(pdf),
  );

  // ---- every view at 1440 with Francis in focus (he has parents, a wife, children and grandchildren), then the fan by family line
  await openTree(t, 1440, 900);
  await focusOn(t, 'Francis Walsh');
  await shotsOfEveryView(t, '1440');
  await set(t, 'Colours', 'By family line', true);
  await wait(600);
  await t.shot('fan-chart-by-family-line-1440.png');
  await page.eval(
    'document.querySelector(\'#main svg[aria-label^="Fan chart"] g[role=button][data-g="1"]\').dispatchEvent(new MouseEvent(\'click\', { bubbles: true }))',
  );
  await wait(800);
  check('pressing a piece of the fan opens the panel', (await panelName(t)).length > 0);
  await t.shot('fan-chart-panel-1440.png');

  // ---- the phone
  await openTree(t, 375, 812);
  check(
    'a phone starts in the Portrait view',
    await q<boolean>(
      t,
      '[...document.querySelectorAll(\'[aria-label="Show the tree as"] button\')].find((b) => b.title === "Portrait").getAttribute("aria-pressed") === "true"',
    ),
  );
  const small = await q<number>(
    t,
    'Math.min(...[...document.querySelectorAll(\'#main [aria-label="Show the tree as"] button, #main [aria-label="Zoom"] button\')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)))',
  );
  check('buttons are at least 44 px on a phone', small >= 44, String(small));
  await focusOn(t, 'Francis Walsh');
  await shotsOfEveryView(t, '375');
  await show(t, 'Portrait');
  await page.eval(`document.querySelector(${JSON.stringify(CARDS)}).click()`);
  await wait(900);
  check(
    'on a phone the person opens in a sheet from the bottom',
    (await count(t, 'section[role=dialog][aria-labelledby="tree-panel-title"]')) === 1,
  );
  await t.shot('portrait-sheet-375.png');
  check('no errors in the console and no refused calls (Admin)', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));

  // ---- a Viewer: the same tree, no add buttons, no PDF
  await page.clearSite();
  await page.viewport(1440, 900);
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await page.fill('Email', VIEWER);
  await page.fill('Password', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
  await openTree(t, 1440, 900);
  check('Viewer: the tree draws', (await count(t, CARDS)) > 2);
  check('Viewer: no empty places to add parents', (await count(t, '#main button[class*=slot]')) === 0);
  check('Viewer: no PDF button (the role may not export)', !(await t.text('#main')).includes('PDF'));
  await focusOn(t, 'Francis Walsh');
  await show(t, 'Descendants');
  check(
    'Viewer: someone who may be alive is shown as Living',
    await q<boolean>(t, `[...document.querySelectorAll(${JSON.stringify(CARDS)})].some((b) => b.innerText.includes('Living'))`),
  );
  await t.shot('viewer-descendants-1440.png');
  await show(t, 'Pedigree');
  await page.eval(`document.querySelector(${JSON.stringify(CARDS + '[data-focus=true]')}).click()`);
  await wait(900);
  const vpanel = await t.text('#main section[aria-labelledby="tree-panel-title"]');
  check('Viewer: the panel has no Add or Edit', !vpanel.includes('Add a relative') && !/\bEdit\b/.test(vpanel), vpanel.slice(0, 200));
  await t.shot('viewer-pedigree-1440.png');
  await openTree(t, 375, 812);
  await t.shot('viewer-portrait-375.png');
  check('no errors in the console and no refused calls (Viewer)', t.noise().length === 0, JSON.stringify(t.noise()).slice(0, 400));
});
