import { audit } from './audit.ts';
import type { App } from './context.ts';
import { addCredits } from './credits.ts';
import { hashPassword } from './crypto.ts';
import { newId, now } from './db.ts';
import type { AccountType } from '../../shared/schema.ts';

export function createSpace(app: App, o: { name: string; accountType: AccountType; sample?: boolean; credits?: number }): string {
  const id = newId();
  app.db.run(
    'INSERT INTO spaces(id,name,account_type,sample,created) VALUES(?,?,?,?,?)',
    id,
    o.name,
    o.accountType,
    o.sample ? 1 : 0,
    now(),
  );
  app.db.run('INSERT INTO space_usage(space_id) VALUES(?)', id);
  app.db.run('INSERT INTO accounts(space_id,balance,reserved) VALUES(?,0,0)', id);
  if (o.credits) addCredits(app.db, id, null, o.credits, `open:${id}`);
  return id;
}
export interface NewUser {
  email: string;
  name: string;
  spaceId: string | null;
  role: string;
  password: string;
  /** A temporary password: the person must choose their own at first sign-in, within the hours in the settings. */
  temporary?: boolean;
  mfaRequired?: boolean;
  actor?: { id: string; role: string };
}
export async function createUser(app: App, o: NewUser): Promise<string> {
  const id = newId();
  const hash = await hashPassword(o.password);
  app.db.run(
    'INSERT INTO users(id,email,name,space_id,role,pass_hash,must_change,temp_until,mfa_required,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
    id,
    o.email.trim().toLowerCase(),
    o.name.trim(),
    o.spaceId,
    o.role,
    hash,
    o.temporary ? 1 : 0,
    o.temporary ? app.clock() + app.cfg.tempPasswordHours * 3600_000 : null,
    o.mfaRequired ? 1 : 0,
    now(),
  );
  audit(app.db, { space: o.spaceId, actor: o.actor?.id ?? id, role: o.actor?.role ?? o.role, action: 'user.created', target: id });
  return id;
}
