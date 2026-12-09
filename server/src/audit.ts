import { sha256 } from './crypto.ts';
import { now, type Db } from './db.ts';

export interface AuditEntry {
  space: string | null;
  actor: string | null;
  role: string | null;
  action: string;
  target?: string;
  detail?: Record<string, unknown>;
  rid?: string;
}
/** Adds one line. Each line holds the hash of the one before it for the same space, so a removed or changed line shows. */
export function audit(db: Db, e: AuditEntry): void {
  const at = now();
  const detail = JSON.stringify(e.detail ?? {}).slice(0, 2000);
  const last = db.one<{ hash: string }>('SELECT hash FROM audit WHERE space_id IS ? ORDER BY seq DESC LIMIT 1', e.space);
  const prev = last?.hash ?? '';
  const hash = sha256([prev, at, e.actor ?? '', e.action, e.target ?? '', detail].join('|'));
  db.run(
    'INSERT INTO audit(space_id,actor,role,action,target,detail,request_id,at,prev,hash) VALUES(?,?,?,?,?,?,?,?,?,?)',
    e.space,
    e.actor,
    e.role,
    e.action,
    (e.target ?? '').slice(0, 200),
    detail,
    e.rid ?? '',
    at,
    prev,
    hash,
  );
}
/** Re-reads one space's chain and says where it first breaks (null if it holds). */
export function verifyChain(db: Db, space: string | null): number | null {
  let prev = '';
  for (const r of db.all<{
    seq: number;
    actor: string | null;
    action: string;
    target: string;
    detail: string;
    at: string;
    prev: string;
    hash: string;
  }>('SELECT seq,actor,action,target,detail,at,prev,hash FROM audit WHERE space_id IS ? ORDER BY seq', space)) {
    const want = sha256([prev, r.at, r.actor ?? '', r.action, r.target, r.detail].join('|'));
    if (r.prev !== prev || r.hash !== want) return r.seq;
    prev = r.hash;
  }
  return null;
}
