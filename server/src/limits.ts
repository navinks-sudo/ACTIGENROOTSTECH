import type { App } from './context.ts';

/** A limit comes from the space's own setting, then the platform setting in the database, then the start-up default. */
export function limitFor(app: App, spaceId: string | null, key: string, fallback: number): number {
  const read = (sql: string, ...p: string[]): number | null => {
    const v = app.db.one<{ value: string }>(sql, ...p)?.value;
    const n = v === undefined ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return (
    (spaceId ? read('SELECT value FROM space_settings WHERE space_id=? AND key=?', spaceId, key) : null) ??
    read('SELECT value FROM settings WHERE key=?', key) ??
    fallback
  );
}
