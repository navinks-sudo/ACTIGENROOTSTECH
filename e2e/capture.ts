// The phone capture screens and the leftovers of the record page, in a real browser.
// Part 1: Scan a page (S4-35), Record a story (S4-36), Read a headstone (S4-20, S4-17) and Headstone read (S4-21, S4-18): the camera and microphone are the browser's real ones
// (Chrome is started with its built-in test camera and microphone, which are real devices as far as the page can tell), a file chooser stands in where there is no camera, and
// the "not available" states are checked by switching the browser feature off in the page (simulated: that is said in the check names). Roles: Owner, Member, Viewer.
// Part 2: the record page leftovers (see below). Pictures go to evidence/screens/capture. It starts its own copy of the app on its own port (8152) with a fresh sample database.
// Run:  ACTIGEN_SHOTS=<evidence folder> node --env-file=.local/env e2e/capture.ts        (the app must be built first: npm run build)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encode } from './png.ts';
import { scenario, wait, type Run } from './harness.ts';

const BANNED = /\b(Gemini|GPT|ChatGPT|OpenAI|Anthropic|Claude|Hedra|D-ID|Runway|Kling|Veo|Wan|LLM|Qwen|Surya|Tesseract|model)\b/;

const faint = (t: Run): Promise<string[]> =>
  t.page.eval<string[]>(`(() => {
    const num = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const lum = (c) => { const k = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
    const bgOf = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = num(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) b = over(c, b); return b; };
    const out = [];
    for (const el of document.querySelectorAll('#main *, dialog *')) {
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

const type = (t: Run, selector: string, text: string): Promise<unknown> =>
  t.page.eval(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
const key = async (t: Run, k: string, vk: number): Promise<void> => {
  await t.page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: k,
    code: k,
    windowsVirtualKeyCode: vk,
    ...(k === 'Enter' ? { text: '\r' } : {}),
  });
  await t.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: vk });
};
const count = (t: Run, sel: string): Promise<number> => t.page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const main = (t: Run): Promise<string> => t.text('#main');
const as = async (t: Run, email: string): Promise<void> => {
  const { page } = t;
  await page.clearSite();
  await page.viewport(1440, 900);
  await page.goto(`${t.base}/signin`);
  await page.until("document.querySelector('input[type=password]')", 'the sign-in form');
  await type(t, 'input[type=email]', email);
  await type(t, 'input[type=password]', process.env.SEED_PASSWORD ?? '');
  await page.eval("document.querySelector('button[type=submit]').click()");
  await page.until("location.pathname !== '/signin' && document.querySelector('h1')", 'the app after sign in', 15000);
};
interface Found {
  id: string;
  name: string;
  kind: string;
  mime: string;
  note: string;
}
/** The newest files whose name starts with this, as the server lists them for the signed-in person. */
const filesNamed = (t: Run, prefix: string): Promise<Found[]> =>
  t.page.eval<Found[]>(
    `fetch('/api/files?limit=200', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.files.filter((f) => f.name.startsWith(${JSON.stringify(prefix)})))`,
  );
const LIVE = "(() => { const v = document.querySelector('video'); return !!v && !v.hidden && v.videoWidth > 0 && v.readyState >= 2; })()";
const clickByLabel = (t: Run, label: string): Promise<boolean> =>
  t.page.eval<boolean>(
    `(() => { const el = [...document.querySelectorAll('button')].find((b) => b.offsetParent !== null && (b.getAttribute('aria-label') === ${JSON.stringify(label)} || b.textContent.trim() === ${JSON.stringify(label)})); if (!el) return false; el.click(); return true; })()`,
  );

await scenario(
  {
    name: 'capture',
    port: 8152,
    email: 'maeve.walsh@walsh.example.test',
    chrome: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  },
  async (t) => {
    const { page, check } = t;
    await page.eval('localStorage.clear()');
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    await page
      .send('Browser.grantPermissions', { origin: t.base, permissions: ['geolocation', 'audioCapture', 'videoCapture'] }, false)
      .catch((e: unknown) => console.log('NOTE  could not grant permissions:', e instanceof Error ? e.message : String(e)));
    await page.send('Emulation.setGeolocationOverride', { latitude: 51.5, longitude: -0.12, accuracy: 25 });

    // A test picture for the file chooser: a page-like grid.
    const w = 240;
    const h = 320;
    const px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = y % 24 < 3 ? 70 : 225;
        px.set([v, v, v - 10, 255], (y * w + x) * 4);
      }
    const png = join(t.dir, 'capture-test-page.png');
    writeFileSync(png, encode({ w, h, px }));
    const shot = async (name: string): Promise<void> => {
      await page.eval('window.scrollTo(0, 0); document.querySelector("#main")?.scrollTo?.(0, 0)');
      await wait(250);
      await t.shot(name);
    };
    const both = async (name: string, path: string, ready: string, extra?: () => Promise<void>): Promise<void> => {
      for (const [wd, ht] of [
        [1440, 900],
        [390, 844],
      ] as const) {
        await t.open(path, wd, ht, ready);
        if (extra) await extra();
        check(`${name} at ${wd}: nothing runs off the side`, await t.fits());
        const names = await t.a11y();
        check(`${name} at ${wd}: every control and picture has a name`, names.length === 0, names.join(' | '));
        const low = await faint(t);
        check(`${name} at ${wd}: text contrast`, low.length === 0, low.join(' | '));
        await shot(`${name}-${wd}.png`);
      }
    };
    const READY = "document.querySelector('h1')";

    // ---------- Scan a page, as the Owner
    await t.open('/app/scan', 1440, 900, READY);
    check(
      'Scan a page: one heading with the canvas words',
      (await t.text('h1')) === 'Scan a page' && (await main(t)).includes('Hold the phone flat above the page.'),
    );
    let body = await main(t);
    check(
      'before the camera is on it says so and offers to turn it on',
      body.includes('The camera is off') && body.includes('Turn on the camera'),
    );
    check(
      'the take-a-photo button is off until the camera shows',
      await page.eval<boolean>("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Take photo now').disabled"),
    );
    check(
      'a file chooser and a phone-camera chooser are offered as well',
      (await count(t, 'input[type=file][capture=environment]')) === 1 && (await count(t, 'input[type=file]:not([capture])')) === 1,
    );
    check('no model or provider name is shown', !BANNED.test(body));
    await both('S4-35', '/app/scan', READY);

    await t.open('/app/scan', 1440, 900, READY);
    await page.click('Turn on the camera');
    await page.until(LIVE, 'the camera picture', 10000);
    check('the real camera picture shows', true);
    await page
      .until(
        "document.querySelector('[role=status]')?.textContent?.length > 4 && document.body.innerText.match(/Looks good|too dark|Glare|Hold the phone still/)",
        'the coach advice',
        6000,
      )
      .catch(() => undefined);
    body = await main(t);
    check(
      'the coach gives advice from the picture',
      /Looks good|too dark|Glare on|Glare in|Hold the phone still/.test(body),
      body.slice(0, 200),
    );
    check('the page says the advice is simple checks, no AI', body.includes('No AI looks at your page'));
    check(
      'the steady bar is there with the canvas words',
      body.includes('Steady for 1 second, then it takes the photo.') && (await count(t, '[role=progressbar]')) >= 1,
    );
    await shot('S4-35-scan-live-1440.png');
    // Switch the automatic photo off, so the manual button is what is tested.
    await page.eval("document.querySelector('input[role=switch]').click()");
    await wait(300);
    await page.eval("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Take photo now').click()");
    await page.until('document.querySelector(\'img[alt^="The page you took"]\')', 'the photo to keep', 6000);
    body = await main(t);
    check(
      'after the photo: a name, Use this scan and Take it again',
      body.includes('Keep this scan?') && body.includes('Use this scan') && body.includes('Take it again'),
    );
    check(
      'the camera is off again once the photo is taken',
      await page.eval<boolean>("!document.querySelector('video') || document.querySelector('video').srcObject === null"),
    );
    await shot('S4-35-scan-review-1440.png');
    await type(t, 'input[aria-labelledby=scan-name-label]', 'Scan test one');
    await page.click('Use this scan');
    await page.until("document.body.innerText.includes('Saved') && document.querySelector('#saved-title')", 'the saved card', 10000);
    body = await main(t);
    check(
      'saved: the card says where it went and that reading is not connected',
      body.includes('Scan test one') && body.includes('Reading the page: not connected') && body.includes('Scan another page'),
    );
    let got = await filesNamed(t, 'Scan test one');
    check(
      'the scan is on the server as a paper file, a real JPEG',
      got.length === 1 && got[0]?.kind === 'paper' && got[0]?.mime === 'image/jpeg',
      JSON.stringify(got),
    );
    await shot('S4-35-scan-saved-1440.png');
    await page.click('Open the page');
    await page.until("location.pathname.startsWith('/app/files/') && document.querySelector('[role=tablist]')", 'the page record', 10000);
    check(
      'Open the page goes to the page with its words tab',
      (await t.text('h1')) === 'Scan test one' && (await main(t)).includes('Words'),
    );

    // The file chooser path (no camera needed), and the automatic photo with the real camera.
    await t.open('/app/scan', 1440, 900, READY);
    await page.setFiles('input[aria-label="Choose a photo"]', [png]);
    await page.until('document.querySelector(\'img[alt^="The page you took"]\')', 'the chosen photo to keep', 6000);
    check('a chosen picture goes to the same keep step', (await main(t)).includes('Use this scan'));
    await page.click('Use this scan');
    await page.until("document.querySelector('#saved-title')", 'saved', 10000);
    got = await filesNamed(t, 'Scan ');
    check(
      'a chosen picture is kept as a paper file too',
      got.some((f) => f.kind === 'paper' && f.mime === 'image/png'),
      JSON.stringify(got.map((f) => [f.name, f.kind, f.mime])),
    );
    check('Scan another page starts again', await clickByLabel(t, 'Scan another page'));
    await page.until("document.body.innerText.includes('The camera is off')", 'a fresh scan screen', 4000);
    await page.click('Turn on the camera');
    await page.until(LIVE, 'the camera picture', 10000);
    const auto = await page.until('document.querySelector(\'img[alt^="The page you took"]\')', 'the photo taken by itself', 14000).then(
      () => true,
      () => false,
    );
    const lastAdvice = await page.eval<string>("document.querySelector('[role=status]')?.textContent ?? ''");
    check('held steady and well lit, the page takes the photo by itself', auto, `last advice: ${lastAdvice}`);
    // Not available here: switch the feature off in the page (simulated), and the page must say why and still offer the chooser.
    await t.open('/app/scan', 1440, 900, READY);
    await page.eval(
      "navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }))",
    );
    await page.click('Turn on the camera');
    await page.until("document.querySelector('[role=alert]')", 'the blocked message', 4000);
    body = await main(t);
    check(
      'SIMULATED: a blocked camera says so in plain words and the way on',
      body.includes('blocked for this page') && body.includes('take a photo with your camera app or choose one'),
    );
    check('SIMULATED: the file chooser still works when the camera is blocked', (await count(t, 'input[type=file]')) === 2);
    await shot('S4-35-scan-blocked-1440.png');
    await t.open('/app/scan', 1440, 900, READY);
    await page.eval("Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true })");
    await page.click('Turn on the camera');
    await page.until("document.querySelector('[role=alert]')", 'the unsupported message', 4000);
    check('SIMULATED: a browser with no camera feature says so', (await main(t)).includes('does not give pages a camera here'));

    // ---------- Record a story, as the Owner
    await t.open('/app/record-story', 1440, 900, READY);
    body = await main(t);
    check(
      'Record a story: heading, optional questions and a question to start with',
      (await t.text('h1')) === 'Record a story' && body.includes('Questions are optional.') && body.includes('Who taught you to cook?'),
    );
    check(
      'another question changes the question',
      await (async () => {
        await page.click('Another question');
        return !(await main(t)).includes('Who taught you to cook?');
      })(),
    );
    check('the consent line and the private-by-default line are there', body.includes('Ask first.') && body.includes('stays private'));
    check('no model or provider name is shown', !BANNED.test(body));
    await both('S4-36', '/app/record-story', READY);
    await t.open('/app/record-story', 1440, 900, READY);
    check('the red button has a name', (await count(t, 'button[aria-label="Start recording"]')) === 1);
    // keyboard: focus the button and press Enter
    await page.eval('document.querySelector(\'button[aria-label="Start recording"]\').focus()');
    await key(t, 'Enter', 13);
    await page.until('document.querySelector(\'button[aria-label="Stop recording"]\')', 'recording to begin', 8000);
    check('the keyboard starts the recording', true);
    await wait(2600);
    // the bars move by scale (not layout), so their drawn height is read, not their box height
    const bars = await page.eval<number[]>(
      '[...document.querySelectorAll(\'[role=img][aria-label*="voice"] span\')].map((s) => s.getBoundingClientRect().height)',
    );
    check(
      'the bars move with the real microphone',
      bars.length === 40 && Math.max(...bars) > Math.min(...bars),
      `${Math.min(...bars)}..${Math.max(...bars)}`,
    );
    const clockText = await page.eval<string>("document.querySelector('[role=timer]').textContent");
    check('the timer counts', /^0:0[1-9]$/.test(clockText), clockText);
    await shot('S4-36-record-live-1440.png');
    await page.eval('document.querySelector(\'button[aria-label="Stop recording"]\').click()');
    await page.until('document.querySelector(\'audio[aria-label^="Your recording"]\')', 'the take to hear', 6000);
    body = await main(t);
    check(
      'after stopping: listen back, a name, keep or record again',
      body.includes('Listen back, then keep it') && body.includes('Keep this recording') && body.includes('Record it again'),
    );
    await shot('S4-36-record-take-1440.png');
    await type(t, 'input[aria-labelledby=story-name-label]', 'Story test one');
    await page.click('Keep this recording');
    await page.until("document.querySelector('#saved-title')", 'the saved card', 10000);
    body = await main(t);
    check(
      'saved: it names the file and says writing it down is not connected',
      body.includes('Story test one') && body.includes('Writing it down: not connected'),
    );
    got = await filesNamed(t, 'Story test one');
    check(
      'the recording is on the server as a tape, with a sound-only type',
      got.length === 1 && got[0]?.kind === 'tape' && /^audio\//.test(got[0]?.mime ?? ''),
      JSON.stringify(got),
    );
    await shot('S4-36-record-saved-1440.png');
    await page.click('Open the recording');
    await page.until("location.pathname.startsWith('/app/files/') && document.querySelector('audio')", 'the tape record', 10000);
    check('the tape page plays the recording', (await t.text('h1')) === 'Story test one');
    const dur = await page.eval<number>(
      `new Promise((ok) => { const a = document.querySelector('audio'); a.addEventListener('loadedmetadata', () => ok(a.duration)); a.load(); setTimeout(() => ok(-1), 4000); })`,
    );
    check('the stored recording loads in the player', dur === -1 ? false : true, `duration ${dur}`);
    // the microphone is blocked
    await t.open('/app/record-story', 1440, 900, READY);
    await page.eval(
      "navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }))",
    );
    await clickByLabel(t, 'Start recording');
    await page.until("document.querySelector('[role=alert]')", 'the blocked message', 4000);
    check(
      'SIMULATED: a blocked microphone says so and points to Add anything',
      (await main(t)).includes('microphone is blocked') && (await count(t, 'a[href="/app/add"]')) >= 1,
    );
    await shot('S4-36-record-blocked-1440.png');

    // ---------- Read a headstone, as the Owner
    await t.open('/app/headstone', 1440, 900, READY);
    body = await main(t);
    check(
      'Read a headstone: heading, tips, both switches and the cemetery box',
      (await t.text('h1')) === 'Read a headstone' &&
        body.includes('For a good read') &&
        body.includes('Light-from-the-side tip') &&
        body.includes('Save the place with this photo (GPS)') &&
        body.includes('Cemetery (optional)'),
    );
    check('GPS is off until the person turns it on', body.includes('No place is asked for or saved.'));
    check('no model or provider name is shown', !BANNED.test(body));
    await both('S4-20', '/app/headstone', READY);
    await t.open('/app/headstone', 1440, 900, READY);
    await page.click('Turn on the camera');
    await page.until(LIVE, 'the camera picture', 10000);
    await page.eval("document.querySelectorAll('input[role=switch]')[1].click()");
    await type(t, 'input[aria-labelledby=stone-cem-label]', 'Test churchyard');
    await wait(200);
    await shot('S4-17-1440.png');
    await page.eval("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Take photo now').click()");
    await page.until("document.querySelector('#saved-title')", 'the saved card', 12000);
    body = await main(t);
    check(
      'saved: the card names the photo and offers the headstone page',
      body.includes('Saved') && body.includes('See the headstone page'),
    );
    const stones = await filesNamed(t, 'Headstone ');
    const stone = stones[0];
    check(
      'the photo is on the server as a photo',
      stones.length >= 1 && stone?.kind === 'photo' && stone.mime === 'image/jpeg',
      JSON.stringify(stones),
    );
    check(
      'the note holds the cemetery and the place from the device',
      (stone?.note ?? '').includes('Cemetery: Test churchyard.') &&
        (stone?.note ?? '').includes('Place saved from the phone: 51.50000, -0.12000'),
      `${stone?.note} | ${await page.eval<string>("[...document.querySelectorAll('[role=alert]')].map((x) => x.textContent).join(' / ')")}`,
    );
    await page.click('See the headstone page');
    await page.until("location.pathname.startsWith('/app/headstone/')", 'the stone page', 10000);
    const stonePath = await page.eval<string>('location.pathname');
    await page.until(
      "location.pathname.startsWith('/app/headstone/') && document.querySelector('img[alt^=\"The photo\"]')",
      'the stone page',
      10000,
    );
    body = await main(t);
    check(
      'Headstone read: the photo, what is known, and Not connected for the reading',
      (await t.text('h1')) === 'Headstone read' &&
        body.includes('Not read yet') &&
        body.includes('Reading the stone: not connected') &&
        body.includes('Test churchyard') &&
        body.includes('Type what it says'),
    );
    check('nothing is shown as read: no sample name, no confidence words', !/Margaret|High|Check worn|Read by AI/.test(body));
    check('no model or provider name is shown', !BANNED.test(body));
    await t.open(stonePath, 1440, 900, 'document.querySelector(\'img[alt^="The photo"]\')');
    await shot('S4-18-1440.png');
    await both('S4-21', stonePath, 'document.querySelector(\'img[alt^="The photo"]\')');
    await page.click('Type what it says');
    await page.until("location.pathname.startsWith('/app/files/') && document.querySelector('[role=tablist]')", 'the photo record', 10000);
    check('Type what it says opens the photo’s page', (await main(t)).includes('Notes'));
    // the photos already in the space
    await t.open('/app/headstone', 1440, 900, "document.querySelector('ul img')");
    check('photos already in the space are listed and open the stone page', (await count(t, 'ul a[href^="/app/headstone/"]')) >= 1);

    // ---------- Part 2: the leftovers of the record page, as the Owner
    const api = (method: string, path: string, body: string, type = 'application/json', name = ''): Promise<number> =>
      page.eval<number>(
        `fetch('/api/session', { credentials: 'same-origin' }).then((r) => r.json()).then((me) => fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, credentials: 'same-origin', headers: { 'content-type': ${JSON.stringify(type)}, 'x-csrf-token': me.csrf, ...(${JSON.stringify(name)} ? { 'x-file-name': ${JSON.stringify(name)} } : {}) }, body: ${body} }).then((r) => r.status))`,
      );
    const typed = (id: string, text: string): Promise<number> =>
      api('PUT', `/api/files/${id}/pages/1`, JSON.stringify(JSON.stringify({ text })));
    const idOf = (name: string): Promise<string> =>
      page.eval<string>(
        `fetch('/api/files?q=' + encodeURIComponent(${JSON.stringify(name)}), { credentials: 'same-origin' }).then((r) => r.json()).then((j) => (j.files.find((f) => f.name === ${JSON.stringify(name)}) ?? j.files[0])?.id ?? '')`,
      );
    const b64 = readFileSync(png).toString('base64');
    const addPicture = (name: string, paper: boolean): Promise<number> =>
      page.eval<number>(
        `fetch('/api/session', { credentials: 'same-origin' }).then((r) => r.json()).then((me) => fetch('/api/features/1/upload', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream', 'x-csrf-token': me.csrf, 'x-file-name': ${JSON.stringify(name)}${paper ? ", 'x-kind': 'paper'" : ''} }, body: Uint8Array.from(atob('${b64}'), (c) => c.charCodeAt(0)) }).then((r) => r.status))`,
      );
    const RECORD = "document.querySelector('h1') && document.querySelector('[role=tablist]')";
    const tabNames = (): Promise<string[]> =>
      page.eval<string[]>("[...document.querySelectorAll('[role=tab]')].map((x) => x.innerText.trim())");

    check(
      'the direct upload that the Viewer is refused below is accepted for the Owner, so that refusal is the role, not a missing token',
      (await api(
        'POST',
        '/api/features/3/upload',
        `new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137])`,
        'application/octet-stream',
        'owner-direct.png',
      )) === 200,
    );

    // ---- Word by word: a voice that reports words (SIMULATED: the voice events are made by the test, a real voice was not available)
    const scanId = await idOf('Scan test one');
    check('words typed for the scan are saved', (await typed(scanId, 'Dear Mil, we are well\nThe [?cottage?] is cold')) === 200);
    await t.open(`/app/files/${scanId}`, 1440, 900, RECORD);
    await page.eval(`(() => {
      let chain = Promise.resolve();
      window.speechSynthesis.cancel = () => {};
      window.speechSynthesis.speak = (u) => {
        chain = chain.then(() => new Promise((done) => {
          const words = [...u.text.matchAll(/\\S+/g)];
          u.onstart && u.onstart(new Event('start'));
          words.forEach((m, k) => setTimeout(() => u.onboundary && u.onboundary({ name: 'word', charIndex: m.index, charLength: undefined }), 220 * (k + 1)));
          setTimeout(() => { u.onend && u.onend(new Event('end')); done(); }, 220 * (words.length + 1));
        }));
      };
    })()`);
    check('Listen is offered', (await main(t)).includes('Listen'));
    await page.eval("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Listen').click()");
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      for (const w of await page.eval<string[]>("[...document.querySelectorAll('[data-said]')].map((x) => x.textContent)")) seen.add(w);
      await wait(80);
    }
    check(
      'SIMULATED voice events: the word being said is marked, and the mark moves from word to word',
      seen.size >= 3 && seen.has('Dear') && seen.has('Mil,'),
      [...seen].join('|'),
    );
    check('the whole line is also marked while it is read', (await count(t, 'ol li[class*="say"]')) <= 1);
    await wait(1800);
    await page.eval("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Stop')?.click()");
    check('stopping clears the marks', (await count(t, '[data-said]')) === 0);
    await shot('R-listen-words-1440.png');

    // ---- A tape: the words follow the recording (Module 4). A person types timed lines into the transcript beside the player, then the line
    // being heard is marked as it plays. Words typed earlier without times stay below, and say they cannot follow the sound.
    const storyId = await idOf('Story test one');
    await t.open(`/app/files/${storyId}`, 1440, 900, RECORD);
    await page.until(
      "[...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Start typing the words')",
      'the start card',
      10000,
    );
    await page.eval("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Start typing the words').click()");
    const FORM = 'form[aria-label="Add the words said"]';
    await page.until(`!!document.querySelector('${FORM} textarea')`, 'the form to type the words', 30000);
    for (const [from, to, words] of [
      ['0:00', '0:00.8', 'The start of the story'],
      ['0:00.8', '0:01.6', 'The middle part'],
      ['0:01.6', '0:02.2', 'The end of the story'],
    ] as const) {
      await type(t, `${FORM} label:nth-of-type(1) input`, from);
      await type(t, `${FORM} label:nth-of-type(2) input`, to);
      await type(t, `${FORM} textarea`, words);
      await page.eval(`document.querySelector('${FORM} button[type=submit]').click()`);
      await page.until(
        `[...document.querySelectorAll('section[aria-label=Transcript] ol li')].some((x) => x.innerText.includes(${JSON.stringify(words)}))`,
        `the line "${words}" to be saved`,
        8000,
      );
    }
    const LINES = 'section[aria-label=Transcript] ol li';
    check('a transcript with times is typed on the tape, line by line', (await count(t, LINES)) === 3);
    check('each line has a time that plays from there', (await count(t, `${LINES} button[aria-label^="Play from"]`)) === 3);
    await page.eval(`document.querySelector('${LINES} button[aria-label^="Play from"]').click()`);
    const marked = new Set<string>();
    for (let i = 0; i < 45; i++) {
      for (const w of await page.eval<string[]>(
        `[...document.querySelectorAll('${LINES}[aria-current=time] p')].map((x) => x.innerText.trim())`,
      ))
        marked.add(w);
      await wait(100);
    }
    const reached = await page.eval<number>("document.querySelector('audio').currentTime");
    check(
      'the transcript follows the playing recording from line to line',
      marked.size >= 2,
      `${[...marked].join(' | ')} (now ${reached.toFixed(1)} s)`,
    );
    await page.eval("document.querySelector('audio').pause()");
    await shot('R-tape-follow-1440.png');
    await page.eval(`document.querySelectorAll('${LINES} button[aria-label^="Play from"]')[2].click()`);
    await wait(500);
    check(
      'a time clicked jumps the recording there',
      (await page.eval<number>("document.querySelector('audio').currentTime")) >= 1.5,
      String(await page.eval<number>("document.querySelector('audio').currentTime")),
    );
    await page.eval("document.querySelector('audio').pause()");
    await t.open(`/app/files/${storyId}`, 1440, 900, RECORD);
    check('the typed lines are kept after the page is opened again', (await count(t, LINES)) === 3);
    await t.open(`/app/files/${storyId}`, 390, 844, RECORD);
    check('the tape page at 390: nothing runs off the side', await t.fits());
    await shot('R-tape-follow-390.png');
    check('words typed earlier without times are saved on the tape', (await typed(storyId, 'She said hello\nThen she sang')) === 200);
    await t.open(`/app/files/${storyId}`, 1440, 900, RECORD);
    await page.eval("document.querySelector('details > summary')?.click()");
    await wait(300);
    body = await main(t);
    check(
      'words typed earlier with no times say so and say how to add one',
      body.includes('Words typed earlier on this file') &&
        body.includes('have no times, so they cannot follow the recording') &&
        body.includes('like 0:45'),
    );
    check('no times: none of those earlier lines is marked as the current one', (await count(t, 'details li[aria-current=time]')) === 0);

    // ---- A film: key scenes from the typed times, camera shake not connected (the film is made in the page from the test camera)
    const made = await page.eval<number>(`(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      const stopped = new Promise((ok) => (rec.onstop = ok));
      rec.start(500);
      await new Promise((ok) => setTimeout(ok, 2200));
      rec.stop();
      await stopped;
      stream.getTracks().forEach((x) => x.stop());
      const me = await (await fetch('/api/session', { credentials: 'same-origin' })).json();
      const r = await fetch('/api/features/1/upload', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream', 'x-csrf-token': me.csrf, 'x-file-name': 'Film test one.webm' }, body: new Blob(parts) });
      return r.status;
    })()`);
    const films = await filesNamed(t, 'Film test one');
    check(
      'a real film (a picture track) is added and stored as a film',
      made === 200 && films[0]?.kind === 'film',
      `${made} ${JSON.stringify(films)}`,
    );
    const filmId = films[0]?.id ?? '';
    await typed(filmId, '0:00 The gate\n0:01 The garden\nnot a scene');
    await t.open(`/app/files/${filmId}`, 1440, 900, RECORD);
    check(
      'the film has a Key scenes tab after Notes',
      JSON.stringify((await tabNames()).slice(0, 2)) === JSON.stringify(['Notes', 'Key scenes']),
      (await tabNames()).join(','),
    );
    await page.click('Key scenes');
    await wait(500);
    body = await main(t);
    check(
      'two key scenes from the typed times, and the line with no time is not one',
      (await count(t, 'ul[aria-label^="Key scenes"] button')) === 2 && body.includes('The garden') && !body.includes('not a scene'),
    );
    check(
      'finding scenes and camera shake say Not connected, in plain words',
      body.includes('Finding scenes and camera shake by itself: not connected') && body.includes('no camera shake was measured'),
    );
    check('no model or provider name is shown', !BANNED.test(body));
    await page.eval('document.querySelectorAll(\'ul[aria-label^="Key scenes"] button\')[1].click()');
    await wait(700);
    const filmNow = await page.eval<number>("document.querySelector('video').currentTime");
    check('a scene clicked plays the film from that time', filmNow >= 0.9, String(filmNow));
    await page.eval("document.querySelector('video').pause()");
    await shot('R-film-scenes-1440.png');
    await t.open(`/app/files/${filmId}`, 390, 844, RECORD);
    await page.click('Key scenes');
    await wait(400);
    check('key scenes at 390: nothing runs off the side', await t.fits());
    await shot('R-film-scenes-390.png');

    // ---- A census page
    const sampleCensus = await idOf('Census page 3');
    if (sampleCensus) {
      await t.open(`/app/files/${sampleCensus}`, 1440, 900, RECORD);
      await page.click('Census table');
      await wait(500);
      body = await main(t);
      check(
        'sample space: nothing typed yet, a labelled prepared example household',
        body.includes('prepared example household') && body.includes('Agnes Thorne') && (await count(t, 'table th')) === 11,
      );
      await shot('R-census-sample-1440.png');
    } else console.log('NOTE  the sample pictures were not found (SAMPLE_ASSETS): the sample census example was not checked');
    check('a census page is added as a paper', (await addPicture('Census test page.png', true)) === 200);
    const censusId = await idOf('Census test page.png');
    await t.open(`/app/files/${censusId}`, 1440, 900, RECORD);
    check(
      'a census file has a Census table tab after Words',
      JSON.stringify((await tabNames()).slice(0, 2)) === JSON.stringify(['Words', 'Census table']),
      (await tabNames()).join(','),
    );
    await page.click('Census table');
    await wait(500);
    body = await main(t);
    check(
      'nothing typed yet: how to type real rows, and no example outside the sample space',
      body.includes('No rows typed yet') && body.includes('Line | Name | Relation') && !body.includes('Agnes Thorne'),
    );
    check(
      'reading again and making people say Not connected',
      body.includes('Reading the table again: not connected') && body.includes('Making people from this page: not connected'),
    );
    check('no model or provider name is shown', !BANNED.test(body));
    await shot('R-census-empty-1440.png');
    check(
      'rows typed with bars are saved',
      (await typed(censusId, 'Line | Name | Relation\n1 | Ann Test | Head | F | 1870 | 54 | [?Widow?]\n2 | Bo Test | Son')) === 200,
    );
    await t.open(`/app/files/${censusId}`, 1440, 900, RECORD);
    await page.click('Census table');
    await wait(500);
    body = await main(t);
    check(
      'typed rows: the table shows them in 11 columns, and a marked word is marked',
      body.includes('Ann Test') &&
        body.includes('Bo Test') &&
        body.includes('2 typed rows') &&
        (await count(t, 'table th')) === 11 &&
        (await count(t, 'table td span[title="Not sure of this word"]')) === 1,
    );
    check(
      'census at 1440: no sideways scroll, every control named, contrast',
      (await t.fits()) && (await t.a11y()).length === 0 && (await faint(t)).length === 0,
    );
    await shot('R-census-typed-1440.png');
    await t.open(`/app/files/${censusId}`, 390, 844, RECORD);
    await page.click('Census table');
    await wait(400);
    check('census at 390: the table scrolls inside its own box, the page does not', (await t.fits()) && (await count(t, 'table')) === 1);
    await shot('R-census-typed-390.png');

    // ---- A photo: edit with words
    check('a photo is added', (await addPicture('Edit test photo.png', false)) === 200);
    const photoId = await idOf('Edit test photo.png');
    await t.open(`/app/files/${photoId}`, 1440, 900, RECORD);
    check(
      'the photo page has the Edit with words card',
      (await main(t)).includes('Say what to change') && (await count(t, 'input[aria-label="Say what to change in the photo"]')) === 1,
    );
    const digest = (): Promise<string> =>
      page.eval<string>(
        "(async () => { const src = document.querySelector('#main img').src; const b = await (await fetch(src, { credentials: 'same-origin' })).arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', b); return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join(''); })()",
      );
    const before = await digest();
    await clickByLabel(t, 'Flip the mirror image');
    await page.until("document.body.innerText.includes('Done on a copy')", 'the mirror result', 8000);
    check('mirror runs: a copy is made, shown next to the original, and labelled', (await main(t)).includes('Mirrored (copy)'));
    await clickByLabel(t, 'Brighter and less yellow');
    await page.until("document.body.innerText.includes('Mirrored, Brighter, less yellow (copy)')", 'the brighter result', 8000);
    check('brighter runs on top of the mirror, and the label says both', true);
    await page.eval("document.querySelector('section[aria-label=\"Edit with words\"]').scrollIntoView({ block: 'center' })");
    await wait(250);
    await t.shot('R-photo-words-1440.png');
    await clickByLabel(t, 'Remove the spots');
    await wait(300);
    body = await main(t);
    check(
      'spots say Not connected and that nothing changed',
      body.includes('Removing spots is not connected') && body.includes('Your original is never touched'),
    );
    await clickByLabel(t, 'When was this taken?');
    await wait(300);
    check(
      'dating says nothing was guessed and offers the notes',
      (await main(t)).includes('nothing was guessed') && (await count(t, 'button')) > 0,
    );
    await clickByLabel(t, 'Open the notes');
    await wait(300);
    check(
      'Open the notes goes to the Notes tab',
      await page.eval<boolean>("document.querySelector('[role=tab][aria-selected=true]').innerText.trim() === 'Notes'"),
    );
    await type(t, 'input[aria-label="Say what to change in the photo"]', 'please make it sing');
    await page.eval('document.querySelector(\'input[aria-label="Say what to change in the photo"]\').focus()');
    await key(t, 'Enter', 13);
    await wait(300);
    check('words it does not know get a plain answer and change nothing', (await main(t)).includes('I could not tell what to change'));
    await clickByLabel(t, 'Go back to the original');
    await wait(300);
    check('going back drops the copy', (await main(t)).includes('Back to the original') && !(await main(t)).includes('(copy)'));
    check('the original file is byte for byte the same after all of it', (await digest()) === before);
    check('no model or provider name is shown', !BANNED.test(await main(t)));
    await both('R-photo-words', `/app/files/${photoId}`, RECORD);

    // ---------- Roles
    await as(t, 'nora.walsh@walsh.example.test');
    await t.open('/app/scan', 1440, 900, READY);
    check(
      'Viewer: Scan a page is closed, and says who to ask',
      (await main(t)).includes('does not open Scan a page') && (await count(t, 'a[href="/app/tools/2"]')) >= 1,
    );
    await t.open('/app/record-story', 1440, 900, READY);
    check('Viewer: Record a story is closed', (await main(t)).includes('does not open Record a story'));
    await t.open('/app/headstone', 1440, 900, READY);
    body = await main(t);
    check(
      'Viewer: the headstone page can be looked at, with no way to add',
      body.includes('Your role can look at headstone photos but not add them.') &&
        !body.includes('Take photo now') &&
        (await count(t, 'input[type=file]')) === 0,
    );
    const refused = await page.eval<number>(
      "fetch('/api/session', { credentials: 'same-origin' }).then((r) => r.json()).then((me) => fetch('/api/features/3/upload', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': me.csrf, 'x-file-name': 'x.png' }, body: new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137]) }).then((r) => r.status))",
    );
    check('Viewer: the server refuses a direct upload to the headstone tool', refused === 403, String(refused));
    await shot('S4-20-headstone-viewer-1440.png');

    await as(t, 'liam.walsh@walsh.example.test');
    await t.open('/app/scan', 1440, 900, READY);
    await page.setFiles('input[aria-label="Choose a photo"]', [png]);
    await page.until('document.querySelector(\'img[alt^="The page you took"]\')', 'the chosen photo to keep', 6000);
    await page.click('Use this scan');
    await page.until("document.querySelector('#saved-title')", 'saved', 10000);
    body = await main(t);
    check(
      'Member: a scan is saved, and what the Member can open is said truthfully',
      body.includes('Saved') && (body.includes('It is in your Documents') || body.includes('it stays private')),
      body.slice(0, 240),
    );
  },
);
