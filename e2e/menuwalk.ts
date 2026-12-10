// Opens every menu item of one sample account and says what each screen did: loaded, crashed, "not found", or marked itself as not connected.
// It only reads. Run once per account:  MENU_EMAIL=ruth.calder@larkfield.example.test node --env-file=.local/env e2e/menuwalk.ts
import { scenario, wait } from './harness.ts';

const email = process.env.MENU_EMAIL ?? 'sam.okafor@walsh.example.test';
const port = Number(process.env.E2E_PORT) || 8140;

interface Seen {
  to: string;
  key: string;
  heading: string;
  crashed: boolean;
  notFound: boolean;
  wide: boolean;
  controls: number;
  state: string;
}

await scenario({ name: `menuwalk-${email.split('@')[1]?.split('.')[0] ?? 'x'}`, port, email }, async (t) => {
  const { page, check } = t;
  const me = await page.eval<{ accountType: string; roleLabel: string; nav: { key: string; to: string; group: string }[] }>(
    "fetch('/api/session').then((r) => r.json())",
  );
  // The menu the person sees is what is drawn in the sidebar (Enterprise uses the Studio menu), so read it from the page as well as from the session.
  await page.goto(`${t.base}${me.nav[0]?.to ?? '/app/home'}`);
  await page.until("document.querySelector('nav.side a, nav a')", 'the sidebar', 12000);
  await wait(900);
  const side = await page.eval<string[]>(
    "[...new Set([...document.querySelectorAll('nav a[href^=\"/\"]')].filter((x) => x.offsetParent !== null).map((x) => x.getAttribute('href')))]",
  );
  const items = [...me.nav.map((n) => ({ key: n.key, to: n.to })), ...side.map((to) => ({ key: 'sidebar', to }))].filter(
    (n, i, a) => a.findIndex((m) => m.to === n.to) === i,
  );
  console.log(`SIDEBAR ${side.length} links drawn on the first page`);
  console.log(`ACCOUNT ${me.accountType} / ${me.roleLabel}: ${me.nav.length} menu items, ${items.length} different addresses`);
  const seen: Seen[] = [];
  for (const n of items) {
    await page.viewport(1440, 900);
    await page.goto(`${t.base}${n.to}`);
    await page.until("document.querySelector('h1,h2,[role=alert]')", n.to, 12000).catch(() => undefined);
    await wait(900);
    const s = await page.eval<Omit<Seen, 'to' | 'key'>>(`(() => {
      const main = document.querySelector('#main') ?? document.body;
      const txt = main.innerText;
      return {
        heading: (document.querySelector('h1')?.innerText ?? document.querySelector('h2')?.innerText ?? '').slice(0, 60),
        crashed: !!document.querySelector('[role=alert]') && /went wrong/.test(txt),
        notFound: /Page not found/.test(txt),
        wide: document.documentElement.scrollWidth > window.innerWidth + 1,
        controls: [...main.querySelectorAll('button,a[href],input,select,textarea')].filter((e) => e.offsetParent !== null).length,
        state: /Not connected/.test(txt) ? 'has Not connected' : /Sample/.test(txt) ? 'has Sample' : 'plain',
      };
    })()`);
    await t.shot(`menuwalk-${me.accountType}-${String(seen.length + 1).padStart(2, '0')}.png`);
    seen.push({ to: n.to, key: n.key, ...s });
    console.log(`PAGE ${n.to} | ${s.heading} | ${s.state} | ${s.controls} controls`);
    check(`${n.key}  ${n.to}  "${s.heading}"`, !s.crashed && !s.notFound && s.heading.length > 0 && !s.wide, JSON.stringify(s));
  }
  // A real click on the real sidebar link, for the first few, so the links themselves are proven (not only the addresses).
  await page.viewport(1440, 900);
  await page.goto(`${t.base}${items[0]?.to ?? '/'}`);
  await page.until("document.querySelector('h1,h2')", 'first page', 12000);
  let clicked = 0;
  let moved = 0;
  for (const n of side.slice(0, 14).map((to) => ({ to }))) {
    const ok = await page.eval<boolean>(`(() => {
      const a = [...document.querySelectorAll('aside a[href], nav a[href]')].find((x) => x.getAttribute('href') === ${JSON.stringify(n.to)} && x.offsetParent !== null);
      if (!a) return false;
      a.click();
      return true;
    })()`);
    if (!ok) continue;
    clicked++;
    await wait(700);
    if ((await page.eval<string>('location.pathname')) === n.to.split('?')[0]) moved++;
  }
  check(`sidebar links clicked for real: ${moved} of ${clicked} went where they say`, clicked > 0 && moved === clicked);
  const bad = seen.filter((s) => s.crashed || s.notFound || !s.heading || s.wide);
  console.log(
    `SUMMARY ${me.accountType}: opened ${seen.length}; problems ${bad.length}; ` +
      `marked Not connected ${seen.filter((s) => s.state === 'has Not connected').length}; sample ${seen.filter((s) => s.state === 'has Sample').length}; plain ${seen.filter((s) => s.state === 'plain').length}`,
  );
  console.log(`CONSOLE ${t.noise().length} line(s) of console or refused-call noise`);
});
