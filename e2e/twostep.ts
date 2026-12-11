// Two-step sign-in with a QR code, in a real browser: turn it on in Settings (scan the QR code, type the code), keep the recovery codes,
// then sign out and back in, and the app asks for the authenticator code before it opens.
// Run:  node --env-file=.local/env e2e/twostep.ts        (the app must be built first: npm run build)
import { code } from '../server/src/totp.ts';
import { scenario, wait } from './harness.ts';

const EMAIL = 'maeve.walsh@walsh.example.test';
const step = (): number => Math.floor(Date.now() / 30000);

await scenario({ name: 'twostep', port: 8230, email: EMAIL }, async (t) => {
  const { page, check } = t;
  await t.open(
    '/app/settings?tab=signin',
    1440,
    900,
    "[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Turn on two-step'))",
  );
  await page.click('Turn on two-step sign-in');
  await page.until("document.querySelector('img[data-enrol-qr]')?.naturalWidth > 0", 'the QR code');
  check(
    'the set-up shows a QR code to scan, with a name for screen readers',
    await page.eval<boolean>(
      "(() => { const i = document.querySelector('img[data-enrol-qr]'); return i.src.startsWith('data:image/png') && i.naturalWidth >= 150 && i.alt.length > 10; })()",
    ),
  );
  const secret = (await t.text('form code')).trim();
  check(
    'the key is also shown, for apps that cannot scan',
    /^[A-Z2-7]{16,}$/.test(secret),
    secret.length ? `${secret.length} characters` : 'no key',
  );
  check(
    'the set-up fits on a phone too',
    await (async () => {
      await page.viewport(390, 844);
      await wait(300);
      const ok = await t.fits();
      await page.viewport(1440, 900);
      return ok;
    })(),
  );
  await t.shot('twostep-01-qr.png');

  await page.fill('Code from your authenticator app', code(secret, Date.now()));
  const used = step();
  await page.eval("document.querySelector('img[data-enrol-qr]').closest('form').requestSubmit()");
  await page.until("document.body.innerText.includes('I have saved them')", 'the recovery codes');
  const codes = await page.eval<number>("document.querySelectorAll('ul.mono li').length");
  check('after the right code it is on, and 8 recovery codes are shown once', codes === 8, `${codes} codes`);
  await t.shot('twostep-02-recovery.png');
  await page.click('I have saved them');
  await page.until("document.body.innerText.includes('On. You are asked for a code')", 'the setting saying On');
  check('Settings now says two-step sign-in is on', true);

  // sign out and back in: the password alone is not enough
  await page.clearSite();
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await page.fill('Email', EMAIL);
  await page.fill('Password', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  const BOX = 'input[aria-label="Code from your authenticator app"]';
  await page.until(`document.querySelector('${BOX}')`, 'the code step', 15000);
  // the sign-in code box has no visible label (six digit boxes are drawn over it), so it is typed into by its name
  const type = (v: string): Promise<unknown> =>
    page.eval(
      `(() => { const el = document.querySelector('${BOX}'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
  check('after the password, the app asks for the authenticator code', true);
  await t.shot('twostep-03-code.png');

  await type('000000');
  await page.eval("document.getElementById('mfa').requestSubmit()");
  await page.until("document.body.innerText.includes('That code is not right')", 'the wrong-code message');
  check('a wrong code is refused in plain words', true);

  while (step() === used) await wait(1000); // a code is used once, so wait for the app's next code
  await type(code(secret, Date.now()));
  await page.eval("document.getElementById('mfa').requestSubmit()");
  await page.until("location.pathname.startsWith('/app') && document.querySelector('h1')", 'the app after the code', 15000);
  check('the right code opens the app', true);
  check(
    'no errors in the console',
    t.noise('401', 'That code is not right').length === 0,
    t.noise('401', 'That code is not right').slice(0, 3).join(' | '),
  );
});
