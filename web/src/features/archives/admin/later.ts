// Do it later, unless Undo is pressed: the row goes at once, and the change itself is sent when the Undo toast has had its time.
// No React here, so a test can drive it with a pretend clock.

export interface Timers {
  set: (fn: () => void, ms: number) => number;
  clear: (id: number) => void;
}

export interface Later {
  /** Starts the wait; `fire` runs when the time is up or when `flush` is called. */
  add: (id: string, ms: number, fire: () => void) => void;
  /** Runs the work now (the Undo toast has gone). */
  now: (id: string) => void;
  /** Undo: the work never runs. Returns false when it already ran. */
  undo: (id: string) => boolean;
  /** Leaving the page: everything still waiting runs now, so nothing the person asked for is lost. */
  flush: () => void;
}

export function makeLater(t: Timers): Later {
  const jobs = new Map<string, { timer: number; fire: () => void }>();
  const run = (id: string): void => {
    const job = jobs.get(id);
    if (!job) return;
    jobs.delete(id);
    job.fire();
  };
  return {
    add: (id, ms, fire) => {
      const old = jobs.get(id);
      if (old) t.clear(old.timer);
      jobs.set(id, { timer: t.set(() => run(id), ms), fire });
    },
    now: (id) => {
      const job = jobs.get(id);
      if (job) t.clear(job.timer);
      run(id);
    },
    undo: (id) => {
      const job = jobs.get(id);
      if (!job) return false;
      t.clear(job.timer);
      jobs.delete(id);
      return true;
    },
    flush: () => {
      for (const [id, job] of [...jobs]) {
        t.clear(job.timer);
        run(id);
      }
    },
  };
}
