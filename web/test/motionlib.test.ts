import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it, mock } from 'node:test';
import { DIALOG_MS, EXIT_RATIO, duration, ease, exitMs, forMotion, play, presets, spring, toastLife, toastMs } from '../src/lib/motion.ts';
import { Countdown, MAX_TOASTS, addToast, leaveToast, makeToast, removeToast } from '../src/lib/toasts.ts';

describe('motion tokens', () => {
  it('keep every working duration inside the spec, and celebrations short', () => {
    assert.equal(duration.instant, 100);
    assert.ok(duration.fast >= 150 && duration.fast <= 200);
    assert.ok(duration.base >= 200 && duration.base <= 250);
    assert.ok(duration.slow >= 300 && duration.slow <= 400);
    assert.ok(duration.reveal >= 600 && duration.reveal <= 800, 'count-up runs 600 to 800 ms');
    assert.ok(duration.celebrate >= 1000 && duration.celebrate <= 2000);
    for (const p of Object.values(presets)) assert.ok(p.duration <= 500, 'nothing in the working screens takes longer than 500 ms');
  });
  it('uses the spec curves and spring', () => {
    assert.deepEqual(ease.out, [0.16, 1, 0.3, 1]);
    assert.deepEqual(ease.in, [0.7, 0, 0.84, 0]);
    assert.deepEqual(ease.standard, [0.4, 0, 0.2, 1]);
    assert.deepEqual(spring, { stiffness: 400, damping: 30 });
  });
  it('makes leaving about 70 percent of arriving', () => {
    assert.equal(EXIT_RATIO, 0.7);
    assert.equal(exitMs(DIALOG_MS), 175);
    assert.equal(presets.popOut.duration, exitMs(presets.popIn.duration));
  });
  it('animates only transform and opacity', () => {
    for (const p of Object.values(presets))
      for (const k of p.keyframes) for (const prop of Object.keys(k)) assert.ok(prop === 'opacity' || prop === 'transform', prop);
  });
  it('matches the CSS variables in motion.css', () => {
    const css = readFileSync(new URL('../src/motion/motion.css', import.meta.url), 'utf8');
    const ms = (name: string): number => Number(new RegExp(`--${name}: calc\\((\\d+)ms`).exec(css)?.[1]);
    assert.equal(ms('dur-instant'), duration.instant);
    assert.equal(ms('dur-fast'), duration.fast);
    assert.equal(ms('dur-base'), duration.base);
    assert.equal(ms('dur-dialog'), DIALOG_MS);
    assert.equal(ms('dur-slow'), duration.slow);
    assert.equal(ms('dur-hero'), duration.reveal);
    assert.equal(ms('dur-base-exit'), exitMs(duration.base));
    assert.equal(ms('dur-dialog-exit'), exitMs(DIALOG_MS));
    assert.match(css, /--ease-out: cubic-bezier\(0\.16, 1, 0\.3, 1\)/);
    assert.match(css, /--ease-in: cubic-bezier\(0\.7, 0, 0\.84, 0\)/);
  });
  it('keeps a toast 4 to 6 seconds, the longest when it has a button', () => {
    assert.equal(toastMs('Saved.'), toastLife.base);
    assert.equal(toastMs('x'.repeat(5000)), toastLife.max);
    assert.equal(toastMs('Moved to the bin.', true), toastLife.max);
    assert.ok(toastMs('') >= toastLife.min);
  });
});

describe('reduced motion', () => {
  it('turns a move into a short fade', () => {
    const p = forMotion(presets.pageIn, true);
    assert.ok(p);
    assert.deepEqual(p.keyframes, [{ opacity: 0 }, { opacity: 1 }]);
    assert.ok(p.duration <= duration.fast);
  });
  it('drops a move that has no fade in it', () => {
    assert.equal(forMotion(presets.shake, true), null);
  });
  it('leaves the preset alone without reduced motion', () => {
    assert.equal(forMotion(presets.popIn, false), presets.popIn);
  });
  it('plays on an element, and does nothing without one', () => {
    const seen: unknown[] = [];
    const el = { animate: (k: Keyframe[], o: KeyframeAnimationOptions) => seen.push(k, o) };
    assert.equal(play(null, 'pageIn', false), null);
    assert.equal(play(el, 'shake', true), null, 'a shake does not play with reduced motion');
    assert.equal(seen.length, 0);
    play(el, 'pageIn', false);
    assert.deepEqual(seen[1], { duration: presets.pageIn.duration, easing: presets.pageIn.easing });
  });
});

describe('toast list', () => {
  it('shows three at most; the oldest leaves first', () => {
    let list = ['one', 'two', 'three'].reduce((l, t) => addToast(l, makeToast(t)), addToast([], makeToast('zero')));
    const shown = list.filter((t) => !t.leaving);
    assert.equal(shown.length, MAX_TOASTS);
    assert.deepEqual(
      shown.map((t) => t.text),
      ['one', 'two', 'three'],
    );
    assert.equal(list.find((t) => t.text === 'zero')?.leaving, true);
    const zero = list.find((t) => t.text === 'zero');
    if (zero) list = removeToast(list, zero.id);
    assert.equal(list.length, 3);
  });
  it('does not stack the same words twice', () => {
    const list = addToast(addToast([], makeToast('Saved.')), makeToast('Saved.'));
    assert.equal(list.length, 1);
  });
  it('carries a tone and an Undo button', () => {
    let undone = false;
    const t = makeToast('Moved to the bin.', { tone: 'ok', action: { label: 'Undo', onAction: () => (undone = true) } });
    assert.equal(t.tone, 'ok');
    assert.equal(t.life, toastLife.max);
    t.action?.onAction();
    assert.ok(undone);
    assert.equal(leaveToast([t], t.id)[0]?.leaving, true);
  });
});

describe('toast timer', () => {
  it('ends after its time, waits while paused, and goes on with the time it had left', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
      let done = 0;
      const c = new Countdown(5000, () => done++);
      mock.timers.tick(3000);
      c.pause();
      assert.equal(c.remaining, 2000);
      mock.timers.tick(10_000);
      assert.equal(done, 0, 'a paused toast stays');
      c.resume();
      mock.timers.tick(1999);
      assert.equal(done, 0);
      mock.timers.tick(1);
      assert.equal(done, 1);
      c.resume();
      mock.timers.tick(10_000);
      assert.equal(done, 1, 'it ends once');
      const s = new Countdown(100, () => done++);
      s.stop();
      s.resume();
      mock.timers.tick(1000);
      assert.equal(done, 1, 'a stopped timer never fires');
    } finally {
      mock.timers.reset();
    }
  });
});
