// The Module 2 and 5 screens (album pages, photo panels, faces, People in the Studio for Enterprise and Archives) in a real browser, at desktop
// and phone width, on a private copy of the app. Each screen must open, fit the window and stay free of errors; a picture of each goes to
// evidence/module2-5. Run: node --env-file=.local/env e2e/module25.ts. The password is read from the environment and never printed.
import { resolve } from 'node:path';
import { root, scenario, wait, type Run } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= resolve(root, 'evidence', 'module2-5');

/** Signs out and signs in as another sample person. */
async function as(t: Run, email: string): Promise<void> {
  const { page } = t;
  await page.clearSite();
  await page.viewport(1440, 900);
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await page.fill('Email', email);
  await page.fill('Password', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
}
/** Opens a screen at desktop and phone width; it must get ready, fit, and leave no console error or refused call. */
async function shoot(t: Run, name: string, route: string, ready: string): Promise<void> {
  for (const [w, h, tag] of [
    [1440, 900, 'desktop'],
    [390, 844, 'phone'],
  ] as const) {
    t.page.seen.console.length = 0;
    t.page.seen.refused.length = 0;
    const ok = await t.open(route, w, h, ready).then(
      () => true,
      () => false,
    );
    t.check(`${name} at ${tag}: opens`, ok, route);
    if (!ok) continue;
    t.check(`${name} at ${tag}: nothing runs off the side`, await t.fits());
    t.check(`${name} at ${tag}: no console errors or refused calls`, t.noise().length === 0, t.noise().join(' | ').slice(0, 300));
    await t.shot(`${name}-${tag}.png`);
  }
}
const firstPhoto = (t: Run): Promise<string> =>
  t.page.eval<string>(
    "fetch('/api/files?limit=50&offset=0&kind=photo',{credentials:'include'}).then(r=>r.json()).then(j=>(j.files&&j.files[0]&&j.files[0].id)||'')",
  );

await scenario({ name: 'module25', port: 8155, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  await wait(300);
  let id = await firstPhoto(t);
  t.check('Individual: the sample space has a photo', id.length > 0);
  await shoot(t, 'individual-albums', '/app/albums/split', "document.querySelector('h1')");
  if (id) {
    await shoot(t, 'individual-album-page', `/app/albums/${id}`, "document.querySelector('img[alt]')");
    await shoot(t, 'individual-photo-panels', `/app/files/${id}`, "document.body.innerText.includes('About this photo')");
  }
  await shoot(t, 'individual-faces', '/app/faces', "document.body.innerText.includes('for this space')");

  await as(t, 'helen.ashford@harbourlane.example.test');
  id = await firstPhoto(t);
  t.check('Enterprise: the sample space has a photo', id.length > 0);
  await shoot(t, 'enterprise-people', '/studio/people', "document.body.innerText.includes('for this space')");
  if (id) {
    await shoot(t, 'enterprise-album', `/studio/files/${id}/album`, "document.body.innerText.includes('The page')");
    await shoot(t, 'enterprise-photo-panels', `/studio/files/${id}/read`, `!!document.getElementById('about-${id}')`);
  }

  await as(t, 'ruth.calder@larkfield.example.test');
  await shoot(t, 'archives-people', '/studio/people', "document.body.innerText.includes('People and faces')");
  await shoot(t, 'archives-tool-redirect', '/app/tools/12', "location.pathname.startsWith('/studio/tools/')");
});
