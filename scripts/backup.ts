// Backup with a restore test and a disk-space alert.
//   npm run backup                 makes a backup next to the data folder, then proves it can be restored
//   npm run backup -- --out <dir>  puts it somewhere else (another disk is better)
//   npm run backup -- --keep 7     keeps the newest 7 backups, removes older ones
// What it does: a consistent copy of the database (safe while the app is running), a copy of every stored file,
// a manifest of sizes and checksums, then it restores the copy into a temporary folder and checks it.
// The data key is NOT in the backup. Keep it separately; without it the sealed fields cannot be read.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadConfig } from '../server/src/config.ts';
import { Db, freeBytes } from '../server/src/db.ts';
import { verifyChain } from '../server/src/audit.ts';

const root = resolve(import.meta.dirname, '..');
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const cfg = loadConfig(process.env, root);
const out = resolve(arg('--out') ?? join(cfg.dataDir, '..', 'backups'));
const keep = Number(arg('--keep') ?? 0);
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const mb = (n: number): string => `${Math.round(n / 1_048_576)} MB`;
const COUNTED = ['spaces', 'users', 'files', 'people', 'links', 'events', 'audit', 'results', 'transcripts'];

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));
}
const counts = (db: DatabaseSync): Record<string, number> => {
  const o: Record<string, number> = {};
  for (const t of COUNTED) o[t] = Number((db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number | bigint }).n); // scan-ok: names come from the fixed list above
  return o;
};

/** Brings a backup back into a temporary folder and checks it. Returns what is wrong, or nothing. */
function restoreTest(dest: string): string[] {
  const trial = mkdtempSync(join(tmpdir(), 'actigen-restore-'));
  const problems: string[] = [];
  try {
    cpSync(dest, trial, { recursive: true });
    const m = JSON.parse(readFileSync(join(trial, 'manifest.json'), 'utf8')) as typeof manifest;
    if (sha(readFileSync(join(trial, 'actigen.db'))) !== m.db) problems.push('the database copy does not match its checksum');
    const db = new DatabaseSync(join(trial, 'actigen.db'), { readOnly: true });
    const check = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (check.integrity_check !== 'ok') problems.push(`database integrity check says: ${check.integrity_check}`);
    const back = counts(db);
    for (const t of COUNTED) if (back[t] !== m.counts[t]) problems.push(`${t}: ${back[t]} restored but ${m.counts[t]} were backed up`);
    for (const [name, want] of Object.entries(m.files)) {
      const p = join(trial, name);
      if (!existsSync(p)) problems.push(`missing file ${name}`);
      else if (sha(readFileSync(p)) !== want) problems.push(`file ${name} does not match its checksum`);
    }
    for (const f of db.prepare("SELECT id,space_id FROM files WHERE status='active'").all() as { id: string; space_id: string }[])
      if (!existsSync(join(trial, 'files', f.space_id, f.id))) problems.push(`a file in the database has no stored copy: ${f.id}`);
    db.close();
    // The history chain must still hold in the restored copy (opened the same way the app opens it).
    const chain = new Db(trial);
    const spaces = chain.all<{ id: string }>('SELECT id FROM spaces');
    for (const s of [null, ...spaces.map((x) => x.id)]) {
      const broken = verifyChain(chain, s);
      if (broken !== null) problems.push(`the change history is broken at line ${broken} (${s ?? 'platform'})`);
    }
    chain.close();
  } finally {
    rmSync(trial, { recursive: true, force: true });
  }
  return problems;
}

// ---- 0. check an existing backup only:  npm run backup -- --verify <backup folder> ----
const verifyOnly = arg('--verify');
if (verifyOnly) {
  const bad = restoreTest(resolve(verifyOnly));
  console.log(bad.length ? `RESTORE TEST FAILED:\n  ${bad.join('\n  ')}` : 'Restore test passed.');
  process.exit(bad.length ? 1 : 0);
}

// ---- 1. disk-space alert (before anything is written) ----
const alerts: string[] = [];
mkdirSync(out, { recursive: true, mode: 0o700 });
for (const [what, dir] of [
  ['data folder', cfg.dataDir],
  ['backup folder', out],
] as const) {
  const free = freeBytes(dir);
  if (free < cfg.diskAlertBytes)
    alerts.push(`DISK ALERT: the ${what} has ${mb(free)} free, less than the ${mb(cfg.diskAlertBytes)} alert level.`);
}
const liveSize = filesUnder(join(cfg.dataDir, 'files')).reduce((n, f) => n + statSync(f).size, 0);
if (freeBytes(out) < liveSize * 1.2) {
  console.error(
    `DISK ALERT: the backup folder has ${mb(freeBytes(out))} free but a backup needs about ${mb(liveSize * 1.2)}. Nothing was written.`,
  );
  process.exit(2);
}
for (const a of alerts) console.error(a);

// ---- 2. the backup ----
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, 'Z');
const dest = join(out, `backup-${stamp}`);
mkdirSync(dest, { recursive: true, mode: 0o700 });
const live = new Db(cfg.dataDir);
live.backupTo(join(dest, 'actigen.db'));
const liveCounts = counts(live.raw);
live.close();
cpSync(join(cfg.dataDir, 'files'), join(dest, 'files'), { recursive: true });
const manifest = {
  made: new Date().toISOString(),
  counts: liveCounts,
  db: sha(readFileSync(join(dest, 'actigen.db'))),
  files: Object.fromEntries(
    filesUnder(join(dest, 'files')).map((f) => [f.slice(dest.length + 1).replace(/\\/g, '/'), sha(readFileSync(f))]),
  ),
  note: 'The data key is not included. Keep it somewhere else.',
};
writeFileSync(join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Backup written: ${dest} (${Object.keys(manifest.files).length} files, ${mb(liveSize)}).`);

const problems = restoreTest(dest);
if (problems.length) {
  console.error(`RESTORE TEST FAILED:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `Restore test passed: database whole, history chain intact, ${Object.keys(manifest.files).length} files match, counts equal (${COUNTED.map((t) => `${t} ${liveCounts[t]}`).join(', ')}).`,
);

// ---- 4. keep the newest N ----
if (keep > 0) {
  const all = readdirSync(out)
    .filter((n) => /^backup-\d{8}T\d{6}Z$/.test(n))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) rmSync(join(out, old), { recursive: true, force: true });
}
process.exit(alerts.length ? 3 : 0);
