import { now, type Db } from './db.ts';

export interface Balance {
  balance: number;
  reserved: number;
  available: number;
}
export const balanceOf = (db: Db, space: string): Balance => {
  const a = db.one<{ balance: number; reserved: number }>('SELECT balance,reserved FROM accounts WHERE space_id=?', space) ?? { balance: 0, reserved: 0 };
  return { ...a, available: a.balance - a.reserved };
};
export function addCredits(db: Db, space: string, user: string | null, credits: number, ref: string): boolean {
  return db.tx(() => {
    db.run('INSERT OR IGNORE INTO accounts(space_id,balance,reserved) VALUES(?,0,0)', space);
    if (db.run('INSERT OR IGNORE INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,?,?,?)', space, user, ref, 'grant', credits, now()) === 0) return false;
    db.run('UPDATE accounts SET balance=balance+? WHERE space_id=?', credits, space);
    return true;
  });
}
export const spentThisMonth = (db: Db, space: string, user: string): number => {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  return db.one<{ n: number }>("SELECT COALESCE(SUM(credits),0) AS n FROM ledger WHERE space_id=? AND user_id=? AND kind IN ('hold','settle') AND at>=?", space, user, start.toISOString())?.n ?? 0;
};
/** Sets credits aside for one piece of work. The unique (ref, kind) key makes a second hold for the same work impossible. */
export function hold(db: Db, space: string, user: string, ref: string, credits: number, personalLimit: number): 'ok' | 'not_enough' | 'over_limit' | 'duplicate' {
  return db.tx(() => {
    if (personalLimit > 0 && spentThisMonth(db, space, user) + credits > personalLimit) return 'over_limit';
    if (db.run('UPDATE accounts SET reserved=reserved+? WHERE space_id=? AND balance-reserved>=?', credits, space, credits) === 0) return 'not_enough';
    if (db.run('INSERT OR IGNORE INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,?,?,?)', space, user, ref, 'hold', credits, now()) === 0) {
      db.run('UPDATE accounts SET reserved=reserved-? WHERE space_id=?', credits, space);
      return 'duplicate';
    }
    return 'ok';
  });
}
/** Charges what was really used (never more than was held) and gives back the rest. Does nothing twice. */
export function settle(db: Db, space: string, user: string, ref: string, used: number): boolean {
  return db.tx(() => {
    const held = db.one<{ credits: number }>("SELECT credits FROM ledger WHERE ref=? AND kind='hold'", ref)?.credits;
    if (held === undefined) return false;
    const charge = Math.min(used, held);
    if (db.run('INSERT OR IGNORE INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,?,?,?)', space, user, ref, 'settle', charge, now()) === 0) return false;
    db.run('UPDATE accounts SET reserved=reserved-?, balance=balance-? WHERE space_id=?', held, charge, space);
    return true;
  });
}
export function release(db: Db, space: string, user: string, ref: string): boolean {
  return db.tx(() => {
    const held = db.one<{ credits: number }>("SELECT credits FROM ledger WHERE ref=? AND kind='hold'", ref)?.credits;
    if (held === undefined) return false;
    if (db.run('INSERT OR IGNORE INTO ledger(space_id,user_id,ref,kind,credits,at) VALUES(?,?,?,?,?,?)', space, user, ref, 'release', held, now()) === 0) return false;
    db.run('UPDATE accounts SET reserved=reserved-? WHERE space_id=?', held, space);
    return true;
  });
}
/** A monthly limit for one person: their own, else their role's, else none (0). */
export const personalLimit = (db: Db, space: string, user: string, role: string): number =>
  db.one<{ monthly: number }>('SELECT monthly FROM credit_limits WHERE space_id=? AND subject=?', space, user)?.monthly ?? db.one<{ monthly: number }>('SELECT monthly FROM credit_limits WHERE space_id=? AND subject=?', space, role)?.monthly ?? 0;
