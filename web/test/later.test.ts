import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeLater } from '../src/features/archives/admin/later.ts';

/** A pretend clock: timers run only when `tick` passes them. */
function clock(): { set: (fn: () => void, ms: number) => number; clear: (id: number) => void; tick: (ms: number) => void } {
  let now = 0;
  let next = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    set: (fn, ms) => (timers.set(++next, { at: now + ms, fn }), next),
    clear: (id) => void timers.delete(id),
    tick: (ms) => {
      now += ms;
      for (const [id, t] of [...timers]) if (t.at <= now) (timers.delete(id), t.fn());
    },
  };
}

describe('undo later', () => {
  it('runs the change once its time is up', () => {
    const c = clock();
    const q = makeLater(c);
    let ran = 0;
    q.add('a', 6000, () => ran++);
    c.tick(5999);
    assert.equal(ran, 0);
    c.tick(1);
    assert.equal(ran, 1);
    assert.equal(q.undo('a'), false, 'too late to undo');
  });
  it('runs at once when the toast goes, and only once', () => {
    const c = clock();
    const q = makeLater(c);
    let ran = 0;
    q.add('a', 120_000, () => ran++);
    q.now('a');
    assert.equal(ran, 1);
    c.tick(200_000);
    assert.equal(ran, 1);
    assert.equal(q.undo('a'), false);
  });
  it('never runs a change that was undone', () => {
    const c = clock();
    const q = makeLater(c);
    let ran = 0;
    q.add('a', 6000, () => ran++);
    assert.equal(q.undo('a'), true);
    c.tick(10_000);
    assert.equal(ran, 0);
  });
  it('runs everything still waiting when the page is left', () => {
    const c = clock();
    const q = makeLater(c);
    const ran: string[] = [];
    q.add('a', 6000, () => ran.push('a'));
    q.add('b', 6000, () => ran.push('b'));
    q.undo('b');
    q.flush();
    c.tick(10_000);
    assert.deepEqual(ran, ['a']);
  });
});
