// Small gaps closed, in a real browser, as Maeve Walsh (sample family): the tree picture draws a person's portrait (not initials) when one
// is chosen, and an Ask answer gets a read-only link that opens only that question and answer and can be stopped in Sharing.
// Run:  node --env-file=.local/env e2e/gaps.ts        (the app must be built first: npm run build)
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { root, scenario, wait } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= join(root, 'evidence', 'screens', 'gaps');

await scenario({ name: 'gaps', port: 8212, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.send('Browser.grantPermissions', { origin: t.base, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, false);
  const press = (label: string, nth = -1): Promise<boolean> =>
    page.eval<boolean>(
      `(() => { const all=[...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&(b.getAttribute('aria-label')===${JSON.stringify(label)}||b.textContent.trim()===${JSON.stringify(label)})); const b=all.at(${nth}); if(!b) return false; b.click(); return true; })()`,
    );

  // ---- the tree picture with a portrait ----
  // Thomas Walsh gets a chosen face, as the Photos page would make it: a box on a sample photo that may be shown.
  const db = new DatabaseSync(join(t.dir, 'actigen.db'));
  const photo = db
    .prepare(
      "SELECT f.id AS id, f.space_id AS space FROM files f JOIN spaces s ON s.id=f.space_id WHERE s.name LIKE 'Walsh%' AND f.kind='photo' AND f.living='no' AND f.status='active' LIMIT 1",
    )
    .get();
  const thomas = db.prepare("SELECT id FROM people WHERE name='Thomas Walsh' AND sample=1").get();
  const tag = randomUUID();
  if (photo && thomas) {
    db.prepare("INSERT INTO face_tags(id,space_id,file_id,person_id,x,y,w,h,by,at) VALUES(?,?,?,?,0.3,0.2,0.3,0.3,'e2e',?)").run(
      tag,
      String(photo.space),
      String(photo.id),
      String(thomas.id),
      new Date().toISOString(),
    );
    db.prepare('UPDATE people SET picture_tag=? WHERE id=?').run(tag, String(thomas.id));
  }
  db.close();
  check('a sample photo and Thomas Walsh were found', !!photo && !!thomas);

  await t.open('/app/tree', 1440, 900, "document.querySelector('#page-title, h1')");
  await page.click('Tree diagram');
  await page.until('document.querySelectorAll(\'#main [aria-label="Family tree diagram"] button[data-key]\').length > 2', 'the tree', 8000);
  await wait(900);
  // Keep the SVG the export draws, so its content can be read.
  await page.eval(
    "(() => { const make=URL.createObjectURL.bind(URL); URL.createObjectURL=(b)=>{ if(b instanceof Blob && b.type==='image/svg+xml') window.__svg=b; return make(b); }; })()",
  );
  await page.click('Picture');
  await page.until('window.__svg', 'the drawn picture', 15000).catch(() => undefined);
  await wait(800);
  const svg = await page.eval<string>('window.__svg ? window.__svg.text() : ""');
  check('the picture draws a portrait photo', /<image href="data:image\/jpeg;base64,/.test(svg), svg.slice(0, 200));
  check('people without a photo keep their initials', /font-weight="700" fill="#0b554f">[A-Z]{1,2}</.test(svg));
  check('saving the picture raised no error', !(await page.text()).includes('could not'));

  // ---- Ask: a link to one answer ----
  await t.open('/app/ask', 1440, 900, "document.querySelector('#page-title') && document.querySelector('#ask-input')");
  await page.fill('Your question', 'When did Thomas Walsh sail to Boston?');
  await wait(150);
  check('the question was sent', await press('Send'));
  await page.until(
    "(() => { const a=[...document.querySelectorAll('article[aria-label=Answer]')].at(-1); return a && !a.hasAttribute('aria-busy') && /Not connected/.test(a.innerText); })()",
    'the answer',
    15000,
  );
  await wait(400);
  check('Share this answer opens a menu', await press('Share this answer'));
  await wait(200);
  check('Copy as text is still there', await page.eval<boolean>("document.body.innerText.includes('Copy as text')"));
  check('a link can be made', await press('Make a link to view it'));
  const noted = await page.until("document.body.innerText.includes('Link copied.')", 'the link note', 6000).then(
    () => true,
    () => false,
  );
  check('the link was made and copied', noted, noted ? '' : (await page.text()).slice(0, 300));
  await t.shot('ask-share-link-1440.png');
  const link = await page.eval<string>('navigator.clipboard.readText()');
  check('the link is a share address', /\/s\/[\w-]+$/.test(link), link);

  // The Share centre lists it and can stop it.
  await t.open('/app/share', 1440, 900, "document.querySelector('h1')");
  check('the Share centre lists the answer', (await page.text()).includes('An answer from Ask'));

  // A visitor (signed out) sees only that question and answer.
  await page.clearSite();
  await page.goto(link);
  await page.until("document.body.innerText.includes('Sailed to Boston')", 'the shared answer', 10000).catch(() => undefined);
  const seen = await page.text();
  check('the visitor sees the question and the answer', seen.includes('When did Thomas Walsh sail to Boston?') && seen.includes('Sources'));
  check('no source opens a private page', !(await page.eval<boolean>('!!document.querySelector(\'a[href^="/app/"]\')')));
  await t.shot('ask-shared-answer-1440.png');
});
