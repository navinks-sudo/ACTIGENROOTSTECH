import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { Limiter } from './limiter.ts';
import type { Engine } from './engine.ts';
import type { Scanner } from './scanner.ts';
import type { Restorer } from './restorer.ts';

/** Everything a handler may touch. Built once at start-up; tests build their own with a throw-away folder. */
export interface App {
  cfg: Config;
  db: Db;
  limiter: Limiter;
  engine: Engine;
  scanner: Scanner;
  /** Module 3: where pages and photos are cleaned (the stub changes nothing). */
  restorer: Restorer;
  /** Space ids that are being written to right now (upload reservations live in the database; this is for tests of timing). */
  clock: () => number;
}
