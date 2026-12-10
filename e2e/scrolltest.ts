// Opens every menu page of one sample account at a given window size and tries to scroll it with a real mouse wheel.
// A page is "stuck" when it has more content than fits but the wheel moves nothing, or when content is cut off below the last scroll position.
// Run:  MENU_EMAIL=sam.okafor@walsh.example.test SCROLL_W=1366 SCROLL_H=700 node --env-file=.local/env e2e/scrolltest.ts
import { scenario, wait } from './harness.ts';

const email = process.env.MENU_EMAIL ?? 'sam.okafor@walsh.example.test';
const W = Number(process.env.SCROLL_W) || 1366;
const H = Number(process.env.SCROLL_H) || 700;
const port = Number(process.env.E2E_PORT) || 8160;

interface Probe {
  docScroll: number;
  docMax: number;
  mainScroll: number;
  mainMax: number;
  cutOff: number;
  scrollers: string[];
}

const PROBE = `(() => {
  const se = document.scrollingElement || document.documentElement;
  const main = document.querySelector('#main');
  const scr = [...document.querySelectorAll('*')].filter((e) => {
    const o = getComputedStyle(e).overflowY;
    return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 60;
  });
  // The lowest point of any visible thing inside the main area, measured from the top of the whole page content.
  let low = 0;
  const base = main ? main.getBoundingClientRect().top + (main.scrollTop || 0) : 0;
  for (const e of (main ? main.querySelectorAll('*') : [])) {
    const r = e.getBoundingClientRect();
    if (r.height > 0 && r.width > 0) low = Math.max(low, r.bottom + (main.scrollTop || 0) - base + (main.getBoundingClientRect().top));
  }
  const reach = (se.scrollTop || 0) + innerHeight;
  const mainReach = main ? main.getBoundingClientRect().top + main.clientHeight + (main.scrollTop || 0) : 0;
  return {
    docScroll: Math.round(se.scrollTop || 0),
    docMax: Math.round(se.scrollHeight - innerHeight),
    mainScroll: Math.round(main ? main.scrollTop : 0),
    mainMax: Math.round(main ? main.scrollHeight - main.clientHeight : 0),
    cutOff: Math.round(Math.max(0, low - Math.max(reach, mainReach))),
    scrollers: scr.slice(0, 4).map((e) => e.tagName + '.' + String(e.className).slice(0, 18) + '#' + e.id + ' ' + e.scrollHeight + '/' + e.clientHeight),
  };
})()`;

await scenario({ name: `scroll-${W}x${H}`, port, email }, async (t) => {
  const { page, check } = t;
  const me = await page.eval<{ accountType: string; nav: { key: string; to: string }[] }>("fetch('/api/session').then((r) => r.json())");
  await page.viewport(W, H);
  await page.goto(`${t.base}${me.nav[0]?.to ?? '/app/home'}`);
  await page.until("document.querySelector('nav a')", 'the sidebar', 12000);
  await wait(900);
  const side = await page.eval<string[]>(
    "[...new Set([...document.querySelectorAll('nav a[href^=\"/\"]')].filter((x) => x.offsetParent !== null).map((x) => x.getAttribute('href')))]",
  );
  const extra = (process.env.EXTRA ?? '').split(',').filter(Boolean);
  const pages = [...me.nav.map((n) => n.to), ...side, ...extra].filter((to, i, a) => a.indexOf(to) === i);
  console.log(`ACCOUNT ${me.accountType}: ${pages.length} pages at ${W}x${H}`);
  let stuck = 0;
  for (const to of pages) {
    await page.goto(`${t.base}${to}`);
    await page.until("document.querySelector('h1,h2')", to, 12000).catch(() => undefined);
    await wait(900);
    const before = await page.eval<Probe>(PROBE);
    // A real wheel turn in the middle of the page, then one over the sidebar-free right side.
    for (const x of [Math.round(W * 0.6), Math.round(W * 0.85)]) {
      for (let i = 0; i < 4; i++) {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: Math.round(H * 0.5), deltaX: 0, deltaY: 400 });
        await wait(120);
      }
    }
    await wait(300);
    const after = await page.eval<Probe>(PROBE);
    await page.eval(
      '(document.scrollingElement || document.documentElement).scrollTo(0, 0); document.querySelector("#main")?.scrollTo(0, 0)',
    );
    await t.shot(`scroll-${W}x${H}-${to.replace(/[^a-z0-9]+/gi, '_')}.png`);
    const room = Math.max(before.docMax, before.mainMax);
    const moved = after.docScroll - before.docScroll + (after.mainScroll - before.mainScroll);
    const isStuck = (room > 8 && moved === 0) || after.cutOff > 12;
    if (isStuck) stuck++;
    console.log(
      `${isStuck ? 'STUCK' : 'ok   '} ${to}  room ${room}  moved ${moved}  cut-off ${after.cutOff}  ${isStuck ? JSON.stringify(after) : ''}`,
    );
  }
  // The left menu is its own scroll area: it must scroll with the wheel, and its last link must end up fully visible, not under the trial box.
  await page.goto(`${t.base}${me.nav[0]?.to ?? '/app/home'}`);
  await page.until("document.querySelector('nav.side')", 'the sidebar', 12000);
  await wait(900);
  const SIDE = `(() => {
    const s = document.querySelector('nav.side');
    if (!s) return null;
    const links = [...s.querySelectorAll('a.nav')].filter((a) => a.offsetParent !== null);
    const last = links[links.length - 1];
    const meter = [...s.children].find((c) => c !== s.querySelector('.logo-block') && c.getAttribute('role') !== 'group');
    const mr = meter ? meter.getBoundingClientRect() : null;
    const lr = last ? last.getBoundingClientRect() : null;
    const hidden = links.filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > innerHeight || (mr !== null && r.bottom > mr.top + 1 && r.top < mr.bottom); }).length;
    return { top: Math.round(s.scrollTop), max: Math.round(s.scrollHeight - s.clientHeight), links: links.length, hidden, lastBottom: lr ? Math.round(lr.bottom) : 0, meterTop: mr ? Math.round(mr.top) : 0, vh: innerHeight };
  })()`;
  const s0 = await page.eval<{
    top: number;
    max: number;
    links: number;
    hidden: number;
    lastBottom: number;
    meterTop: number;
    vh: number;
  } | null>(SIDE);
  if (s0) {
    for (let i = 0; i < 6; i++) {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 100, y: Math.round(H * 0.45), deltaX: 0, deltaY: 300 });
      await wait(120);
    }
    await wait(300);
    const s1 = await page.eval<{ top: number; max: number; links: number; hidden: number; lastBottom: number; meterTop: number }>(SIDE);
    console.log(`SIDEBAR before ${JSON.stringify(s0)}`);
    console.log(`SIDEBAR after wheel ${JSON.stringify(s1)}`);
    await t.shot(`scroll-${W}x${H}-sidebar-bottom.png`);
    check(`the left menu scrolls with the wheel at ${W}x${H}`, s0.max === 0 || s1.top > 0, `max ${s0.max}, moved to ${s1.top}`);
    check(
      `the last menu link is fully visible after scrolling the menu at ${W}x${H}`,
      s1.lastBottom <= (s1.meterTop || s0.vh) + 1,
      `last link ends at ${s1.lastBottom}, trial box starts at ${s1.meterTop}`,
    );
  }
  check(`no page is stuck at ${W}x${H}`, stuck === 0, `${stuck} stuck`);
});
