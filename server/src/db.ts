import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { MIGRATIONS } from './schema.ts';

export type Param = SQLInputValue;
export type Row = Record<string, unknown>;

export class Db {
  readonly raw: DatabaseSync;
  readonly path: string;
  constructor(dir: string) {
    mkdirSync(join(dir, 'files'), { recursive: true, mode: 0o700 });
    this.path = join(dir, 'actigen.db');
    this.raw = new DatabaseSync(this.path);
    this.raw.exec(
      'PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL; PRAGMA trusted_schema=OFF;',
    );
    this.migrate();
  }
  private migrate(): void {
    this.raw.exec('CREATE TABLE IF NOT EXISTS schema_version(version INTEGER NOT NULL)');
    const row = this.raw.prepare('SELECT MAX(version) AS v FROM schema_version').get();
    const have = typeof row?.v === 'number' ? row.v : 0;
    for (let i = have; i < MIGRATIONS.length; i++) {
      this.raw.exec('BEGIN');
      try {
        this.raw.exec(MIGRATIONS[i] ?? '');
        this.raw.prepare('INSERT INTO schema_version(version) VALUES(?)').run(i + 1);
        this.raw.exec('COMMIT');
      } catch (e) {
        this.raw.exec('ROLLBACK');
        throw e;
      }
    }
  }
  // The one place rows are typed: they come from our own tables, and the caller names the shape. Everything that
  // arrives from outside the process (requests, files, environment) is checked with a schema instead.
  /* eslint-disable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-parameters */
  all<T = Row>(sql: string, ...p: Param[]): T[] {
    return this.raw.prepare(sql).all(...p) as T[];
  }
  one<T = Row>(sql: string, ...p: Param[]): T | undefined {
    return this.raw.prepare(sql).get(...p) as T | undefined;
  }
  /* eslint-enable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-parameters */
  run(sql: string, ...p: Param[]): number {
    return Number(this.raw.prepare(sql).run(...p).changes);
  }
  /** Runs fn inside one transaction. Everything is undone if it throws. Never await inside. */
  tx<T>(fn: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      this.raw.exec('COMMIT');
      return r;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }
  backupTo(file: string): void {
    this.raw.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  }
  close(): void {
    this.raw.close();
  }
}
export const now = (): string => new Date().toISOString();
export const newId = (): string => randomUUID();
export function freeBytes(dir: string): number {
  const s = statfsSync(dir);
  return s.bavail * s.bsize;
}
