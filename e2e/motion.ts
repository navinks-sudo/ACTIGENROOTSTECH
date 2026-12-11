// The app-wide motion (docs/MOTION_SPEC.md) in a real browser: the page change, the toast, the dialog, the button press, reduced motion and the phone.
// Animations are slowed ten times while frames are taken, so each capture shows the in-between steps. Pictures go to evidence/motion.
// Run: node --env-file=.local/env e2e/motion.ts
import { resolve } from 'node:path';
import { root, scenario, wait } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= resolve(root, 'evidence', 'motion');
const READY = "document.querySelector('h1') && document.querySelector('[role=tablist]')";

await scenario({ name: 'motion', port: 8133, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.eval('localStorage.clear()');
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await page
    .send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, false)
    .catch(() => undefined);
  await page.send('Animation.enable');
  const slow = (on: boolean): Promise<unknown> => page.send('Animation.setPlaybackRate', { playbackRate: on ? 0.1 : 1 });
  /** A few frames of what is moving now: the animations run ten times slower, so frames 0.25 s apart are 25 ms of real motion. */
  const frames = async (name: string, n = 4): Promise<void> => {
    for (let i = 0; i < n; i++) {
      await t.shot(`${name}-${i + 1}.png`);
      await wait(250);
    }
  };
  const moving = (): Promise<string[]> =>
    page.eval<string[]>(
      `document.getAnimations().flatMap((a) => (a.effect?.getKeyframes?.() ?? []).map((k) => [k.transform, k.opacity].filter((v) => v !== undefined).join(' '))).filter(Boolean)`,
    );

  // ---- the page change: a 200 ms fade with an 8 px rise, nothing remounted
  await t.open('/app/home', 1440, 900, "document.querySelector('h1')");
  await slow(true);
  await page.eval('document.querySelector(\'a[href="/app/library"]\').click()');
  const kf = await moving();
  check(
    'page change: the new page fades in and rises 8 px',
    kf.some((k) => k.includes('translateY(8px)') && k.includes('0')),
    kf.join(' | '),
  );
  await frames('page-change');
  await slow(false);

  // ---- the toast: top right, waits while the pointer is on it, then leaves
  const pc = await page.eval<string>(
    `fetch('/api/files', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.files[0]?.id ?? '')`,
  );
  check('a sample file is found', pc.length > 10, pc);
  await t.open(`/app/files/${pc}`, 1440, 900, READY);
  await slow(true);
  await page.click('Copy source note');
  await page.until("document.querySelector('[role=status][aria-live=polite] li')", 'the toast');
  await frames('toast-in');
  await slow(false);
  await wait(300);
  const box = await t.box('[role=status][aria-live=polite] li');
  check('toast: top right on a computer', box.y < 200 && box.x + box.w > 1440 - 40, JSON.stringify(box));
  await t.move(box.x + 20, box.y + box.h / 2);
  await wait(7000);
  check(
    'toast: stays while the pointer rests on it (7 s)',
    await page.eval<boolean>("Boolean(document.querySelector('[role=status][aria-live=polite] li'))"),
  );
  await t.move(10, 880);
  await wait(6500);
  check(
    'toast: leaves by itself after the pointer moves away',
    !(await page.eval<boolean>("Boolean(document.querySelector('[role=status][aria-live=polite] li'))")),
  );

  // ---- the dialog: grows from 95 percent, focus inside, Escape closes it with a quicker fade and its words stay while it fades
  // a person's click focuses the button; page.click() does not, so focus it first
  await page.eval("[...document.querySelectorAll('main button')].find((b) => b.textContent.trim().startsWith('Export'))?.focus()");
  await slow(true);
  await page.click('Export');
  await page.until("document.querySelector('dialog[open]')", 'the export dialog');
  await frames('dialog-in');
  check('dialog: focus moved inside', await page.eval<boolean>("document.querySelector('dialog[open]').contains(document.activeElement)"));
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await wait(60);
  check(
    'dialog: its words stay while it fades out',
    (await page.eval<string>("[...document.querySelectorAll('dialog')].map((d) => d.innerText).join('')")).length > 20,
  );
  await frames('dialog-out', 3);
  await slow(false);
  await wait(400);
  check(
    'dialog: focus went back to the Export button',
    await page.eval<boolean>("document.activeElement?.textContent?.trim().startsWith('Export') ?? false"),
  );

  // ---- the button press: 97 percent at once
  const b = await t.box('main button');
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b.x + b.w / 2, y: b.y + b.h / 2 });
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b.x + b.w / 2, y: b.y + b.h / 2, button: 'left', clickCount: 1 });
  await wait(250);
  const pressed = await page.eval<string>(
    `getComputedStyle(document.elementFromPoint(${b.x + b.w / 2}, ${b.y + b.h / 2}).closest('button')).transform`,
  );
  await t.shot('button-pressed.png');
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 2, y: 2, button: 'left', clickCount: 1 });
  check('button: a press shrinks it a little', /matrix\(0\.97/.test(pressed), pressed);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await wait(400);

  // ---- reduced motion: a page change is only a fade, a dialog simply appears
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await slow(true);
  await page.eval('document.querySelector(\'a[href="/app/home"]\').click()');
  const still = await moving();
  check('reduced motion: nothing slides when the page changes', !still.some((k) => k.includes('translate')), still.join(' | '));
  await slow(false);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // ---- the phone: the toast comes up from the bottom
  await t.open(`/app/files/${pc}`, 390, 844, READY);
  await page.click('Copy source note');
  await page.until("document.querySelector('[role=status][aria-live=polite] li')", 'the toast on a phone');
  await wait(400);
  const pb = await t.box('[role=status][aria-live=polite] li');
  check('toast: at the bottom on a phone', pb.y > 844 / 2, JSON.stringify(pb));
  await t.shot('toast-phone.png');
  check('no console errors', t.noise().length === 0, t.noise().join(' | '));
});
