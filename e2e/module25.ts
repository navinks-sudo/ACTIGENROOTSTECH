// Screens of the Module 2 and 5 work (album pages, photo panels, faces, People in the Studio for Enterprise and Archives), at desktop and
// phone width. Usage: node --env-file=.local/env e2e/module25.ts <out-dir>. Signs in as the sample people; the password is read from the
// environment and never printed.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';

const base = process.env.E2E_BASE ?? `http://127.0.0.1:${process.env.ACTIGEN_PORT ?? '8090'}`;
const out = resolve(process.argv[2] ?? join(import.meta.dirname, '..', 'evidence', 'module2-5'));
mkdirSync(out, { recursive: true });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function as(email: string, run: (b: Browser) => Promise<void>): Promise<void> {
  const b = await Browser.launch();
  try {
    await b.viewport(1440, 900);
    await b.goto(`${base}/signin`);
    await b.until("document.querySelector('input[type=password]')", 'sign-in form');
    await b.fill('Email', email);
    await b.fill('Password', process.env.SEED_PASSWORD ?? '');
    await b.eval("document.querySelector('button[type=submit]').click()");
    await b.until("!location.pathname.startsWith('/signin')", 'the app after sign in', 15000);
    await wait(800);
    await run(b);
  } finally {
    await b.close();
  }
}
async function shoot(b: Browser, name: string, route: string, ready: string): Promise<void> {
  for (const [w, h, tag] of [
    [1440, 900, 'desktop'],
    [390, 844, 'phone'],
  ] as const) {
    await b.viewport(w, h);
    await b.goto(`${base}${route}`);
    await b.until(ready, `${name} ready`, 15000);
    await wait(900);
    await b.shot(join(out, `${name}-${tag}.png`));
    console.log(`${name}-${tag}.png`);
  }
}
const firstPhoto = async (b: Browser): Promise<string> =>
  b.eval<string>(
    "fetch('/api/files?limit=50&offset=0&kind=photo',{credentials:'include'}).then(r=>r.json()).then(j=>(j.files&&j.files[0]&&j.files[0].id)||'')",
  );

await as('maeve.walsh@walsh.example.test', async (b) => {
  const id = await firstPhoto(b);
  await shoot(b, 'individual-albums', '/app/albums/split', "document.querySelector('h1')");
  if (id) {
    await shoot(b, 'individual-album-page', `/app/albums/${id}`, "document.querySelector('img[alt]')");
    await shoot(b, 'individual-photo-panels', `/app/files/${id}`, "document.body.innerText.includes('About this photo')");
  }
  await shoot(b, 'individual-faces', '/app/faces', "document.body.innerText.includes('for this space')");
});
await as('helen.ashford@harbourlane.example.test', async (b) => {
  const id = await firstPhoto(b);
  await shoot(b, 'enterprise-people', '/studio/people', "document.body.innerText.includes('for this space')");
  if (id) {
    await shoot(b, 'enterprise-album', `/studio/files/${id}/album`, "document.body.innerText.includes('The page')");
    await shoot(b, 'enterprise-photo-panels', `/studio/files/${id}/read`, `!!document.getElementById('about-${id}')`);
  }
});
await as('ruth.calder@larkfield.example.test', async (b) => {
  await shoot(b, 'archives-people', '/studio/people', "document.body.innerText.includes('People and faces')");
  await shoot(b, 'archives-tool-redirect', '/app/tools/12', "location.pathname.startsWith('/studio/tools/')");
});
